// Start file for bot hosts (PebbleHost and similar panels run "node index.js"). On your PC, start-bear.bat runs src/index.js.
const [a, b] = process.versions.node.split('.').map(Number);
if (a < 22 || (a === 22 && b < 13)) { console.error(`bear needs Node.js 22.13 or newer, this server runs ${process.versions.node}. Choose a newer version in the panel (Languages) and start again.`); process.exit(1); }
// only the "SQLite is an experimental feature" note is left out
const warn = process.emitWarning; process.emitWarning = (w, ...r) => (/SQLite/i.test(String(w && w.message || w)) ? undefined : warn.call(process, w, ...r));
process.chdir((await import('node:url')).fileURLToPath(new URL('.', import.meta.url))); // .env and data are next to this file
await import('./src/index.js');
