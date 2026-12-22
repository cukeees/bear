// bear ↔ Brew: the login Brew gives bear when the owner connects it (/brew connect, or `brew-connect` in the terminal).
// With it, /report and /request land in Brew's support inbox (cukees.com → Members → Support), and bear hears when the
// owner ticks one there. The login opens nothing else on cukees.com. It's kept in data/bear.db, never in .env.
import crypto from 'node:crypto';
import { db } from './db.js';
import { config } from './config.js';
import { log } from './log.js';

export const brewKey = () => db.kvGet('brew:key', null);
export const newCode = () => crypto.randomBytes(30).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 40).padEnd(40, 'b');
export const connectUrl = code => `${config.brewUrl}/app?bear=${code}`;

// a call with bear's own login; a 401 means the owner disconnected it (or signed out everywhere)
export async function brewBear(p, { method = 'GET', body } = {}) {
  const key = brewKey(); if (!key) throw new Error('not connected');
  const r = await fetch(config.brewUrl + '/api/bear/' + p, {
    method, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15e3),
    headers: { authorization: 'Bearer ' + key, 'x-brew': '1', 'user-agent': 'bear-bot', ...(body ? { 'content-type': 'application/json' } : {}) },
  });
  if (r.status === 401) { db.kvSet('brew:key', null); log.warn('[brew] Brew signed bear out. Connect it again with /brew connect.'); throw new Error('Brew signed bear out'); }
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error((j && j.error) || `Brew answered ${r.status}`);
  return j;
}

// wait (up to 10 minutes) until the owner says yes in Brew, then keep the login
export async function waitForConnect(code, ms = 10 * 60e3) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    await new Promise(r => setTimeout(r, 4000));
    try {
      const r = await fetch(`${config.brewUrl}/api/bear-link?code=${code}`, { headers: { 'x-brew': '1', 'user-agent': 'bear-bot' }, signal: AbortSignal.timeout(10e3) });
      const j = r.ok ? await r.json() : null;
      if (j?.token) {
        db.kvSet('brew:key', j.token); db.kvSet('brew:since', Date.now() - 60e3);
        const hi = await brewBear('hello').catch(() => null);
        log.ok(`[brew] connected to Brew${hi?.build ? ` (build ${hi.build})` : ''}: /report and /request now go to Brew's support inbox too`);
        return true;
      }
    } catch { }
  }
  return false;
}
