// Fun: 8ball, dice, rock-paper-scissors, ship, hugs, jokes, would-you-rather, truth/dare, trivia, tic-tac-toe and more.
import { SlashCommandBuilder as S, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { B } from '../bear.js';
import { db } from '../db.js';
import { embed, say, fail, pick, rand, COLOR, cut } from '../util.js';
import { card, cafe, boxed, nameOf, pairCard } from '../cards.js';

const BALL = ['yes 🧸', 'no.', 'absolutely', 'not a chance', 'ask again after a cookie', 'the bear says maybe', 'definitely', 'i wouldn\'t count on it', 'signs point to yes', 'very doubtful', 'without a doubt', 'my sources say no', 'outlook good', 'better not tell you now', 'it is certain', 'concentrate and ask again'];
const JOKES = ['why did the bear dissolve in water? it was a polar bear.', 'what do you call a bear with no teeth? a gummy bear.', 'why don\'t cookies ever get lost? they always follow the crumbs.', 'my wifi went down for 5 minutes, so i had to talk to my family. they seem like nice people.', 'i told my computer i needed a break. it said: no problem, i\'ll go to sleep.', 'what\'s a bear\'s favourite drink? koka-koala.', 'why was the cookie sad? its mom was a wafer so long.', 'i\'m reading a book about anti-gravity. it\'s impossible to put down.', 'what did the ocean say to the beach? nothing, it just waved.', 'why do programmers prefer dark mode? because light attracts bugs.', 'i used to play piano by ear. now i use my hands.', 'what do you call a sleeping bull? a bulldozer.'];
const WYR = ['have unlimited cookies or unlimited coffee', 'only listen to one song forever or never hear your favourite song again', 'be able to fly or be invisible', 'live without music or without movies', 'always be 10 minutes late or 20 minutes early', 'have a pet bear or a pet dragon', 'know every language or play every instrument', 'never use discord again or never use tiktok again', 'have your playlist on shuffle forever or never skip a song', 'be famous or be rich and unknown', 'talk to animals or speak to ghosts', 'relive the same day forever or skip to the end of your life'];
const TRUTH = ['what\'s the last song you listened to?', 'who in this server would you trust with your password?', 'what\'s your most embarrassing search?', 'what\'s a song you secretly love?', 'when did you last cry and why?', 'what\'s your weirdest habit?', 'what\'s the worst gift you got?', 'who was your first crush?', 'what\'s something you\'ve never told anyone here?', 'what\'s your biggest fear?', 'what app do you spend the most time on?', 'what\'s the pettiest thing you\'ve done?'];
const DARE = ['change your nickname to "cookie lover" for an hour', 'send the 5th photo in your gallery (if it\'s safe)', 'type with your elbows for your next message', 'say something nice about the person above you', 'set your status to a song lyric for an hour', 'speak only in emojis for 3 messages', 'join a voice channel and sing one line', 'tell everyone your screen time', 'use a bear pfp for a day', 'send a voice message saying "i love bear"', 'compliment 3 people here', 'type your next message backwards'];
const FACTS = ['bears can smell food from about 30 km away.', 'a group of bears is called a sloth or a sleuth.', 'polar bears have black skin under their white fur.', 'bears can run up to 55 km/h.', 'the teddy bear is named after US president Theodore "Teddy" Roosevelt.', 'giant pandas spend up to 14 hours a day eating.', 'bears have a very good memory, especially for food spots.', 'sun bears have tongues up to 25 cm long.', 'brown bears can live more than 25 years in the wild.', 'bears are mostly left-pawed (well, that one is a rumour).', 'a newborn panda is about 1/900 of its mother\'s size.', 'koalas are not bears. sorry.'];
const COMPLIMENTS = ['you have great taste in music', 'your vibe is immaculate', 'you make this server better', 'you\'re cooler than the other side of the pillow', 'your pfp goes hard', 'you deserve a warm cookie', 'the bear likes you. that\'s rare.', 'you\'re the reason the group chat is fun'];
const TRIVIA = [
  ['How many strings does a standard guitar have?', '6', ['4', '5', '7']], ['What planet is known as the red planet?', 'Mars', ['Venus', 'Jupiter', 'Mercury']], ['How many minutes are in a day?', '1440', ['1240', '1640', '1000']],
  ['Which ocean is the largest?', 'Pacific', ['Atlantic', 'Indian', 'Arctic']], ['What is the capital of Portugal?', 'Lisbon', ['Porto', 'Madrid', 'Faro']], ['What is the capital of Switzerland?', 'Bern', ['Zurich', 'Geneva', 'Basel']],
  ['Which element has the symbol O?', 'Oxygen', ['Gold', 'Osmium', 'Iron']], ['How many players on a football (soccer) team on the field?', '11', ['10', '9', '12']], ['What year did the first iPhone come out?', '2007', ['2005', '2008', '2010']],
  ['What is the fastest land animal?', 'Cheetah', ['Lion', 'Horse', 'Greyhound']], ['How many keys does a standard piano have?', '88', ['76', '92', '64']], ['Which language has the most native speakers?', 'Mandarin Chinese', ['English', 'Spanish', 'Hindi']],
  ['What do bees make?', 'Honey', ['Wax only', 'Milk', 'Silk']], ['What is the largest planet?', 'Jupiter', ['Saturn', 'Neptune', 'Earth']], ['What is H2O?', 'Water', ['Hydrogen', 'Salt', 'Oxygen']],
  ['Which instrument has 4 strings and is played with a bow?', 'Violin', ['Guitar', 'Harp', 'Banjo']], ['How many continents are there?', '7', ['5', '6', '8']], ['What does BPM stand for in music?', 'Beats per minute', ['Bass per measure', 'Bars per minute', 'Beats per measure']],
];
const actions = { hug: ['hugs', '🫂'], pat: ['pats', '🤲'], boop: ['boops', '👉'], slap: ['slaps', '🖐️'] };
const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

const TOP = new Set(['cookie']);
const slash = (d, run) => B.slash(d, run, TOP.has(d.name) ? {} : { group: 'fun', groupDescription: 'Fun & games: 8ball, dice, ship, trivia, tic-tac-toe and more' });

export function register() {
  slash(new S().setName('8ball').setDescription('Ask the magic bear').addStringOption(o => o.setName('question').setDescription('Question').setRequired(true).setMaxLength(300)), i => say(i, `🎱 **${cut(i.options.getString('question'), 300)}**\n${pick(BALL)}`));
  const drawn = new Map();
  slash(new S().setName('pixel').setDescription('Turn someone into latte art, a cookie or a record')
    .addStringOption(o => o.setName('as').setDescription('What').setRequired(true).addChoices({ name: 'latte art ☕', value: 'latte' }, { name: 'a cookie in the café 🍪', value: 'cookie' }, { name: 'a record 💿', value: 'record' }, { name: 'covered in sprinkles 🌈', value: 'sprinkles' }))
    .addUserOption(o => o.setName('user').setDescription('Who (empty = you)')), async i => {
    if (Date.now() - (drawn.get(i.user.id) || 0) < 8000) return fail(i, 'One picture at a time. Try again in a few seconds.'); drawn.set(i.user.id, Date.now()); if (drawn.size > 500) drawn.clear();
    await i.deferReply(); const u = i.options.getUser('user') || i.user, name = nameOf(u, i.options.getMember?.('user') || (u.id === i.user.id ? i.member : null)), as = i.options.getString('as'), d = new Date();
    const file = await (as === 'latte' ? card('welcome_latte', u, { shop: 'bear\'s café', date: `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`, name, order: `order no. ${rand(1, 999)}`, l1: pick(['1x cute latte', '1x oat milk', '2x foam art']), l2: pick(['1x cookie', '1x cinnamon', '3x sugar']), bye: 'enjoy!' })
      : as === 'cookie' ? card(cafe(d), u, { hi: pick(['fresh cookie', 'cookie no. 1', 'just baked']), name }) : as === 'record' ? card('welcome_record', u, { top: pick(['now playing', 'song of the day', 'on repeat']), name }) : card('boost', u, { top: 'extra sprinkles for', name, line: pick(['because why not', 'you deserve it', 'looking sweet']), line2: '' }));
    if (!file) return fail(i, 'The bear is busy drawing. Try again in a moment.'); return i.editReply(boxed(u.id === i.user.id ? `**${name}** as ${{ latte: 'latte art', cookie: 'a cookie', record: 'a record', sprinkles: 'a very sweet cookie' }[as]}` : `${i.user} drew ${u}`, file));
  });
  slash(new S().setName('coinflip').setDescription('Heads or tails'), i => say(i, `🪙 **${Math.random() < 0.5 ? 'heads' : 'tails'}**`));
  slash(new S().setName('roll').setDescription('Roll dice, e.g. 2d6+3').addStringOption(o => o.setName('dice').setDescription('Default d6')), i => {
    const m = (i.options.getString('dice') || 'd6').toLowerCase().replace(/\s/g, '').match(/^(\d*)d(\d+)([+-]\d+)?$/);
    if (!m || +m[2] < 2 || +(m[1] || 1) > 100 || +m[2] > 1e6) return fail(i, 'Use dice like `d20`, `2d6` or `3d8+2`.');
    const rolls = Array.from({ length: +(m[1] || 1) }, () => rand(1, +m[2])), total = rolls.reduce((a, b) => a + b, 0) + +(m[3] || 0);
    say(i, `🎲 **${total}**${rolls.length > 1 || m[3] ? ` · ${cut(rolls.join(' + '), 300)}${m[3] || ''}` : ''}`);
  });
  slash(new S().setName('rps').setDescription('Rock paper scissors against bear').addStringOption(o => o.setName('pick').setDescription('Your pick').setRequired(true).addChoices({ name: 'rock 🪨', value: 'rock' }, { name: 'paper 📄', value: 'paper' }, { name: 'scissors ✂️', value: 'scissors' })), i => {
    const me = i.options.getString('pick'), bear = pick(['rock', 'paper', 'scissors']), beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    say(i, `you: **${me}** · bear: **${bear}**\n${me === bear ? 'a tie 🤝' : beats[me] === bear ? 'you win 🎉' : 'bear wins 🧸'}`);
  });
  slash(new S().setName('choose').setDescription('Let bear pick for you').addStringOption(o => o.setName('options').setDescription('Options separated by | or ,').setRequired(true)), i => {
    const o = i.options.getString('options').split(/[|,]/).map(x => x.trim()).filter(Boolean); o.length < 2 ? fail(i, 'Give at least 2 options.') : say(i, `🧸 i pick **${cut(pick(o), 200)}**`);
  });
  slash(new S().setName('rate').setDescription('Bear rates anything out of 10').addStringOption(o => o.setName('thing').setDescription('What').setRequired(true).setMaxLength(200)), i => say(i, `🧸 i rate **${i.options.getString('thing')}** a **${hash(i.options.getString('thing').toLowerCase()) % 11}/10**`));
  const who = (i, k, u) => nameOf(u, i.options.getMember?.(k) || (u.id === i.user.id ? i.member : null));
  slash(new S().setName('ship').setDescription('How well two people match').addUserOption(o => o.setName('a').setDescription('First').setRequired(true)).addUserOption(o => o.setName('b').setDescription('Second (default: you)')), async i => {
    const a = i.options.getUser('a'), b = i.options.getUser('b') || i.user, p = hash([a.id, b.id].sort().join()) % 101, f = Math.round(p / 10), last = p > 85 ? 'soulmates.' : p > 60 ? 'cute together' : p > 35 ? 'could work' : 'just friends 🧸';
    await i.deferReply(); const file = await pairCard(p >= 50 ? 'ship_good' : 'ship_bad', a, b, who(i, 'a', a), who(i, 'b', b), { pct: p + '%', bar: String(p / 100) });
    return file ? i.editReply(boxed(`💘 **${a.username}** × **${b.username}** · ${last}`, file)) : say(i, `💘 **${a.username}** × **${b.username}**\n${'💗'.repeat(f)}${'🤍'.repeat(10 - f)} **${p}%**\n${last}`);
  });
  for (const [name, [verb, em]] of Object.entries(actions)) {
    slash(new S().setName(name).setDescription(`${verb.replace(/s$/, '')} someone`).addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)), async i => {
      const u = i.options.getUser('user'); const k = `act:${name}:${u.id}`; const n = (db.kvGet(k, 0) || 0) + 1; db.kvSet(k, n);
      const text = `${em} ${i.user} ${verb} ${u}${u.id === i.client.user.id ? ' 🧸💗' : ''}\n-# ${u.username} has been ${verb.replace(/s$/, '')}${name === 'pat' ? 'ted' : name === 'slap' ? 'ped' : name === 'hug' ? 'ged' : 'ed'} ${n} time${n === 1 ? '' : 's'}`;
      await i.deferReply(); const a = who(i, '', i.user), b = who(i, 'user', u), file = await pairCard(name, i.user, u, a, b, { line: `${cut(a, 16)} ${verb} ${cut(b, 16)}` }); return file ? i.editReply(boxed(text, file)) : say(i, text);
    });
  }
  slash(new S().setName('joke').setDescription('A bad joke'), i => say(i, `😹 ${pick(JOKES)}`));
  slash(new S().setName('wyr').setDescription('Would you rather…'), async i => {
    const q = pick(WYR), [a, b] = q.split(' or ');
    const msg = await say(i, embed(`🅰️ ${a}\n\n**or**\n\n🅱️ ${b}`, { title: 'would you rather…' }));
    const m = msg?.react ? msg : await i.fetchReply().catch(() => null); if (m) { await m.react('🅰️').catch(() => { }); await m.react('🅱️').catch(() => { }); }
  });
  slash(new S().setName('truth').setDescription('A truth question'), i => say(i, `🟢 **truth:** ${pick(TRUTH)}`));
  slash(new S().setName('dare').setDescription('A dare'), i => say(i, `🔴 **dare:** ${pick(DARE)}`));
  slash(new S().setName('bearfact').setDescription('A fact about bears'), i => say(i, `🐻 ${pick(FACTS)}`));
  slash(new S().setName('compliment').setDescription('Compliment someone').addUserOption(o => o.setName('user').setDescription('Who')), i => say(i, `💗 ${i.options.getUser('user') || i.user}, ${pick(COMPLIMENTS)}`));
  slash(new S().setName('cookie').setDescription('Give someone a cookie 🍪').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)), i => {
    const u = i.options.getUser('user'), k = `cookies:${u.id}`, n = (db.kvGet(k, 0) || 0) + 1; db.kvSet(k, n);
    say(i, `🍪 ${i.user} gave ${u} a cookie! they have **${n}** cookie${n === 1 ? '' : 's'} from people now.`);
  });
  slash(new S().setName('mock').setDescription('mAkE tExT lIkE tHiS').addStringOption(o => o.setName('text').setDescription('Text').setRequired(true).setMaxLength(1000)), i => say(i, [...i.options.getString('text')].map((c, k) => k % 2 ? c.toUpperCase() : c.toLowerCase()).join('')));
  slash(new S().setName('reverse').setDescription('txet esreveR').addStringOption(o => o.setName('text').setDescription('Text').setRequired(true).setMaxLength(1000)), i => say(i, [...i.options.getString('text')].reverse().join('')));
  slash(new S().setName('clap').setDescription('put 👏 claps 👏 between 👏 words').addStringOption(o => o.setName('text').setDescription('Text').setRequired(true).setMaxLength(800)), i => say(i, i.options.getString('text').split(/\s+/).join(' 👏 ')));
  slash(new S().setName('emojify').setDescription('turn text into 🇪🇲🇴🇯🇮 letters').addStringOption(o => o.setName('text').setDescription('Text').setRequired(true).setMaxLength(80)), i => {
    const map = { 0: '0️⃣', 1: '1️⃣', 2: '2️⃣', 3: '3️⃣', 4: '4️⃣', 5: '5️⃣', 6: '6️⃣', 7: '7️⃣', 8: '8️⃣', 9: '9️⃣', '!': '❗', '?': '❓', ' ': '   ' };
    say(i, [...i.options.getString('text').toLowerCase()].map(c => /[a-z]/.test(c) ? `:regional_indicator_${c}:` : map[c] || c).join(' ').slice(0, 2000));
  });
  slash(new S().setName('trivia').setDescription('A quick trivia question'), async i => {
    const [q, right, wrong] = pick(TRIVIA), answers = [right, ...wrong].sort(() => Math.random() - 0.5);
    const id = Math.random().toString(36).slice(2, 8);
    await say(i, { embeds: [embed(`**${q}**\nyou have 20 seconds`, { title: '🧠 trivia' })], components: [new ActionRowBuilder().addComponents(answers.map((a, k) => new ButtonBuilder().setCustomId(`triv:${id}:${k}:${a === right ? 1 : 0}`).setLabel(a).setStyle(ButtonStyle.Secondary)))] });
    setTimeout(() => i.editReply({ components: [] }).catch(() => { }), 20e3);
  });
  const answered = new Map();
  B.button('triv', async (i, id, k, right) => {
    const set = answered.get(id) || new Set(); if (set.has(i.user.id)) return fail(i, 'You already answered.'); set.add(i.user.id); answered.set(id, set);
    say(i, right === '1' ? `✅ ${i.user} got it right!` : `❌ ${i.user}, that's not it.`, { color: right === '1' ? COLOR.ok : COLOR.bad, ephemeral: right !== '1' });
  });

  // tic-tac-toe between two people, with buttons
  const games = new Map();
  const board = g => [0, 1, 2].map(r => new ActionRowBuilder().addComponents([0, 1, 2].map(c => { const k = r * 3 + c, v = g.b[k]; return new ButtonBuilder().setCustomId(`ttt:${g.id}:${k}`).setLabel(v || '·').setStyle(v === 'X' ? ButtonStyle.Danger : v === 'O' ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(!!v || !!g.over); })));
  const win = b => [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]].find(([a, c, d]) => b[a] && b[a] === b[c] && b[a] === b[d]);
  slash(new S().setName('tictactoe').setDescription('Tic-tac-toe against someone').addUserOption(o => o.setName('opponent').setDescription('Who').setRequired(true)), async i => {
    const o = i.options.getUser('opponent'); if (o.bot || o.id === i.user.id) return fail(i, 'Pick another person.');
    const g = { id: Math.random().toString(36).slice(2, 8), p: [i.user.id, o.id], turn: 0, b: Array(9).fill(null) }; games.set(g.id, g);
    say(i, { content: `❌ ${i.user} vs ⭕ ${o}\n<@${g.p[0]}>'s turn`, components: board(g) });
  });
  B.button('ttt', async (i, id, k) => {
    const g = games.get(id); if (!g) return fail(i, 'This game is over.');
    if (i.user.id !== g.p[g.turn]) return fail(i, g.p.includes(i.user.id) ? 'Not your turn.' : 'You\'re not in this game.');
    g.b[+k] = g.turn ? 'O' : 'X';
    const w = win(g.b), full = g.b.every(Boolean);
    if (w || full) { g.over = 1; games.delete(id); return i.update({ content: w ? `🏆 <@${g.p[g.turn]}> wins!` : '🤝 it\'s a draw', components: board(g) }); }
    g.turn = 1 - g.turn; i.update({ content: `❌ <@${g.p[0]}> vs ⭕ <@${g.p[1]}>\n<@${g.p[g.turn]}>'s turn`, components: board(g) });
  });
}
