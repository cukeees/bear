// Economy with cookies 🍪 (pretend money, per server): daily, work, beg, pay, bank, rob, gamble, shop with roles.
import { SlashCommandBuilder as S, PermissionFlagsBits as P } from 'discord.js';
import { B } from '../bear.js';
import { db, settings, J } from '../db.js';
import { embed, ok, fail, say, num, rand, pick, dur, COLOR } from '../util.js';

const acct = (g, u) => { db.run('INSERT OR IGNORE INTO econ (guild, user) VALUES (?, ?)', g, u); return db.get('SELECT * FROM econ WHERE guild = ? AND user = ?', g, u); };
const add = (g, u, wallet = 0, bank = 0) => { acct(g, u); db.run('UPDATE econ SET wallet = wallet + ?, bank = bank + ? WHERE guild = ? AND user = ?', wallet, bank, g, u); };
const JOBS = ['baked a tray of cookies', 'fixed a bug in Brew', 'walked a neighbour\'s cat', 'DJ\'d a party', 'timed lyrics for an album', 'sold handmade bracelets', 'moderated a chaotic server', 'streamed for 3 hours', 'carried someone in ranked', 'wrote a poem for a stranger', 'cleaned the bear\'s room'];
const amount = (v, have) => v === 'all' ? have : v === 'half' ? Math.floor(have / 2) : Math.floor(Number(String(v).replace(/[,_k]/gi, m => m.toLowerCase() === 'k' ? '000' : '')));

export function register() {
  const cur = g => settings(g).economy.currency;
  const on = i => { if (!settings(i.guild).economy.enabled) { fail(i, 'The economy is off in this server.'); return false; } return true; };

  B.slash(new S().setName('balance').setDescription('Your cookies').addUserOption(o => o.setName('user').setDescription('Who')), async i => {
    if (!on(i)) return; const u = i.options.getUser('user') || i.user, a = acct(i.guild.id, u.id), c = cur(i.guild);
    say(i, embed(`**Wallet:** ${num(a.wallet)} ${c}\n**Bank:** ${num(a.bank)} ${c}\n**Total:** ${num(a.wallet + a.bank)} ${c}${a.streak > 1 ? `\n🔥 ${a.streak}-day streak` : ''}`, { author: { name: u.username, iconURL: u.displayAvatarURL() } }));
  });
  B.slash(new S().setName('daily').setDescription('Your daily cookies (streaks give more)'), async i => {
    if (!on(i)) return; const a = acct(i.guild.id, i.user.id), now = Date.now(), wait = a.daily + 20 * 3600e3 - now;
    if (wait > 0) return fail(i, `Come back in ${dur(wait)}.`);
    const streak = now - a.daily < 48 * 3600e3 ? a.streak + 1 : 1, base = settings(i.guild).economy.daily, got = base + Math.min(streak - 1, 30) * Math.round(base / 10);
    db.run('UPDATE econ SET wallet = wallet + ?, daily = ?, streak = ? WHERE guild = ? AND user = ?', got, now, streak, i.guild.id, i.user.id);
    ok(i, `You got **${num(got)}** ${cur(i.guild)}${streak > 1 ? ` · 🔥 ${streak}-day streak` : ''}`);
  });
  B.slash(new S().setName('work').setDescription('Work for cookies (every hour)'), async i => {
    if (!on(i)) return; const a = acct(i.guild.id, i.user.id), wait = a.work + 3600e3 - Date.now();
    if (wait > 0) return fail(i, `You're tired. Rest for ${dur(wait)}.`);
    const e = settings(i.guild).economy, got = rand(e.workMin, e.workMax);
    db.run('UPDATE econ SET wallet = wallet + ?, work = ? WHERE guild = ? AND user = ?', got, Date.now(), i.guild.id, i.user.id);
    ok(i, `You ${pick(JOBS)} and earned **${num(got)}** ${cur(i.guild)}`);
  });
  const begCd = new Map();
  B.slash(new S().setName('beg').setDescription('Ask the bear for a few cookies'), async i => {
    if (!on(i)) return; const k = i.guild.id + i.user.id; if (Date.now() - (begCd.get(k) || 0) < 60e3) return fail(i, 'The bear needs a minute.'); begCd.set(k, Date.now());
    if (Math.random() < 0.35) return say(i, pick(['the bear stares at you. no cookies today.', 'the bear is asleep. shh.', 'the bear ate them all. sorry.']), { color: COLOR.info });
    const got = rand(5, 40); add(i.guild.id, i.user.id, got); ok(i, `The bear gives you **${got}** ${cur(i.guild)} 🧸`);
  });
  B.slash(new S().setName('pay').setDescription('Give someone cookies').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addStringOption(o => o.setName('amount').setDescription('Number, half or all').setRequired(true)), async i => {
    if (!on(i)) return; const u = i.options.getUser('user'); if (u.bot || u.id === i.user.id) return fail(i, 'Pick someone else.');
    const a = acct(i.guild.id, i.user.id), n = amount(i.options.getString('amount'), a.wallet);
    if (!(n > 0) || n > a.wallet) return fail(i, `You have ${num(a.wallet)} in your wallet.`);
    add(i.guild.id, i.user.id, -n); add(i.guild.id, u.id, n); ok(i, `You gave ${u} **${num(n)}** ${cur(i.guild)}`);
  });
  B.slash(new S().setName('bank').setDescription('Keep cookies safe from robbers')
    .addSubcommand(s => s.setName('deposit').setDescription('Put cookies in the bank').addStringOption(o => o.setName('amount').setDescription('Number, half or all').setRequired(true)))
    .addSubcommand(s => s.setName('withdraw').setDescription('Take cookies out').addStringOption(o => o.setName('amount').setDescription('Number, half or all').setRequired(true))), async i => {
    if (!on(i)) return; const a = acct(i.guild.id, i.user.id), dep = i.options.getSubcommand() === 'deposit', n = amount(i.options.getString('amount'), dep ? a.wallet : a.bank);
    if (!(n > 0) || n > (dep ? a.wallet : a.bank)) return fail(i, 'You don\'t have that many.');
    add(i.guild.id, i.user.id, dep ? -n : n, dep ? n : -n); ok(i, `${dep ? 'Deposited' : 'Withdrew'} **${num(n)}** ${cur(i.guild)}`);
  });
  const robCd = new Map();
  B.slash(new S().setName('rob').setDescription('Try to steal from someone\'s wallet (risky)').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)), async i => {
    if (!on(i)) return; const u = i.options.getUser('user'); if (u.bot || u.id === i.user.id) return fail(i, 'Nope.');
    const k = i.guild.id + i.user.id; if (Date.now() - (robCd.get(k) || 0) < 30 * 60e3) return fail(i, 'Lay low for a while first.'); robCd.set(k, Date.now());
    const me = acct(i.guild.id, i.user.id), them = acct(i.guild.id, u.id);
    if (them.wallet < 100) return fail(i, 'They barely have any cookies. Leave them alone.');
    if (me.wallet < 100) return fail(i, 'You need at least 100 in your wallet to try.');
    if (Math.random() < 0.45) { const n = Math.floor(them.wallet * (0.1 + Math.random() * 0.3)); add(i.guild.id, u.id, -n); add(i.guild.id, i.user.id, n); return ok(i, `You stole **${num(n)}** ${cur(i.guild)} from ${u} 😈`); }
    const fine = Math.floor(me.wallet * 0.25); add(i.guild.id, i.user.id, -fine); add(i.guild.id, u.id, fine);
    say(i, `🚨 Caught! You paid ${u} **${num(fine)}** ${cur(i.guild)}.`, { color: COLOR.bad });
  });
  const bet = (i, n) => { const a = acct(i.guild.id, i.user.id); if (!(n > 0) || n > a.wallet) { fail(i, `You have ${num(a.wallet)} in your wallet.`); return false; } return true; };
  B.slash(new S().setName('gamble').setDescription('Games with your cookies')
    .addSubcommand(s => s.setName('coinflip').setDescription('Double or nothing').addStringOption(o => o.setName('amount').setDescription('Bet').setRequired(true)).addStringOption(o => o.setName('side').setDescription('heads or tails').setRequired(true).addChoices({ name: 'heads', value: 'heads' }, { name: 'tails', value: 'tails' })))
    .addSubcommand(s => s.setName('slots').setDescription('Spin the slots').addStringOption(o => o.setName('amount').setDescription('Bet').setRequired(true)))
    .addSubcommand(s => s.setName('dice').setDescription('Roll higher than the bear').addStringOption(o => o.setName('amount').setDescription('Bet').setRequired(true))), async i => {
    if (!on(i)) return; const sub = i.options.getSubcommand(), a = acct(i.guild.id, i.user.id), n = amount(i.options.getString('amount'), a.wallet), c = cur(i.guild);
    if (!bet(i, n)) return;
    if (sub === 'coinflip') { const r = Math.random() < 0.5 ? 'heads' : 'tails', win = r === i.options.getString('side'); add(i.guild.id, i.user.id, win ? n : -n); return say(i, `🪙 **${r}**: you ${win ? `won **${num(n)}**` : `lost **${num(n)}**`} ${c}`, { color: win ? COLOR.ok : COLOR.bad }); }
    if (sub === 'dice') { const me = rand(1, 6) + rand(1, 6), bear = rand(1, 6) + rand(1, 6), d = me > bear ? n : me < bear ? -n : 0; add(i.guild.id, i.user.id, d); return say(i, `🎲 You **${me}** · bear **${bear}**: ${d > 0 ? `won **${num(n)}**` : d < 0 ? `lost **${num(n)}**` : 'a tie, no change'} ${c}`, { color: d > 0 ? COLOR.ok : d < 0 ? COLOR.bad : COLOR.info }); }
    const icons = ['🍪', '🧸', '🍒', '💖', '☕', '⭐'], r = [pick(icons), pick(icons), pick(icons)];
    const mult = r[0] === r[1] && r[1] === r[2] ? (r[0] === '🧸' ? 10 : 5) : r[0] === r[1] || r[1] === r[2] || r[0] === r[2] ? 1.5 : 0;
    const d = Math.floor(n * mult) - n; add(i.guild.id, i.user.id, d);
    say(i, `🎰 | ${r.join(' | ')} |\n${d > 0 ? `you won **${num(d)}**` : d === 0 ? 'you got your bet back' : `you lost **${num(n)}**`} ${c}`, { color: d >= 0 ? COLOR.ok : COLOR.bad });
  });
  B.slash(new S().setName('shop').setDescription('Spend cookies on roles and items')
    .addSubcommand(s => s.setName('list').setDescription('What\'s for sale'))
    .addSubcommand(s => s.setName('buy').setDescription('Buy something').addIntegerOption(o => o.setName('id').setDescription('Item number').setRequired(true)))
    .addSubcommand(s => s.setName('inventory').setDescription('What you own'))
    .addSubcommand(s => s.setName('add').setDescription('Add an item (staff)').addStringOption(o => o.setName('name').setDescription('Name').setRequired(true).setMaxLength(60)).addIntegerOption(o => o.setName('price').setDescription('Price').setRequired(true).setMinValue(1))
      .addRoleOption(o => o.setName('role').setDescription('Role it gives')).addStringOption(o => o.setName('description').setDescription('Description').setMaxLength(200)))
    .addSubcommand(s => s.setName('remove').setDescription('Remove an item (staff)').addIntegerOption(o => o.setName('id').setDescription('Item number').setRequired(true)))
    .addSubcommand(s => s.setName('give').setDescription('Give or take cookies (staff)').addUserOption(o => o.setName('user').setDescription('Who').setRequired(true)).addIntegerOption(o => o.setName('amount').setDescription('Negative takes').setRequired(true))), async i => {
    if (!on(i)) return; const sub = i.options.getSubcommand(), c = cur(i.guild), staff = i.member.permissions.has(P.ManageGuild);
    if (['add', 'remove', 'give'].includes(sub) && !staff) return fail(i, 'Staff only (Manage Server).');
    if (sub === 'add') { db.run('INSERT INTO shop (guild, name, price, role, description) VALUES (?, ?, ?, ?, ?)', i.guild.id, i.options.getString('name'), i.options.getInteger('price'), i.options.getRole('role')?.id || null, i.options.getString('description') || ''); return ok(i, 'Item added.'); }
    if (sub === 'remove') { db.run('DELETE FROM shop WHERE guild = ? AND id = ?', i.guild.id, i.options.getInteger('id')); return ok(i, 'Item removed.'); }
    if (sub === 'give') { add(i.guild.id, i.options.getUser('user').id, i.options.getInteger('amount')); return ok(i, `${i.options.getInteger('amount') >= 0 ? 'Gave' : 'Took'} ${num(Math.abs(i.options.getInteger('amount')))} ${c}.`); }
    if (sub === 'list') { const items = db.all('SELECT * FROM shop WHERE guild = ? ORDER BY price', i.guild.id); return say(i, embed(items.map(x => `\`#${x.id}\` **${x.name}** · ${num(x.price)} ${c}${x.role ? ` · gives <@&${x.role}>` : ''}${x.description ? `\n> ${x.description}` : ''}`).join('\n') || 'The shop is empty. Staff can add items with `/shop add`.', { title: '🛍️ shop' })); }
    const a = acct(i.guild.id, i.user.id), inv = J(a.inv, {});
    if (sub === 'inventory') return say(i, embed(Object.entries(inv).map(([k, v]) => `**${k}** ×${v}`).join('\n') || 'Nothing yet.', { title: '🎒 inventory' }), { ephemeral: true });
    const item = db.get('SELECT * FROM shop WHERE guild = ? AND id = ?', i.guild.id, i.options.getInteger('id')); if (!item) return fail(i, 'No such item.');
    if (a.wallet < item.price) return fail(i, `You need ${num(item.price)} ${c} in your wallet.`);
    if (item.role) { if (i.member.roles.cache.has(item.role)) return fail(i, 'You already have that role.'); await i.member.roles.add(item.role, 'shop').catch(() => { throw new Error('I can\'t give that role.'); }); }
    inv[item.name] = (inv[item.name] || 0) + 1;
    db.run('UPDATE econ SET wallet = wallet - ?, inv = ? WHERE guild = ? AND user = ?', item.price, JSON.stringify(inv), i.guild.id, i.user.id);
    ok(i, `You bought **${item.name}** for ${num(item.price)} ${c}.`);
  });
}
