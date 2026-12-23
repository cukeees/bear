// node dashboard/build.mjs → dashboard/worker.js (one file that Cloudflare takes as it is)
import fs from 'node:fs'; import crypto from 'node:crypto';
const read = f => fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8'), css = read('style.css'), js = read('app.js');
const v = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);
const page = read('index.html').replace('/style.css', '/style.css?v=' + v(css)).replace('/app.js', '/app.js?v=' + v(js));
new Function(js); // a typing mistake stops the build
fs.writeFileSync(new URL('./worker.js', import.meta.url), `${read('server.js')}\nconst PAGE = ${JSON.stringify(page)};\nconst ASSETS = { '/style.css': ['text/css; charset=utf-8', ${JSON.stringify(css)}], '/app.js': ['text/javascript; charset=utf-8', ${JSON.stringify(js)}] };\n`);
console.log('worker.js', Math.round(fs.statSync(new URL('./worker.js', import.meta.url)).size / 1024), 'KB');
