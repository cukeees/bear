// bear dashboard — bear.cukees.com (Cloudflare Worker + D1). Separate from Brew: it never touches the cukees.com Worker.
// The bot (on simo's PC) calls in here every few seconds; people log in with a one-time link bear DMs them (/dashboard).
const enc = new TextEncoder();
const now = () => Date.now();
const json = (v, s = 200, h = {}) => new Response(JSON.stringify(v), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
const err = (s, m) => json({ error: m }, s);
const rid = (n = 32) => { const b = new Uint8Array(n); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code8 = () => { const b = new Uint8Array(8); crypto.getRandomValues(b); const c = [...b].map(x => CODE_ABC[x % 32]).join(''); return c.slice(0, 4) + '-' + c.slice(4); };
const ipOf = req => req.headers.get('cf-connecting-ip') || '0';
const one = (env, q, ...a) => env.DB.prepare(q).bind(...a).first();
const all = async (env, q, ...a) => (await env.DB.prepare(q).bind(...a).all()).results;
const run = (env, q, ...a) => env.DB.prepare(q).bind(...a).run();
const SAFE_CMDS = new Set(['settings', 'channels', 'ping', 'whoami', 'help']);

async function limited(env, req, kind, max, ms) {
  const ip = ipOf(req), t = now();
  const r = await one(env, 'SELECT COUNT(*) AS n FROM hits WHERE ip = ? AND kind = ? AND at > ?', ip, kind, t - ms);
  if (r.n >= max) return true;
  await run(env, 'INSERT INTO hits (ip, kind, at) VALUES (?, ?, ?)', ip, kind, t);
  return false;
}
async function session(req, env) {
  const c = (req.headers.get('cookie') || '').match(/(?:^|;\s*)bear_s=([A-Za-z0-9_-]{20,})/);
  if (!c) return null;
  const s = await one(env, 'SELECT * FROM sessions WHERE hash = ? AND expires > ?', await sha(c[1]), now());
  if (!s) return null;
  s.guilds = JSON.parse(s.guilds || '[]'); s.owner = !!s.owner;
  return s;
}
async function botAuth(req, env) {
  const a = req.headers.get('authorization') || '';
  if (!a.startsWith('Bearer ')) return null;
  const b = await one(env, 'SELECT * FROM bot WHERE id = 1');
  return b && b.key_hash && b.key_hash === await sha(a.slice(7).trim()) ? b : null;
}
const sameSite = req => { const o = req.headers.get('origin'); return req.headers.get('x-bear') === '1' && (!o || new URL(o).host === new URL(req.url).host); };

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), p = url.pathname, m = req.method;
    try {
      if (p === '/' || p === '/pair') return page(p, url);
      if (p === '/favicon.ico') return new Response(null, { status: 204 });
      if (p === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain' } });

      /* ---------- pairing (once) ---------- */
      if (p === '/api/pair/start' && m === 'POST') {
        if (await limited(env, req, 'pairstart', 20, 3600e3)) return err(429, 'Too many tries. Wait an hour.');
        const b = await one(env, 'SELECT * FROM bot WHERE id = 1');
        if (b?.key_hash && !b.repair) return err(403, 'This dashboard is already paired with a bot. The owner can allow a new pairing in the dashboard.');
        const body = await req.json().catch(() => ({}));
        const pair = rid(18), code = code8();
        await run(env, 'INSERT INTO pairs (pair, code, created, bot_id, name, avatar) VALUES (?, ?, ?, ?, ?, ?)', pair, code, now(), String(body.id || '').slice(0, 30), String(body.name || 'bear').slice(0, 60), String(body.avatar || '').slice(0, 300));
        return json({ pair, code });
      }
      if (p === '/api/pair/poll' && m === 'GET') {
        const r = await one(env, 'SELECT * FROM pairs WHERE pair = ?', url.searchParams.get('pair') || '');
        if (!r || now() - r.created > 15 * 60e3) return json({ expired: true });
        if (!r.claimed || !r.key) return json({ waiting: true });
        await run(env, 'DELETE FROM pairs WHERE pair = ?', r.pair); // the key is handed over exactly once
        return json({ key: r.key });
      }
      if (p === '/api/pair/claim' && m === 'POST') {
        if (!sameSite(req)) return err(403, 'Bad request');
        if (await limited(env, req, 'claim', 10, 3600e3)) return err(429, 'Too many tries. Wait an hour.');
        const b = await one(env, 'SELECT * FROM bot WHERE id = 1');
        if (b?.key_hash && !b.repair) return err(403, 'Already paired.');
        const code = String((await req.json().catch(() => ({}))).code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        const r = await one(env, 'SELECT * FROM pairs WHERE replace(code, \'-\', \'\') = ? AND claimed = 0 AND created > ?', code, now() - 15 * 60e3);
        if (!r) return err(400, 'That code isn\'t right or has expired. Look at the bear console for the current one.');
        const key = rid(32);
        await env.DB.batch([
          env.DB.prepare('UPDATE pairs SET claimed = 1, key = ? WHERE pair = ?').bind(key, r.pair),
          env.DB.prepare('INSERT INTO bot (id, key_hash, bot_id, name, avatar, paired, seen, repair) VALUES (1, ?, ?, ?, ?, ?, 0, 0) ON CONFLICT (id) DO UPDATE SET key_hash = excluded.key_hash, bot_id = excluded.bot_id, name = excluded.name, avatar = excluded.avatar, paired = excluded.paired, repair = 0').bind(await sha(key), r.bot_id, r.name, r.avatar, now()),
          env.DB.prepare('DELETE FROM pairs WHERE pair != ?').bind(r.pair),
        ]);
        return json({ ok: true, name: r.name });
      }

      /* ---------- the bot ---------- */
      if (p.startsWith('/api/bot/')) {
        const b = await botAuth(req, env); if (!b) return err(401, 'Unknown bot');
        if (p === '/api/bot/sync' && m === 'POST') return botSync(req, env, b, ctx);
        if (p === '/api/bot/login' && m === 'POST') {
          const body = await req.json();
          const t = rid(32);
          await run(env, 'INSERT INTO logins (hash, data, created) VALUES (?, ?, ?)', await sha(t), JSON.stringify({ user: body.user, owner: !!body.owner, guilds: (body.guilds || []).slice(0, 200) }), now());
          return json({ url: `${url.origin}/login?t=${t}` });
        }
        return err(404, 'Not found');
      }

      /* ---------- people ---------- */
      if (p === '/login' && m === 'GET') {
        const t = url.searchParams.get('t') || '';
        const r = await one(env, 'DELETE FROM logins WHERE hash = ? AND created > ? RETURNING data', await sha(t), now() - 10 * 60e3);
        if (!r) return page('/', url, 'That login link was already used or has expired. Type /dashboard in Discord for a new one.');
        const d = JSON.parse(r.data), tok = rid(32), days = 14;
        await run(env, 'INSERT INTO sessions (hash, user, name, avatar, owner, guilds, created, expires) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', await sha(tok), String(d.user.id), String(d.user.name), String(d.user.avatar || ''), d.owner ? 1 : 0, JSON.stringify(d.guilds), now(), now() + days * 86400e3);
        return new Response(null, { status: 302, headers: { location: '/', 'set-cookie': `bear_s=${tok}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${days * 86400}`, 'cache-control': 'no-store' } });
      }
      if (p.startsWith('/api/')) {
        const s = await session(req, env); if (!s) return err(401, 'Log in with /dashboard in Discord');
        if (m !== 'GET' && !sameSite(req)) return err(403, 'Bad request');
        if (p === '/api/me') return json({ id: s.user, name: s.name, avatar: s.avatar, owner: s.owner, guilds: s.guilds });
        if (p === '/api/logout' && m === 'POST') { await run(env, 'DELETE FROM sessions WHERE hash = ?', s.hash); return json({ ok: true }, 200, { 'set-cookie': 'bear_s=; Path=/; Max-Age=0; Secure; HttpOnly' }); }
        if (p === '/api/state') return state(env, s, url, ctx);
        if (p === '/api/cmd' && m === 'POST') {
          const line = String((await req.json().catch(() => ({}))).line || '').trim().slice(0, 4000);
          if (!line) return err(400, 'Empty');
          const [name, g] = line.split(/\s+/);
          if (!s.owner && (!SAFE_CMDS.has(name.toLowerCase()) || (['settings', 'channels'].includes(name.toLowerCase()) && !s.guilds.some(x => x.id === g)))) return err(403, 'You can only change settings of your own servers.');
          const r = await one(env, 'INSERT INTO cmds (line, user, created) VALUES (?, ?, ?) RETURNING id', line, s.user, now());
          await run(env, 'UPDATE bot SET viewer = ? WHERE id = 1', now());
          return json({ id: r.id });
        }
        if (p === '/api/repair' && m === 'POST') { if (!s.owner) return err(403, 'Owner only'); await run(env, 'UPDATE bot SET repair = 1 WHERE id = 1'); return json({ ok: true }); }
        if (p === '/api/sessions/clear' && m === 'POST') { if (!s.owner) return err(403, 'Owner only'); await run(env, 'DELETE FROM sessions WHERE hash != ?', s.hash); return json({ ok: true }); }
        return err(404, 'Not found');
      }
      return new Response('not found 🧸', { status: 404 });
    } catch (e) { return err(500, String(e.message || e).slice(0, 300)); }
  },
};

async function botSync(req, env, b, ctx) {
  const body = await req.json(), t = now(), stmts = [];
  stmts.push(env.DB.prepare('UPDATE bot SET seen = ?, status = ?, name = ?, avatar = ? WHERE id = 1').bind(t, JSON.stringify(body.status || {}).slice(0, 200000), body.status?.user?.name || b.name, body.status?.user?.avatar || b.avatar));
  for (const l of (body.logs || []).slice(-200)) stmts.push(env.DB.prepare('INSERT INTO logs (at, level, text) VALUES (?, ?, ?)').bind(+l.at || t, String(l.level || 'info').slice(0, 8), String(l.text || '').slice(0, 4000)));
  for (const r of (body.results || []).slice(0, 50)) stmts.push(env.DB.prepare('INSERT INTO results (cmd, user, line, out, created) SELECT id, user, line, ?, ? FROM cmds WHERE id = ?').bind(String(r.out ?? '').slice(0, 60000), t, +r.id));
  await env.DB.batch(stmts);
  const cmds = await all(env, 'UPDATE cmds SET taken = 1 WHERE taken = 0 RETURNING id, line, user');
  if (Math.random() < 0.05) ctx.waitUntil(env.DB.batch([
    env.DB.prepare('DELETE FROM logs WHERE id < (SELECT MAX(id) - 3000 FROM logs)'), env.DB.prepare('DELETE FROM results WHERE created < ?').bind(t - 86400e3),
    env.DB.prepare('DELETE FROM cmds WHERE created < ?').bind(t - 86400e3), env.DB.prepare('DELETE FROM hits WHERE at < ?').bind(t - 86400e3),
    env.DB.prepare('DELETE FROM sessions WHERE expires < ?').bind(t), env.DB.prepare('DELETE FROM logins WHERE created < ?').bind(t - 600e3), env.DB.prepare('DELETE FROM pairs WHERE created < ?').bind(t - 900e3),
  ]));
  return json({ commands: cmds, fast: t - (b.viewer || 0) < 45e3 || cmds.length > 0 });
}

async function state(env, s, url, ctx) {
  const b = await one(env, 'SELECT bot_id, name, avatar, seen, status, viewer, paired FROM bot WHERE id = 1');
  if (b && now() - (b.viewer || 0) > 10e3) ctx.waitUntil(run(env, 'UPDATE bot SET viewer = ? WHERE id = 1', now()));
  const st = b?.status ? JSON.parse(b.status) : null;
  if (st && !s.owner) { const mine = new Set(s.guilds.map(g => g.id)); st.guilds = (st.guilds || []).filter(g => mine.has(g.id)); st.music = (st.music || []).filter(x => mine.has(x.guild)); delete st.host; }
  const logId = +url.searchParams.get('log') || 0, resId = +url.searchParams.get('res') || 0;
  const logs = s.owner ? (logId ? await all(env, 'SELECT * FROM logs WHERE id > ? ORDER BY id LIMIT 400', logId) : (await all(env, 'SELECT * FROM logs ORDER BY id DESC LIMIT 150')).reverse()) : [];
  const results = await all(env, `SELECT id, cmd, line, out, created FROM results WHERE id > ? ${s.owner ? '' : 'AND user = ?'} ORDER BY id LIMIT 50`, ...(s.owner ? [resId] : [resId, s.user]));
  return json({ bot: b ? { id: b.bot_id, name: b.name, avatar: b.avatar, seen: b.seen, online: now() - (b.seen || 0) < 70e3, paired: b.paired } : null, status: st, logs, results, t: now() });
}

/* ---------------- the pages ---------------- */
function page(p, url, notice = '') {
  return new Response(HTML.replace('%NOTICE%', notice.replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]))).replace('%ROUTE%', p === '/pair' ? 'pair' : 'home'), {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'self'; img-src 'self' https://cdn.discordapp.com https://media.discordapp.net data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" },
  });
}

const HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>bear · dashboard</title><meta name="robots" content="noindex">
<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🧸</text></svg>">
<style>
:root{--bg:#160e0b;--bg2:#21150f;--card:#2a1b14;--line:#3d2a20;--tx:#f5e9df;--mu:#b89c88;--pink:#ff8fc0;--pink2:#ffb8d8;--cookie:#d9a873;--ok:#7bd88f;--bad:#ff6b88;--warn:#ffc46b;--mono:ui-monospace,"Cascadia Code","SF Mono",Menlo,Consolas,monospace}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--tx);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
body{min-height:100vh;background:radial-gradient(1200px 600px at 80% -10%,#3a1f2a55,transparent),radial-gradient(900px 500px at -10% 110%,#3b2a1a66,transparent),var(--bg)}
a{color:var(--pink)}button,input,select,textarea{font:inherit;color:inherit}
.wrap{max-width:1180px;margin:0 auto;padding:22px}
header{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:18px}
.av{width:52px;height:52px;border-radius:50%;object-fit:cover;border:2px solid var(--pink);background:var(--card)}
.title{font-weight:800;font-size:22px;letter-spacing:.3px}.title small{display:block;font-weight:500;font-size:13px;color:var(--mu)}
.dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--bad);margin-right:6px;box-shadow:0 0 0 3px #ff6b8822}.dot.on{background:var(--ok);box-shadow:0 0 0 3px #7bd88f22}
.sp{flex:1}.me{display:flex;align-items:center;gap:8px;color:var(--mu);font-size:13px}.me img{width:28px;height:28px;border-radius:50%}
.btn{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:7px 12px;cursor:pointer;transition:.15s}.btn:hover{border-color:var(--pink);color:var(--pink2)}
.btn.pri{background:var(--pink);color:#2a0f1c;border-color:var(--pink);font-weight:700}.btn.pri:hover{background:var(--pink2);color:#2a0f1c}
.btn.sm{padding:4px 9px;font-size:13px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:16px}
.stat{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px}.stat b{display:block;font-size:20px}.stat span{color:var(--mu);font-size:12.5px;text-transform:lowercase}
nav{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap}nav button{background:none;border:1px solid transparent;border-radius:999px;padding:6px 14px;cursor:pointer;color:var(--mu)}nav button.on{background:var(--card);border-color:var(--line);color:var(--tx)}
.panel{background:var(--bg2);border:1px solid var(--line);border-radius:16px;overflow:hidden}
#term{height:min(62vh,640px);overflow:auto;padding:14px 16px;font:13px/1.55 var(--mono);white-space:pre-wrap;word-break:break-word}
#term .l{display:block}#term .t{color:#7d6758}#term .info{color:#e8d6c8}#term .ok{color:var(--ok)}#term .warn{color:var(--warn)}#term .error{color:var(--bad)}
#term .cmd{color:var(--pink);margin-top:6px}#term .res{color:#f1e2d6;border-left:2px solid var(--pink);padding-left:10px;margin:2px 0 8px}
.prompt{display:flex;align-items:center;gap:8px;border-top:1px solid var(--line);padding:10px 14px;background:#1a110d}
.prompt span{color:var(--pink);font:700 14px var(--mono)}.prompt input{flex:1;background:none;border:0;outline:0;font:14px var(--mono)}
.chips{display:flex;gap:6px;flex-wrap:wrap;padding:10px 14px;border-top:1px solid var(--line)}
.grid{display:grid;grid-template-columns:260px 1fr;gap:14px}@media(max-width:820px){.grid{grid-template-columns:1fr}}
.list{display:flex;flex-direction:column;gap:6px;padding:10px}.gi{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;cursor:pointer;border:1px solid transparent}.gi:hover,.gi.on{background:var(--card);border-color:var(--line)}
.gi img,.gi i{width:34px;height:34px;border-radius:10px;background:var(--card);display:grid;place-items:center;font-style:normal;flex:none}.gi small{display:block;color:var(--mu);font-size:12px}
.form{padding:16px;max-height:72vh;overflow:auto}.sec{border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin-bottom:12px;background:var(--card)}
.sec h3{margin:0 0 8px;font-size:14px;color:var(--cookie);text-transform:lowercase;letter-spacing:.4px}.row{display:flex;align-items:center;gap:10px;padding:5px 0;flex-wrap:wrap}.row label{min-width:170px;color:var(--mu);font-size:13.5px}
.row input[type=text],.row input[type=number],.row select,.row textarea{flex:1;min-width:180px;background:#1a110d;border:1px solid var(--line);border-radius:9px;padding:6px 9px}.row textarea{min-height:60px;font:13px var(--mono)}
.tog{appearance:none;width:40px;height:22px;border-radius:99px;background:#4a3529;position:relative;cursor:pointer;transition:.2s}.tog:checked{background:var(--pink)}.tog::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:.2s}.tog:checked::after{left:21px}
.bar{display:flex;gap:8px;align-items:center;padding:12px 16px;border-top:1px solid var(--line);background:#1a110d;position:sticky;bottom:0}
.music{display:grid;gap:10px;padding:14px}.mcard{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px}.prog{height:6px;border-radius:9px;background:#4a3529;overflow:hidden;margin:8px 0}.prog i{display:block;height:100%;background:var(--pink)}
.center{min-height:80vh;display:grid;place-items:center;text-align:center}.hero{max-width:460px}.hero .av{width:120px;height:120px;margin-bottom:10px;border-width:3px}.hero h1{margin:6px 0}.hero p{color:var(--mu)}
.code{font:700 26px var(--mono);letter-spacing:4px;text-transform:uppercase;text-align:center;width:100%;padding:12px;border-radius:14px;background:var(--card);border:1px solid var(--line);outline:0;margin:10px 0}
.notice{background:#3a1f2a;border:1px solid #6b3450;color:var(--pink2);padding:10px 14px;border-radius:12px;margin:10px 0}
.muted{color:var(--mu)}.hidden{display:none!important}
</style></head><body><div class="wrap" id="app"></div>
<script>
const ROUTE = '%ROUTE%', NOTICE = '%NOTICE%';
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const api = async (p, body) => { const r = await fetch(p, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-bear': '1' }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || r.status), { status: r.status }); return j; };
const fmtUp = ms => { const h = Math.floor(ms / 3600e3), d = Math.floor(h / 24); return d ? d + 'd ' + (h % 24) + 'h' : h ? h + 'h ' + Math.floor(ms % 3600e3 / 60e3) + 'm' : Math.floor(ms / 60e3) + 'm'; };
const clock = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
let ME = null, S = { log: 0, res: 0, bot: null, status: null }, tab = 'term', waiters = new Map(), hist = [], hi = -1, guild = null, cur = null, chans = null;
const BEAR_IMG = () => S.bot?.avatar ? '<img class="av" src="' + esc(S.bot.avatar) + '" alt="">' : '<div class="av" style="display:grid;place-items:center;font-size:28px">🧸</div>';

async function boot() {
  if (ROUTE === 'pair') return pairPage();
  try { ME = await api('/api/me'); } catch { return landing(); }
  shell(); poll(); setInterval(() => { if (!document.hidden) poll(); }, 2500);
}
function landing() {
  $('#app').innerHTML = '<div class="center"><div class="hero"><div class="av" style="display:grid;place-items:center;font-size:60px;margin:0 auto 10px">🧸</div><h1>bear</h1><p>the dashboard for bear, the all-in-one bot by cukees.</p>' + (NOTICE ? '<div class="notice">' + NOTICE + '</div>' : '') + '<p>to log in, type <b style="color:var(--pink)">/dashboard</b> in any server with bear. you get a private one-time link.</p><p class="muted" style="font-size:13px">setting bear up for the first time? <a href="/pair">pair the bot</a></p></div></div>';
}
function pairPage() {
  $('#app').innerHTML = '<div class="center"><div class="hero"><div class="av" style="display:grid;place-items:center;font-size:60px;margin:0 auto 10px">🧸</div><h1>pair bear</h1><p>start bear on your PC. its window shows a code like <b>ABCD-1234</b>. type it here.</p><input class="code" id="code" maxlength="9" placeholder="XXXX-XXXX" autocomplete="off" spellcheck="false"><button class="btn pri" id="go" style="width:100%">pair</button><div id="msg"></div></div></div>';
  const go = async () => { $('#msg').innerHTML = ''; try { const r = await api('/api/pair/claim', { code: $('#code').value }); $('#msg').innerHTML = '<div class="notice" style="background:#1f3a26;border-color:#2f6b40;color:#bff0c9">paired with <b>' + esc(r.name) + '</b> 🧸 now type <b>/dashboard</b> in Discord to log in.</div>'; } catch (e) { $('#msg').innerHTML = '<div class="notice">' + esc(e.message) + '</div>'; } };
  $('#go').onclick = go; $('#code').onkeydown = e => { if (e.key === 'Enter') go(); };
}
function shell() {
  $('#app').innerHTML = '<header><span id="bav"></span><div class="title"><span id="bname">bear</span><small id="bsub">connecting…</small></div><div class="sp"></div><div class="me"><img src="' + esc(ME.avatar) + '" alt="" onerror="this.remove()">' + esc(ME.name) + (ME.owner ? ' · owner' : '') + ' <button class="btn sm" id="out">log out</button></div></header>'
    + '<div class="stats" id="stats"></div><nav>' + (ME.owner ? '<button data-t="term" class="on">⌨️ terminal</button>' : '') + '<button data-t="servers">🏠 servers</button><button data-t="music">🎵 music</button>' + (ME.owner ? '<button data-t="admin">🔧 dashboard</button>' : '') + '</nav>'
    + '<div id="v-term" class="panel"><div id="term"></div><div class="chips" id="chips"></div><div class="prompt"><span>bear ›</span><input id="cmd" placeholder="type a command, e.g. help" autocomplete="off" spellcheck="false"></div></div>'
    + '<div id="v-servers" class="hidden"><div class="grid"><div class="panel list" id="glist"></div><div class="panel" id="gform"><div class="form muted">pick a server on the left</div></div></div></div>'
    + '<div id="v-music" class="panel hidden"><div class="music" id="mlist"></div></div>'
    + '<div id="v-admin" class="panel hidden"><div class="form"><div class="sec"><h3>pairing</h3><p class="muted">to move bear to another computer or a server host: allow a new pairing, start bear there and enter its code at <a href="/pair">/pair</a>.</p><button class="btn" id="repair">allow a new pairing</button></div><div class="sec"><h3>logins</h3><p class="muted">log everyone else out of the dashboard.</p><button class="btn" id="clearsess">log out other sessions</button></div><div id="amsg"></div></div></div>';
  if (!ME.owner) tab = 'servers';
  document.querySelectorAll('nav button').forEach(b => b.onclick = () => show(b.dataset.t));
  show(tab);
  $('#out').onclick = async () => { await api('/api/logout', {}); location.reload(); };
  const chips = ['status', 'guilds', 'music', 'brew', 'reports', 'logs 100', 'help'];
  $('#chips').innerHTML = chips.map(c => '<button class="btn sm" data-c="' + c + '">' + c + '</button>').join('');
  $('#chips').onclick = e => { const c = e.target.dataset.c; if (c) send(c); };
  $('#cmd').onkeydown = e => {
    if (e.key === 'Enter' && e.target.value.trim()) { send(e.target.value.trim()); hist.unshift(e.target.value.trim()); hi = -1; e.target.value = ''; }
    if (e.key === 'ArrowUp' && hist.length) { hi = Math.min(hi + 1, hist.length - 1); e.target.value = hist[hi]; e.preventDefault(); }
    if (e.key === 'ArrowDown') { hi = Math.max(hi - 1, -1); e.target.value = hi < 0 ? '' : hist[hi]; }
  };
  if (ME.owner) { $('#repair').onclick = async () => { await api('/api/repair', {}); $('#amsg').innerHTML = '<div class="notice">a new pairing is allowed now. start bear on the new computer (with an empty data/dashboard.json) and enter its code at /pair.</div>'; }; $('#clearsess').onclick = async () => { await api('/api/sessions/clear', {}); $('#amsg').innerHTML = '<div class="notice">done.</div>'; }; }
}
function show(t) {
  tab = t; document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  ['term', 'servers', 'music', 'admin'].forEach(x => { const el = $('#v-' + x); if (el) el.classList.toggle('hidden', x !== t); });
  if (t === 'servers') guilds(); if (t === 'music') music(); if (t === 'term') setTimeout(() => $('#cmd')?.focus(), 30);
}
function line(cls, html) { const term = $('#term'); if (!term) return; const stick = term.scrollHeight - term.scrollTop - term.clientHeight < 60; const d = document.createElement('span'); d.className = 'l ' + cls; d.innerHTML = html; term.appendChild(d); while (term.childNodes.length > 1500) term.firstChild.remove(); if (stick) term.scrollTop = term.scrollHeight; }
async function send(l, silent) {
  if (!silent) line('cmd', '› ' + esc(l));
  try { const r = await api('/api/cmd', { line: l }); return await new Promise(res => { waiters.set(r.id, { res, silent }); setTimeout(() => { if (waiters.has(r.id)) { waiters.delete(r.id); res(null); if (!silent) line('error', 'bear didn\\'t answer: is it running?'); } }, 30000); }); }
  catch (e) { line('error', esc(e.message)); return null; }
}
async function poll() {
  let j; try { j = await api('/api/state?log=' + S.log + '&res=' + S.res); } catch (e) { if (e.status === 401) location.reload(); return; }
  S.bot = j.bot; S.status = j.status;
  for (const l of j.logs) { S.log = Math.max(S.log, l.id); line(l.level, '<span class="t">' + new Date(l.at).toLocaleTimeString('en-GB') + '</span> ' + esc(l.text)); }
  for (const r of j.results) { S.res = Math.max(S.res, r.id); const w = waiters.get(r.cmd); if (w) { waiters.delete(r.cmd); w.res(r.out); if (w.silent) continue; } line('res', esc(r.out)); }
  head();
  if (tab === 'music') music();
}
function head() {
  const b = S.bot, s = S.status, on = b?.online;
  $('#bav').innerHTML = BEAR_IMG(); $('#bname').textContent = b?.name || 'bear';
  $('#bsub').innerHTML = !b ? 'not paired yet · <a href="/pair">pair</a>' : '<span class="dot ' + (on ? 'on' : '') + '"></span>' + (on ? 'online' : 'offline · last seen ' + (b.seen ? new Date(b.seen).toLocaleString('en-GB') : 'never'));
  const st = [[s?.guilds?.length ?? '—', 'servers'], [s ? s.guilds.reduce((a, g) => a + (g.members || 0), 0).toLocaleString() : '—', 'members'], [s ? s.ping + ' ms' : '—', 'ping'], [s ? fmtUp(s.uptime) : '—', 'up for'], [s?.commands ?? '—', 'commands'], [s?.music?.filter(x => x.playing).length ?? 0, 'playing music']];
  if (ME.owner && s) st.push([s.memory + ' MB', 'memory']);
  $('#stats').innerHTML = st.map(([v, k]) => '<div class="stat"><b>' + esc(v) + '</b><span>' + k + '</span></div>').join('');
}
function guilds() {
  const list = (S.status?.guilds || []).filter(g => ME.owner || ME.guilds.some(x => x.id === g.id));
  $('#glist').innerHTML = list.map(g => '<div class="gi' + (guild === g.id ? ' on' : '') + '" data-g="' + g.id + '">' + (g.icon ? '<img src="' + esc(g.icon) + '" alt="">' : '<i>' + esc(g.name[0]) + '</i>') + '<div>' + esc(g.name) + '<small>' + (g.members || 0).toLocaleString() + ' members</small></div></div>').join('') || '<p class="muted" style="padding:8px">no servers yet' + (S.bot?.online ? '' : ' (bear is offline)') + '</p>';
  $('#glist').onclick = e => { const el = e.target.closest('.gi'); if (el) openGuild(el.dataset.g); };
}
const LABEL = k => k.replace(/([A-Z])/g, ' $1').toLowerCase();
const isChan = k => /channel$|^channel$|^hub$|^category$|logchannel|^announcechannel|reportschannel|requestschannel/i.test(k);
const isRole = k => /role$|^role$/i.test(k) && !/roles$/i.test(k);
const SKIP = new Set(['persistRoles', 'count', 'current', 'lastUser', 'best']);
async function openGuild(id) {
  guild = id; guilds(); $('#gform').innerHTML = '<div class="form muted">loading… (bear answers in a few seconds)</div>';
  const [a, b] = await Promise.all([send('channels ' + id, true), send('settings ' + id, true)]);
  try { chans = JSON.parse(a); cur = JSON.parse(b); } catch { $('#gform').innerHTML = '<div class="form">' + esc(a || b || 'bear didn\\'t answer. is it online?') + '</div>'; return; }
  const opt = (arr, v, none = '— off —') => '<option value="">' + none + '</option>' + arr.map(x => '<option value="' + x.id + '"' + (x.id === v ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('');
  const textCh = chans.channels.filter(c => [0, 5, 15].includes(c.type)).map(c => ({ id: c.id, name: '#' + c.name })), cats = chans.channels.filter(c => c.type === 4), roles = chans.roles.map(r => ({ id: r.id, name: '@' + r.name }));
  const field = (path, k, v) => {
    const id = 'f_' + path.replace(/\\./g, '__');
    if (typeof v === 'boolean') return '<div class="row"><label>' + LABEL(k) + '</label><input type="checkbox" class="tog" id="' + id + '" data-p="' + path + '" data-k="bool"' + (v ? ' checked' : '') + '></div>';
    if (isChan(k)) return '<div class="row"><label>' + LABEL(k) + '</label><select id="' + id + '" data-p="' + path + '" data-k="id">' + opt(k === 'category' ? cats.map(c => ({ id: c.id, name: c.name })) : textCh, v) + '</select></div>';
    if (isRole(k)) return '<div class="row"><label>' + LABEL(k) + '</label><select id="' + id + '" data-p="' + path + '" data-k="id">' + opt(roles, v, '— none —') + '</select></div>';
    if (typeof v === 'number') return '<div class="row"><label>' + LABEL(k) + '</label><input type="number" id="' + id + '" data-p="' + path + '" data-k="num" value="' + v + '"></div>';
    if (Array.isArray(v) && /roles$/i.test(k)) return '<div class="row"><label>' + LABEL(k) + '</label><select multiple size="4" id="' + id + '" data-p="' + path + '" data-k="ids">' + roles.map(r => '<option value="' + r.id + '"' + (v.includes(r.id) ? ' selected' : '') + '>' + esc(r.name) + '</option>').join('') + '</select></div>';
    if (Array.isArray(v) && /channels$|^autothread$|^autopublish$|^mediaonly$/i.test(k)) return '<div class="row"><label>' + LABEL(k) + '</label><select multiple size="4" id="' + id + '" data-p="' + path + '" data-k="ids">' + textCh.map(r => '<option value="' + r.id + '"' + (v.includes(r.id) ? ' selected' : '') + '>' + esc(r.name) + '</option>').join('') + '</select></div>';
    if (Array.isArray(v)) return '<div class="row"><label>' + LABEL(k) + '</label><input type="text" id="' + id + '" data-p="' + path + '" data-k="list" value="' + esc(v.join(', ')) + '" placeholder="comma separated"></div>';
    if (v && typeof v === 'object') return '<div class="row"><label>' + LABEL(k) + '</label><textarea id="' + id + '" data-p="' + path + '" data-k="json">' + esc(JSON.stringify(v, null, 1)) + '</textarea></div>';
    if (typeof v === 'string' && v.length > 50 || /message|welcome$/i.test(k)) return '<div class="row"><label>' + LABEL(k) + '</label><textarea id="' + id + '" data-p="' + path + '" data-k="str">' + esc(v || '') + '</textarea></div>';
    return '<div class="row"><label>' + LABEL(k) + '</label><input type="text" id="' + id + '" data-p="' + path + '" data-k="str" value="' + esc(v ?? '') + '"></div>';
  };
  const top = [], secs = [];
  for (const [k, v] of Object.entries(cur)) { if (SKIP.has(k)) continue; if (v && typeof v === 'object' && !Array.isArray(v) && !['warnActions', 'autoReact'].includes(k)) secs.push('<div class="sec"><h3>' + LABEL(k) + '</h3>' + Object.entries(v).filter(([kk]) => !SKIP.has(kk) && !(k === 'counting' && kk !== 'channel')).map(([kk, vv]) => field(k + '.' + kk, kk, vv)).join('') + '</div>'); else top.push(field(k, k, v)); }
  $('#gform').innerHTML = '<div class="form"><div class="sec"><h3>general</h3>' + top.join('') + '</div>' + secs.join('') + '<p class="muted" style="font-size:13px">placeholders in messages: {user} {username} {displayname} {server} {count} {level}</p></div><div class="bar"><button class="btn pri" id="save">save changes</button><span id="smsg" class="muted"></span></div>';
  $('#save').onclick = save;
}
async function save() {
  const patch = {}, get = p => p.split('.').reduce((o, k) => o?.[k], cur);
  document.querySelectorAll('#gform [data-p]').forEach(el => {
    const p = el.dataset.p, k = el.dataset.k; let v;
    if (k === 'bool') v = el.checked; else if (k === 'num') v = Number(el.value); else if (k === 'id') v = el.value || null;
    else if (k === 'ids') v = [...el.selectedOptions].map(o => o.value); else if (k === 'list') v = el.value.split(',').map(x => x.trim()).filter(Boolean);
    else if (k === 'json') { try { v = JSON.parse(el.value); } catch { v = get(p); } } else v = el.value;
    if (JSON.stringify(v) !== JSON.stringify(get(p))) patch[p] = v;
  });
  if (!Object.keys(patch).length) return $('#smsg').textContent = 'nothing changed';
  $('#smsg').textContent = 'saving…';
  const r = await send('settings ' + guild + ' patch ' + JSON.stringify(patch), true);
  $('#smsg').textContent = r === 'saved' ? '✓ saved (' + Object.keys(patch).length + ' change' + (Object.keys(patch).length > 1 ? 's' : '') + ')' : (r || 'no answer');
  if (r === 'saved') for (const [p, v] of Object.entries(patch)) { const ks = p.split('.'); let o = cur; ks.slice(0, -1).forEach(k => o = o[k]); o[ks.at(-1)] = v; }
}
function music() {
  const m = S.status?.music || [];
  $('#mlist').innerHTML = m.length ? m.map(x => '<div class="mcard"><b>' + esc(x.guildName) + '</b> <span class="muted">· #' + esc(x.channel || '?') + ' · ' + x.queue + ' in queue · 🔊 ' + x.volume + '% · loop ' + x.loop + '</span>'
    + (x.playing ? '<div style="margin-top:6px">' + (x.playing.paused ? '⏸️ ' : '▶️ ') + '<b>' + esc(x.playing.title) + '</b>' + (x.playing.artist ? ' · ' + esc(x.playing.artist) : '') + '</div><div class="prog"><i style="width:' + (x.playing.dur ? Math.min(100, x.playing.pos / x.playing.dur * 100) : 0) + '%"></i></div><div class="muted" style="font-size:12px">' + clock(x.playing.pos) + ' / ' + clock(x.playing.dur) + '</div>' : '<div class="muted">idle</div>')
    + (ME.owner ? '<div class="row"><button class="btn sm" data-m="pause ' + x.guild + '">⏯ pause / play</button><button class="btn sm" data-m="skip ' + x.guild + '">⏭ skip</button><button class="btn sm" data-m="stop ' + x.guild + '">⏹ stop</button><button class="btn sm" data-m="volume ' + x.guild + ' 60">🔉 60%</button><button class="btn sm" data-m="volume ' + x.guild + ' 100">🔊 100%</button></div>' : '') + '</div>').join('')
    : '<p class="muted">nothing is playing. in Discord: <b>/play</b> with a file, a Brew song or a link.</p>';
  $('#mlist').onclick = e => { const c = e.target.dataset.m; if (c) send(c, true); };
}
boot();
</script></body></html>`;
