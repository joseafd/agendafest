import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import webpush from 'web-push';
import { openQueue } from './queue.mjs';

const { PUSH_DB, PUSH_PROGRAMME, VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE } = process.env;
if (!isAbsolute(PUSH_DB || '') || !isAbsolute(PUSH_PROGRAMME || '')) throw Error('Use absolute private paths');
webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
process.umask(0o077);
const queue = openQueue(PUSH_DB);
let revision;
function refresh() {
  const {mtimeMs} = statSync(PUSH_PROGRAMME);
  if (mtimeMs !== revision) {
    queue.programme(JSON.parse(readFileSync(PUSH_PROGRAMME,'utf8')));
    revision = mtimeMs;
  }
}
refresh();
// Only behind an HTTPS reverse proxy with per-client quotas and body limits.
const origin = 'https://agendafest.app';
createServer({requestTimeout:10000}, async (req,res) => {
  const end = status => { res.writeHead(status); res.end(); };
  if (req.url !== '/v1/agenda' || req.headers.origin !== origin) return end(403);
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Cache-Control','no-store');
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods','POST');
    res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');
    return end(204);
  }
  if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') return end(400);
  const match = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization || '');
  if (!match) return end(401);
  try {
    let bytes = 0;
    const chunks = [];
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > 131072) return end(413);
      chunks.push(chunk);
    }
    queue.update(match[1],JSON.parse(Buffer.concat(chunks).toString('utf8')));
    end(204);
  } catch (e) { end(e.message === 'unknown' ? 409 : 400); }
}).listen(8790,'127.0.0.1');

async function tick() {
  let wait = 10000;
  try {
    refresh();
    const count = await queue.dispatch((...args) => webpush.sendNotification(...args));
    if (count === 100) wait = 0;
  } catch { console.error('Push paused. Check programme and queue.'); }
  setTimeout(tick,wait);
}
void tick();
