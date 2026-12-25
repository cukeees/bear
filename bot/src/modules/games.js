// Things to come back for: /bake (a cookie collection), /word (one word a day), blackjack, connect four, /profile and /recap.
import crypto from 'node:crypto';
import { bar as iconBar } from '../icons.js';
import { glowing } from '../box.js';
import { SlashCommandBuilder as S, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle } from 'discord.js';
import { B } from '../bear.js';
import { db, settings, DAY } from '../db.js';
import { embed, say, ok, fail, num, dur, ts, cut, esc, COLOR } from '../util.js';
import { levelOf } from './levels.js';

const die = n => crypto.randomInt(n), newId = () => crypto.randomBytes(4).toString('hex'), cur = g => settings(g).economy.currency;
const give = (g, u, n) => { db.run('INSERT OR IGNORE INTO econ (guild, user) VALUES (?, ?)', g, u); db.run('UPDATE econ SET wallet = wallet + ? WHERE guild = ? AND user = ?', n, g, u); };
const btn = (id, label, style = ButtonStyle.Secondary, off = false) => new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style).setDisabled(off);

/* ---- baking ---- */
export const COOKIES = [ // name, emoji, how rare (0 common … 4 legendary)
  ['chocolate chip', '🍪', 0], ['butter biscuit', '🧈', 0], ['oatmeal', '🌾', 0], ['sugar cookie', '🍬', 0], ['peanut butter', '🥜', 0], ['cinnamon roll', '🌀', 1], ['double chocolate', '🍫', 1], ['strawberry', '🍓', 1], ['lemon', '🍋', 1], ['matcha', '🍵', 1],
  ['red velvet', '❤️', 2], ['salted caramel', '🍯', 2], ['fortune cookie', '🥠', 2], ['pastel de nata', '🥧', 2], ['gingerbread bear', '🐻', 3], ['moon cookie', '🌙', 3], ['rainbow macaron', '🌈', 3], ['galaxy cookie', '🌌', 4], ['golden cookie', '👑', 4], ['the bear\'s secret recipe', '🧸', 4]];
const RARE = [['common', 55, 20, 0xc9a27e], ['uncommon', 27, 45, 0x7bd88f], ['rare', 12, 120, 0x6fb7ff], ['epic', 5, 350, 0xb98cff], ['legendary', 1, 1500, 0xffc46b]];
export function bakeOne() { let r = die(100), k = 0; while (r >= RARE[k][1]) r -= RARE[k++][1]; const of = COOKIES.map((c, n) => [c, n]).filter(([c]) => c[2] === k); return of[die(of.length)][1]; }

/* ---- the word of the day: the same for everyone, picked at random by this bear ---- */
export const WORDS = 'apple beach bears bread brave brick brush candy chair charm chess chill choir cloud coast cocoa cream crisp crown dance daisy diner dough dream drums eagle early earth fairy feast field flame flour fluff forest frost fruit ghost glass globe grape green guest happy heart honey horse hotel house jelly juice knock latte laugh lemon light lucky lunar magic mango maple march melon metal month moral mouse movie music night noble ocean olive onion opera orbit paint panda paper party peach pearl piano pilot pizza plant plush point queen quick quiet radio river robot round royal salad sauce scarf shade shape sheep shine shirt sleep smile snack snowy solar sound space spice spoon stage steam stone storm story sugar sunny sweet table tiger toast today tower train treat trust tulip vinyl voice waltz water whale wheat world youth zebra angel bloom cabin camel cider cliff coral crane diary fable flute honor ideal ivory lilac medal novel oasis petal plaza quilt raven spark swirl tempo toffee truce velvet waffle'.split(' ').filter(w => w.length === 5);
export function check(word, guess) { const out = Array(5).fill('⬛'), left = {}; for (let k = 0; k < 5; k++) if (guess[k] === word[k]) out[k] = '🟩'; else left[word[k]] = (left[word[k]] || 0) + 1; for (let k = 0; k < 5; k++) if (out[k] === '⬛' && left[guess[k]] > 0) { out[k] = '🟨'; left[guess[k]]--; } return out.join(''); }
function today() { let w = db.kvGet('word'); if (w?.day !== DAY()) { const before = [...(w?.before || []), w?.word].filter(Boolean).slice(-60), l = WORDS.filter(x => !before.includes(x)); w = { day: DAY(), n: (w?.n || 0) + 1, word: l[die(l.length)], before }; db.kvSet('word', w); } return w; }
const midnight = () => Date.parse(DAY()) + 86400e3;

/* ---- cards ---- */
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], card = () => RANKS[die(13)] + ['♠️', '♥️', '♣️', '♦️'][die(4)];
export function total(h) { let t = 0, aces = 0; for (const c of h) { const r = c.match(/^(10|[2-9AJQK])/)[1]; if (r === 'A') { aces++; t += 11; } else t += +r || 10; } while (t > 21 && aces) { t -= 10; aces--; } return t; }
const tables = new Map();
export function startBlackjack(i, n) { // the bet is taken now; a game that is still open when bear restarts is paid back
  if ([...tables.values()].some(t => t.g === i.guild.id && t.u === i.user.id)) return fail(i, 'Finish your other game first.');
  const t = { id: newId(), g: i.guild.id, u: i.user.id, n, c: cur(i.guild), me: [card(), card()], bear: [card(), card()], at: Date.now(), i }; give(t.g, t.u, -n); tables.set(t.id, t); db.run('INSERT INTO bets VALUES (?, ?, ?, ?)', t.id, t.g, t.u, n);
  return say(i, total(t.me) === 21 ? settle(t) : table(t));
}
const table = (t, end) => ({ embeds: [embed(`**You** · ${total(t.me)}\n${t.me.join('  ')}\n\n**Bear** · ${end ? total(t.bear) : '?'}\n${end ? t.bear.join('  ') : `${t.bear[0]}  🂠`}${end ? `\n\n${end[0]}` : ''}`, { title: `🃏 blackjack · ${num(t.n)} ${t.c}`, color: end ? end[1] : COLOR.pink })], components: end ? [] : [new ActionRowBuilder().addComponents(btn(`bj:${t.id}:hit`, 'hit', ButtonStyle.Primary), btn(`bj:${t.id}:stand`, 'stand', ButtonStyle.Success), btn(`bj:${t.id}:double`, 'double', ButtonStyle.Secondary, t.me.length > 2))] });
function settle(t) {
  const me = total(t.me), natural = me === 21 && t.me.length === 2; if (me <= 21 && !natural) while (total(t.bear) < 17) t.bear.push(card());
  const bear = total(t.bear), bearNatural = bear === 21 && t.bear.length === 2, back = me > 21 ? 0 : natural && !bearNatural ? Math.floor(t.n * 2.5) : natural && bearNatural ? t.n : bear > 21 || me > bear ? t.n * 2 : me === bear && !bearNatural ? t.n : 0;
  tables.delete(t.id); db.run('DELETE FROM bets WHERE id = ?', t.id); if (back) give(t.g, t.u, back); const won = back - t.n;
  return table(t, won > 0 ? [`🎉 ${natural ? 'Blackjack! ' : ''}You won **${num(won)}** ${t.c}`, COLOR.ok] : won === 0 ? ['A tie. You get your bet back.', COLOR.info] : [`${me > 21 ? 'Too many. ' : ''}You lost **${num(-won)}** ${t.c}`, COLOR.bad]);
}

/* ---- connect four ---- */
export function four(b) { for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) { const v = b[r][c]; if (v) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) if ([1, 2, 3].every(k => b[r + dr * k]?.[c + dc * k] === v)) return v; } return 0; }
const c4 = new Map(), view4 = (g, end) => ({ content: `🔴 <@${g.p[0]}> vs 🟡 <@${g.p[1]}>\n${g.b.map(r => r.map(v => ['⚫', '🔴', '🟡'][v]).join('')).join('\n')}\n1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣\n${end || `${g.turn ? '🟡' : '🔴'} <@${g.p[g.turn]}>'s turn`}`, components: end ? [] : [[0, 1, 2, 3], [4, 5, 6]].map(cs => new ActionRowBuilder().addComponents(cs.map(c => btn(`c4:${g.id}:${c}`, String(c + 1), ButtonStyle.Secondary, !!g.b[0][c])))), allowedMentions: { users: end ? [] : [g.p[g.turn]] } });

const bar = (part, all, n = 11) => iconBar(Math.min(1, part / all), n);

export function register() {
  for (const b of db.all('SELECT * FROM bets')) give(b.guild, b.user, b.n); db.run('DELETE FROM bets'); // games cut off by a restart

  B.slash(new S().setName('bake').setDescription('Bake a cookie every 30 minutes and collect them all').addUserOption(o => o.setName('collection').setDescription('See someone\'s cookie collection instead')), async i => {
    if (!settings(i.guild).economy.enabled) return fail(i, 'The economy is off in this server.'); const who = i.options.getUser('collection'), have = u => new Map(db.all('SELECT kind, n FROM bakes WHERE guild = ? AND user = ? AND kind >= 0', i.guild.id, u).map(r => [r.kind, r.n]));
    if (who) { const h = have(who.id); return say(i, embed(RARE.map(([name], k) => `**${name}**\n${COOKIES.map((c, n) => c[2] === k ? h.has(n) ? `${c[1]} ${c[0]}${h.get(n) > 1 ? ` ×${h.get(n)}` : ''}` : '❔ ???' : null).filter(Boolean).join(' · ')}`).join('\n\n'), { title: `${cut(who.username, 40)}'s cookies · ${h.size} of ${COOKIES.length}` })); }
    const last = db.get('SELECT n FROM bakes WHERE guild = ? AND user = ? AND kind = -1', i.guild.id, i.user.id)?.n || 0, wait = last + 30 * 60e3 - Date.now(); if (wait > 0) return fail(i, `The oven is still hot. Try again in ${dur(wait)}.`);
    const n = bakeOne(), [name, em, r] = COOKIES[n], [rare, , worth, color] = RARE[r], before = have(i.user.id), isNew = !before.has(n);
    db.tx(() => { db.run('INSERT INTO bakes VALUES (?, ?, -1, ?) ON CONFLICT (guild, user, kind) DO UPDATE SET n = excluded.n', i.guild.id, i.user.id, Date.now()); db.run('INSERT INTO bakes VALUES (?, ?, ?, 1) ON CONFLICT (guild, user, kind) DO UPDATE SET n = n + 1', i.guild.id, i.user.id, n); });
    const all = isNew && before.size + 1 === COOKIES.length, got = worth + (all ? 10000 : 0); give(i.guild.id, i.user.id, got);
    say(i, embed(`${em} You baked **${name}**! ${isNew ? '✨ **new**' : `×${before.get(n) + 1}`}\n+${num(worth)} ${cur(i.guild)}${all ? `\n\n👑 **You collected all ${COOKIES.length} cookies!** +${num(10000)} ${cur(i.guild)}` : ''}`, { color, footer: `${rare} · ${before.size + isNew} of ${COOKIES.length} collected` }));
  });

  /* word of the day */
  const board = (row, w) => { const g = JSON.parse(row?.guesses || '[]'), end = row?.done, lines = g.map(x => `${check(w.word, x)}  \`${x.toUpperCase()}\``); while (lines.length < 6 && !end) lines.push('⬜⬜⬜⬜⬜');
    return { embeds: [embed(`${lines.join('\n')}\n\n${end ? `${end === 1 ? `🎉 Got it in ${g.length}!` : `It was **${w.word.toUpperCase()}**.`}\nThe next word comes ${ts(midnight())}` : '🟩 right letter, right spot · 🟨 right letter, wrong spot'}`, { title: `📖 word #${w.n}`, color: end === 1 ? COLOR.ok : COLOR.pink, footer: row?.streak > 1 ? `🔥 ${row.streak} days in a row` : undefined })], components: [new ActionRowBuilder().addComponents(end ? btn(`word:share:${w.day}`, 'show the others') : btn(`word:guess:${w.day}`, 'guess', ButtonStyle.Primary))] }; };
  const mine = u => db.get('SELECT * FROM words WHERE user = ?', u);
  const now = (u, w) => { const r = mine(u); return r?.day === w.day ? r : { user: u, day: w.day, guesses: '[]', done: 0, streak: r?.done === 1 && r.day === new Date(Date.now() - 86400e3).toISOString().slice(0, 10) ? r.streak : 0 }; };
  B.slash(new S().setName('word').setDescription('Guess the word of the day in 6 tries. Everyone gets the same one'), i => { const w = today(); return say(i, board(now(i.user.id, w), w), { ephemeral: true }); });
  B.button('word', async (i, what, day) => {
    const w = today(); if (day !== w.day) return fail(i, 'That was yesterday\'s word. Use `/word` for the new one.'); const r = now(i.user.id, w);
    if (what === 'share') { if (!r.done) return; if (r.shared) return fail(i, 'You already showed it.'); db.run('UPDATE words SET shared = 1 WHERE user = ?', i.user.id); const g = JSON.parse(r.guesses); return say(i, embed(`${i.user} · word #${w.n} · **${r.done === 1 ? g.length : 'X'}/6**${r.streak > 1 ? ` · 🔥 ${r.streak}` : ''}\n${g.map(x => check(w.word, x)).join('\n')}`, { footer: 'play with /word' })); }
    if (r.done) return i.update(board(r, w));
    i.showModal(new ModalBuilder().setCustomId(`word:${w.day}`).setTitle(`word #${w.n}`).addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('w').setLabel('five letters').setStyle(TextInputStyle.Short).setMinLength(5).setMaxLength(5).setRequired(true))));
  });
  B.modal('word', async (i, day) => {
    const w = today(); if (day !== w.day) return fail(i, 'A new word just started. Use `/word` again.'); const r = now(i.user.id, w), x = i.fields.getTextInputValue('w').toLowerCase().trim(); if (r.done) return i.update(board(r, w)); if (!/^[a-z]{5}$/.test(x)) return fail(i, 'Use five letters from a to z.');
    const g = [...JSON.parse(r.guesses), x]; r.guesses = JSON.stringify(g); r.done = x === w.word ? 1 : g.length >= 6 ? 2 : 0; if (r.done === 1) r.streak++; if (r.done === 2) r.streak = 0;
    db.run('INSERT INTO words (user, day, guesses, done, streak, shared) VALUES (?, ?, ?, ?, ?, 0) ON CONFLICT (user) DO UPDATE SET day = excluded.day, guesses = excluded.guesses, done = excluded.done, streak = excluded.streak, shared = 0', i.user.id, w.day, r.guesses, r.done, r.streak);
    if (r.done === 1 && i.guild && settings(i.guild).economy.enabled) give(i.guild.id, i.user.id, 50 * (7 - g.length)); await i.update(board(r, w));
  });

  /* blackjack buttons */
  B.button('bj', async (i, id, what) => {
    const t = tables.get(id); if (!t) return fail(i, 'This game is over.'); if (i.user.id !== t.u) return fail(i, 'This isn\'t your game.'); t.at = Date.now(); t.i = i;
    if (what === 'double') { const w = db.get('SELECT wallet FROM econ WHERE guild = ? AND user = ?', t.g, t.u)?.wallet || 0; if (t.me.length > 2) return fail(i, 'Only on your first two cards.'); if (w < t.n) return fail(i, 'You don\'t have enough to double.'); give(t.g, t.u, -t.n); t.n *= 2; db.run('UPDATE bets SET n = ? WHERE id = ?', t.n, t.id); }
    if (what !== 'stand') t.me.push(card()); return i.update(what !== 'hit' || total(t.me) >= 21 ? settle(t) : table(t));
  });
  B.every(30e3, () => { for (const t of [...tables.values()]) if (Date.now() - t.at > 3 * 60e3) { const r = settle(t); t.i.editReply(r).catch(() => { }); } for (const [k, g] of c4) if (Date.now() - g.at > 3600e3) c4.delete(k); }, 'open games');

  B.slash(new S().setName('connect4').setDescription('Connect four against someone').addUserOption(o => o.setName('opponent').setDescription('Who').setRequired(true)), i => {
    const o = i.options.getUser('opponent'); if (o.bot || o.id === i.user.id) return fail(i, 'Pick another person.'); const g = { id: newId(), p: [i.user.id, o.id], turn: 0, b: Array.from({ length: 6 }, () => Array(7).fill(0)), at: Date.now() }; c4.set(g.id, g); return i.reply({ ...view4(g), allowedMentions: { users: [o.id] } });
  }, { group: 'fun' });
  B.button('c4', async (i, id, c) => {
    const g = c4.get(id); if (!g) return fail(i, 'This game is over.'); if (i.user.id !== g.p[g.turn]) return fail(i, g.p.includes(i.user.id) ? 'Not your turn.' : 'You\'re not in this game.');
    let r = 5; while (r >= 0 && g.b[r][+c]) r--; if (r < 0) return fail(i, 'That column is full.'); g.b[r][+c] = g.turn + 1; g.at = Date.now(); const w = four(g.b), full = g.b[0].every(Boolean); if (w || full) { c4.delete(id); return i.update(view4(g, w ? `🏆 <@${g.p[g.turn]}> wins!` : '🤝 it\'s a draw')); } g.turn = 1 - g.turn; return i.update(view4(g));
  });

  /* one card with everything about you here */
  B.slash(new S().setName('profile').setDescription('Your card: level, voice, cookies, streaks and collection').addUserOption(o => o.setName('user').setDescription('Who')), i => {
    const u = i.options.getUser('user') || i.user, g = i.guild.id, m = i.guild.members.cache.get(u.id), l = db.get('SELECT * FROM levels WHERE guild = ? AND user = ?', g, u.id), lv = levelOf(l?.xp || 0), e = db.get('SELECT * FROM econ WHERE guild = ? AND user = ?', g, u.id), w = mine(u.id), b = db.get('SELECT * FROM birthdays WHERE guild = ? AND user = ?', g, u.id), rank = l ? db.get('SELECT COUNT(*) AS n FROM levels WHERE guild = ? AND xp > ?', g, l.xp).n + 1 : 0, s = settings(i.guild);
    const f = [], add = (name, value) => f.push({ name, value: String(value), inline: true }), baked = db.get('SELECT COUNT(*) AS n FROM bakes WHERE guild = ? AND user = ? AND kind >= 0', g, u.id).n, kv = k => db.kvGet(`act:${k}:${u.id}`, 0) || 0;
    add('messages', num(l?.msgs)); add('in voice', dur((l?.voice || 0) * 60e3) || '0 min'); if (rank) add('place', `#${rank}`); if (s.economy.enabled) { add('money', `${num((e?.wallet || 0) + (e?.bank || 0))} ${s.economy.currency}`); add('collection', `${baked} of ${COOKIES.length} 🍪`); }
    if (e?.streak > 1) add('daily streak', `🔥 ${e.streak}`); if (w?.streak > 1) add('word streak', `📖 ${w.streak}`); if (kv('hug') + kv('pat')) add('love', `🫂 ${kv('hug')} · 🤲 ${kv('pat')}`); if (b) add('birthday', `🎂 ${b.day}.${b.month}.`); if (m?.joinedTimestamp) add('here since', ts(m.joinedTimestamp, 'D'));
    return say(i, glowing(embed(`### Level ${lv.level}\n${bar(lv.into, lv.next)}\n-# ${num(lv.into)} / ${num(lv.next)} XP`, { author: { name: m?.displayName || u.username, iconURL: u.displayAvatarURL({ size: 128 }) }, fields: f }), (m || u).displayAvatarURL({ extension: 'png', forceStatic: true, size: 1024 })));
  });

  /* what happened here */
  B.slash(new S().setName('recap').setDescription('What happened in this server in the last days').addIntegerOption(o => o.setName('days').setDescription('7 or 30 (default 7)').addChoices({ name: '7 days', value: 7 }, { name: '30 days', value: 30 })), i => {
    const n = i.options.getInteger('days') || 7, g = i.guild.id, from = k => new Date(Date.now() - k * 86400e3).toISOString().slice(0, 10), rows = db.all('SELECT * FROM stats WHERE guild = ? AND day > ? ORDER BY day', g, from(n)), sum = k => rows.reduce((a, r) => a + (r[k] || 0), 0);
    if (!sum('msgs') && !sum('voice')) return fail(i, 'Nothing to tell yet. Ask again in a few days.'); const old = db.get('SELECT SUM(msgs) AS n FROM stats WHERE guild = ? AND day > ? AND day <= ?', g, from(n * 2), from(n))?.n || 0, best = [...rows].sort((a, b) => b.msgs - a.msgs)[0], top = db.all('SELECT user, SUM(xp) AS v FROM xpday WHERE guild = ? AND day > ? GROUP BY user ORDER BY v DESC LIMIT 5', g, from(n)), diff = old ? Math.round((sum('msgs') / old - 1) * 100) : null;
    const max = Math.max(1, ...rows.map(r => r.msgs)), graph = Array.from({ length: n }, (_, k) => rows.find(r => r.day === from(n - 1 - k))?.msgs || 0).map(v => '▁▂▃▄▅▆▇█'[Math.round(v / max * 7)]).join('');
    return say(i, embed(`\`${graph}\`\n💬 **${num(sum('msgs'))}** messages${diff === null ? '' : ` (${diff >= 0 ? '+' : ''}${diff}% compared with before)`}\n🔊 **${dur(sum('voice') * 60e3) || '0 min'}** in voice\n👋 **${num(sum('joins'))}** joined, **${num(sum('leaves'))}** left\n📅 busiest day: **${new Date(best.day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}** with ${num(best.msgs)}${top.length ? `\n\n**most active**\n${top.map((t, k) => `${['🥇', '🥈', '🥉', '4.', '5.'][k]} <@${t.user}> · ${num(t.v)} XP`).join('\n')}` : ''}`, { title: `${esc(i.guild.name)} · the last ${n} days` }), { allowedMentions: { parse: [] } });
  });
}
