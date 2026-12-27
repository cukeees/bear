// node dashboard/build.mjs → dashboard/worker.js (one file that Cloudflare takes as it is)
import fs from 'node:fs'; import crypto from 'node:crypto';
const read = f => fs.readFileSync(new URL('./src/' + f, import.meta.url), 'utf8'), img = Object.fromEntries(['scene.gif', 'nav.png', 'bear.png'].map(f => [f, fs.readFileSync(new URL('./src/img/' + f, import.meta.url))]));
const v = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10), withV = s => s.replace(/\/(scene\.gif|nav\.png|bear\.png)/g, (x, f) => `${x}?v=${v(img[f])}`), css = withV(read('style.css')), js = withV(read('app.js'));
const page = withV(read('index.html')).replace('/style.css', '/style.css?v=' + v(css)).replace('/app.js', '/app.js?v=' + v(js));
new Function(js); // a typing mistake stops the build
fs.writeFileSync(new URL('./worker.js', import.meta.url), `${read('server.js')}\nconst PAGE = ${JSON.stringify(page)};\nconst ASSETS = { '/style.css': ['text/css; charset=utf-8', ${JSON.stringify(css)}], '/app.js': ['text/javascript; charset=utf-8', ${JSON.stringify(js)}] };\nconst IMAGES = { ${Object.entries(img).map(([k, b]) => `'/${k}': '${b.toString('base64')}'`).join(', ')} };\n`);
console.log('worker.js', Math.round(fs.statSync(new URL('./worker.js', import.meta.url)).size / 1024), 'KB');
