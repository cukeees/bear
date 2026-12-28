// npm run check — loads every module without logging in and checks the commands against Discord's limits.
process.env.DATA_DIR = process.env.DATA_DIR || 'data-check';
const { B } = await import('./bear.js');
const { registerTerminal } = await import('./dashboard-link.js');
B.client = { on() { }, once() { } };
const MODULES = ['logging', 'moderation', 'automod', 'welcome', 'roles', 'tickets', 'levels', 'economy', 'utility', 'fun', 'community', 'channels', 'music', 'clips', 'brew', 'reports', 'extras', 'games', 'protect', 'server', 'regulars', 'guess', 'config'];
for (const m of MODULES) (await import(`./modules/${m}.js`)).register();
registerTerminal();
for (const t of B.timers) clearInterval(t);

const cmds = B.commandJSON(), problems = [];
const slash = cmds.filter(c => !c.type || c.type === 1), menus = cmds.filter(c => c.type === 2 || c.type === 3);
if (slash.length > 100) problems.push(`${slash.length} slash commands (max 100)`);
if (menus.filter(c => c.type === 2).length > 15 || menus.filter(c => c.type === 3).length > 15) problems.push('too many right-click commands (max 15 each)');
const names = new Set();
let total = 0;
function walk(o, where, depth) {
  const n = o.name;
  if (!/^[-_\p{Ll}\p{N}]{1,32}$/u.test(n) && !(where === '' && o.type > 1)) problems.push(`${where}${n}: bad name`);
  if (o.description !== undefined && (o.description.length < 1 || o.description.length > 100)) problems.push(`${where}${n}: description is ${o.description.length} chars`);
  if ((o.options || []).length > 25) problems.push(`${where}${n}: ${o.options.length} options (max 25)`);
  let req = true;
  for (const x of o.options || []) {
    if (x.type > 2) { if (x.required && !req) problems.push(`${where}${n}.${x.name}: required option after optional one`); if (!x.required) req = false; }
    if (x.choices && x.choices.length > 25) problems.push(`${where}${n}.${x.name}: too many choices`);
    walk(x, `${where}${n}.`, depth + 1);
    if (x.type === 1 || x.type === 2) total += 0;
  }
}
for (const c of cmds) {
  if (names.has(c.type + c.name)) problems.push(`duplicate command ${c.name}`); names.add(c.type + c.name);
  walk(c, '', 0);
  const len = JSON.stringify(c).length; if (len > 8000) problems.push(`${c.name}: ${len} chars (max ~8000)`);
  const subs = (c.options || []).filter(o => o.type === 1 || o.type === 2);
  total += subs.length ? subs.reduce((a, o) => a + (o.type === 2 ? o.options.length : 1), 0) : 1;
}
console.log(`${slash.length} slash commands · ${menus.length} right-click · ${total} commands counting subcommands · ${B.terminal.size} terminal commands · ${B.handlers.button.length} button handlers`);
if (problems.length) { console.error('PROBLEMS:\n' + problems.join('\n')); process.exit(1); }
console.log('all good 🧸');
const fs = await import('node:fs'); fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
process.exit(0);
