// A small logger: prints to the console and keeps the last lines for the dashboard terminal.
const ring = [];
let seq = 0;
const listeners = new Set();
const C = { info: '\x1b[38;5;218m', warn: '\x1b[33m', error: '\x1b[31m', ok: '\x1b[32m', dim: '\x1b[90m', reset: '\x1b[0m' };

function write(level, parts) {
  const text = parts.map(p => p instanceof Error ? (p.stack || p.message) : typeof p === 'string' ? p : safe(p)).join(' ');
  const line = { id: ++seq, at: Date.now(), level, text: text.slice(0, 4000) };
  ring.push(line); if (ring.length > 600) ring.shift();
  const t = new Date(line.at).toLocaleTimeString('en-GB');
  (level === 'error' ? console.error : console.log)(`${C.dim}${t}${C.reset} ${C[level] || ''}${level.padEnd(5)}${C.reset} ${text}`);
  for (const f of listeners) try { f(line); } catch { }
}
function safe(v) { try { return JSON.stringify(v); } catch { return String(v); } }

export const log = {
  info: (...a) => write('info', a),
  ok: (...a) => write('ok', a),
  warn: (...a) => write('warn', a),
  error: (...a) => write('error', a),
  since: id => ring.filter(l => l.id > id),
  last: n => ring.slice(-n),
  get seq() { return seq; },
  listen: f => { listeners.add(f); return () => listeners.delete(f); },
};
