// bear dashboard — bear.cukees.com (Cloudflare Worker + D1). Separate from Brew: it never touches the cukees.com Worker.
// (1.1) made from src/ by build.mjs: server.js + index.html, style.css, app.js. Edit those, not worker.js.
// The bot (on a PC or a host) calls in here every few seconds; people log in with a one-time link bear DMs them (/dashboard).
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
const SAFE_CMDS = new Set(['web', 'settings', 'channels', 'ping', 'whoami', 'help']);
const pause = ms => new Promise(r => setTimeout(r, ms));
let ready = false; // two small indexes, made once
const prepare = async env => { if (ready) return; try { await env.DB.batch(['CREATE INDEX IF NOT EXISTS cmds_new ON cmds (id) WHERE taken = 0', 'CREATE INDEX IF NOT EXISTS results_cmd ON results (cmd)'].map(q => env.DB.prepare(q))); ready = true; } catch { } };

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
      if (ASSETS[p]) return new Response(ASSETS[p][1], { headers: { 'content-type': ASSETS[p][0], 'cache-control': url.searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff' } });
      if (IMAGES[p]) return new Response(Uint8Array.from(atob(IMAGES[p]), c => c.charCodeAt(0)), { headers: { 'content-type': p.endsWith('.gif') ? 'image/gif' : 'image/png', 'cache-control': url.searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'public, max-age=86400', 'x-content-type-options': 'nosniff' } });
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
        if (p === '/api/bot/results' && m === 'POST') { const st = resultRows(env, (await req.json()).results); if (st.length) await env.DB.batch(st); return json({ ok: true }); }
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
          const body = await req.json().catch(() => ({})), raw = String(body.line || '').trim(), line = raw.slice(0, /^web\s/i.test(raw) ? 600e3 : 4000);
          if (!line) return err(400, 'Empty');
          if (raw.length > line.length) return err(413, 'That is too long');
          const name = line.split(/\s+/, 1)[0].toLowerCase(); let g = line.split(/\s+/, 2)[1];
          if (name === 'web') { try { g = JSON.parse(line.slice(4)).g; } catch { return err(400, 'Bad request'); } }
          if (!s.owner && (!SAFE_CMDS.has(name) || (['settings', 'channels', 'web'].includes(name) && !s.guilds.some(x => x.id === g)))) return err(403, 'You can only change your own servers.');
          await prepare(env);
          if ((await one(env, 'SELECT COUNT(*) AS n FROM cmds WHERE user = ? AND created > ?', s.user, now() - 10e3)).n > 60) return err(429, 'Slow down a little 🧸');
          const r = await one(env, 'INSERT INTO cmds (line, user, created) VALUES (?, ?, ?) RETURNING id', line, s.user, now());
          await run(env, 'UPDATE bot SET viewer = ? WHERE id = 1', now());
          if (!body.wait) return json({ id: r.id });
          // wait for bear's answer: quick looks at first, slower ones later
          for (const until = now() + 25e3; now() < until;) {
            await pause(until - now() > 22.5e3 ? 250 : 900); // stays well under the 50 questions one request may ask the database
            const x = await one(env, 'SELECT out FROM results WHERE cmd = ? AND user = ?', r.id, s.user); if (x) return json({ id: r.id, out: x.out });
          }
          const late = await run(env, 'UPDATE cmds SET taken = 1 WHERE id = ? AND taken = 0', r.id); // too late: bear must not do it minutes from now
          return late.meta.changes ? err(504, 'bear didn\'t answer. Is it running?') : err(504, 'bear is still working on it. Look again in a minute before you repeat it.');
        }
        if (p === '/api/repair' && m === 'POST') { if (!s.owner) return err(403, 'Owner only'); await run(env, 'UPDATE bot SET repair = 1 WHERE id = 1'); return json({ ok: true }); }
        if (p === '/api/sessions/clear' && m === 'POST') { if (!s.owner) return err(403, 'Owner only'); await run(env, 'DELETE FROM sessions WHERE hash != ?', s.hash); return json({ ok: true }); }
        return err(404, 'Not found');
      }
      return new Response('not found 🧸', { status: 404 });
    } catch (e) { return err(500, String(e.message || e).slice(0, 300)); }
  },
};

const resultRows = (env, list) => (list || []).slice(0, 50).map(r => env.DB.prepare('INSERT INTO results (cmd, user, line, out, created) SELECT id, user, substr(line, 1, 300), ?, ? FROM cmds WHERE id = ?').bind(String(r.out ?? '').slice(0, 900000), now(), +r.id));
async function botSync(req, env, b, ctx) {
  const body = await req.json(), t = now(), stmts = [];
  stmts.push(env.DB.prepare('UPDATE bot SET seen = ?, status = ?, name = ?, avatar = ? WHERE id = 1').bind(t, JSON.stringify(body.status || {}).slice(0, 200000), body.status?.user?.name || b.name, body.status?.user?.avatar || b.avatar));
  for (const l of (body.logs || []).slice(-200)) stmts.push(env.DB.prepare('INSERT INTO logs (at, level, text) VALUES (?, ?, ?)').bind(+l.at || t, String(l.level || 'info').slice(0, 8), String(l.text || '').slice(0, 4000)));
  stmts.push(...resultRows(env, body.results));
  await env.DB.batch(stmts);
  await prepare(env);
  const take = () => all(env, 'UPDATE cmds SET taken = 1 WHERE taken = 0 RETURNING id, line, user'), watched = t - (b.viewer || 0) < 45e3;
  let cmds = await take();
  // someone is looking at the dashboard: keep the question open for up to 8 seconds, so a click reaches bear at once
  if (body.wait === true && watched) for (const until = t + 8e3; !cmds.length && now() < until;) { await pause(300); if (await one(env, 'SELECT 1 AS x FROM cmds WHERE taken = 0 LIMIT 1')) cmds = await take(); }
  if (Math.random() < 0.05) ctx.waitUntil(env.DB.batch([
    env.DB.prepare('DELETE FROM logs WHERE id < (SELECT MAX(id) - 3000 FROM logs)'), env.DB.prepare('DELETE FROM results WHERE created < ?').bind(t - 86400e3),
    env.DB.prepare('DELETE FROM cmds WHERE created < ?').bind(t - 86400e3), env.DB.prepare('DELETE FROM hits WHERE at < ?').bind(t - 86400e3),
    env.DB.prepare('DELETE FROM sessions WHERE expires < ?').bind(t), env.DB.prepare('DELETE FROM logins WHERE created < ?').bind(t - 600e3), env.DB.prepare('DELETE FROM pairs WHERE created < ?').bind(t - 900e3),
  ]));
  return json({ v: 2, commands: cmds, fast: watched || cmds.length > 0 });
}

async function state(env, s, url, ctx) {
  const b = await one(env, 'SELECT bot_id, name, avatar, seen, status, viewer, paired FROM bot WHERE id = 1');
  if (b && now() - (b.viewer || 0) > 10e3) ctx.waitUntil(run(env, 'UPDATE bot SET viewer = ? WHERE id = 1', now()));
  const st = b?.status ? JSON.parse(b.status) : null;
  if (st && !s.owner) { const mine = new Set(s.guilds.map(g => g.id)); st.guilds = (st.guilds || []).filter(g => mine.has(g.id)); st.music = (st.music || []).filter(x => mine.has(x.guild)); delete st.host; }
  const logId = +url.searchParams.get('log') || 0, resId = +url.searchParams.get('res') || 0;
  const logs = s.owner ? (logId ? await all(env, 'SELECT * FROM logs WHERE id > ? ORDER BY id LIMIT 400', logId) : (await all(env, 'SELECT * FROM logs ORDER BY id DESC LIMIT 150')).reverse()) : [];
  const last = (await one(env, 'SELECT MAX(id) AS n FROM results'))?.n || 0; // the page starts from here next time instead of reading old answers again
  const results = await all(env, `SELECT id, cmd, line, out, created FROM results WHERE id > ? AND line NOT LIKE 'web %' ${s.owner ? '' : 'AND user = ?'} ORDER BY id LIMIT 50`, ...(s.owner ? [resId] : [resId, s.user]));
  return json({ last: results.length < 50 ? Math.max(last, resId, ...results.map(r => r.id)) : results.at(-1).id, bot: b ? { id: b.bot_id, name: b.name, avatar: b.avatar, seen: b.seen, online: now() - (b.seen || 0) < 70e3, paired: b.paired } : null, status: st, logs, results, t: now() });
}

/* ---------------- the page ---------------- */
const html = v => String(v).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
function page(p, url, notice = '') {
  return new Response(PAGE.replace('%NOTICE%', () => html(notice)).replace('%ROUTE%', p === '/pair' ? 'pair' : 'home'), {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" },
  });
}
