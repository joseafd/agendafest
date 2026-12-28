import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';

const hosts = new Set(['web.push.apple.com','fcm.googleapis.com','updates.push.services.mozilla.com']);
const digest = value => createHash('sha256').update(value).digest('base64url');
const endpoints = sub => {
  const url = new URL(sub.endpoint);
  const {p256dh,auth} = sub.keys;
  if (url.protocol !== 'https:' || !hosts.has(url.hostname) || url.port || url.username || url.password ||
      url.hash || url.pathname.length < 2 || url.href.length > 2048 || url.href !== sub.endpoint ||
      !/^[\w-]{87}$/.test(p256dh) || !/^[\w-]{22}$/.test(auth)) throw Error('subscription');
  return {endpoint:url.href,keys:{p256dh,auth}};
};

// One process owns the queue. The client can select IDs but cannot submit
// notification text, links, delivery times or arbitrary network destinations.
export function openQueue(path) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL, sub TEXT NOT NULL, lang TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS programme (
      act TEXT PRIMARY KEY, start INTEGER NOT NULL, band TEXT NOT NULL, detail TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS choices (
      device TEXT REFERENCES devices ON DELETE CASCADE, act TEXT NOT NULL,
      sent INTEGER, retry INTEGER DEFAULT 0, PRIMARY KEY(device,act));
    CREATE INDEX IF NOT EXISTS starts ON programme(start);
    CREATE INDEX IF NOT EXISTS by_act ON choices(act);
    CREATE INDEX IF NOT EXISTS expiry ON devices(expires);`);
  const transaction = fn => {
    db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); db.exec('COMMIT'); return result; }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  };
  function programme(rows) {
    if (!Array.isArray(rows) || !rows.length) throw Error('programme');
    transaction(() => {
      db.exec('DELETE FROM programme');
      const insert = db.prepare('INSERT INTO programme VALUES (?,?,?,?)');
      for (const {act,start,band,detail} of rows) {
        if (!Number.isSafeInteger(start) || ![act,band,detail].every(s => typeof s === 'string' && s.length && s.length <= 512))
          throw Error('programme');
        insert.run(act,start,band,detail);
      }
    });
  }
  function update(token, data, now = Date.now()) {
    if (!/^[\w-]{43}$/.test(token)) throw Error('owner');
    const owner = digest(token);
    const sub = endpoints(data.subscription);
    const id = digest(sub.endpoint);
    const previous = db.prepare('SELECT owner FROM devices WHERE id=?').get(id);
    if (previous && previous.owner !== owner) throw Error('owner');
    if (data.remove === true) {
      db.prepare('DELETE FROM devices WHERE id=? AND owner=?').run(id,owner);
      return;
    }
    const {acts,lang} = data;
    if (!Array.isArray(acts) || acts.length > 500 || !['es','en','fr'].includes(lang)) throw Error('input');
    const known = db.prepare('SELECT 1 FROM programme WHERE act=?');
    if (acts.some(a => typeof a !== 'string' || !known.get(a))) {
      // A stale manifest must never keep sending a selection the user removed.
      if (previous) db.prepare('DELETE FROM choices WHERE device=?').run(id);
      throw Error('unknown');
    }
    transaction(() => {
      db.prepare(`INSERT INTO devices VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
        sub=excluded.sub,lang=excluded.lang,expires=excluded.expires`)
        .run(id,owner,JSON.stringify(sub),lang,now+90*86400000);
      db.prepare('DELETE FROM choices WHERE device=? AND act NOT IN (SELECT value FROM json_each(?))')
        .run(id,JSON.stringify(acts));
      const add = db.prepare('INSERT OR IGNORE INTO choices(device,act) VALUES(?,?)');
      for (const act of acts) add.run(id,act);
    });
  }
  const due = db.prepare(`SELECT p.*,c.device,d.lang,d.sub FROM programme p
    JOIN choices c ON p.act=c.act JOIN devices d ON d.id=c.device
    WHERE p.start>? AND p.start<=? AND c.sent IS NOT p.start AND c.retry<=?
    ORDER BY p.start LIMIT 100`);
  async function dispatch(send, clock = Date.now) {
    const now = clock();
    db.prepare('DELETE FROM devices WHERE expires<=?').run(now);
    const batch = due.all(now,now+900000,now);
    const active = db.prepare('SELECT 1 FROM choices WHERE device=? AND act=? AND sent IS NOT ?');
    const delivered = db.prepare('UPDATE choices SET sent=?,retry=0 WHERE device=? AND act=?');
    const retry = db.prepare('UPDATE choices SET retry=? WHERE device=? AND act=?');
    const remove = db.prepare('DELETE FROM devices WHERE id=?');
    const total = batch.length;
    async function worker() {
      while (batch.length) {
        const {device,act,start,band,detail,sub,lang} = batch.shift();
        const ttl = Math.floor((start-clock())/1000);
        if (ttl <= 0 || !active.get(device,act,start)) continue;
        const tag = digest(act).slice(0,32);
        try {
          await send(JSON.parse(sub),JSON.stringify({band,detail,lang,tag}),{TTL:ttl,urgency:'high',topic:tag,timeout:8000});
          delivered.run(start,device,act);
        } catch (e) {
          if ([404,410].includes(e.statusCode)) remove.run(device);
          else retry.run(clock()+60000,device,act);
        }
      }
    }
    await Promise.all(Array.from({length:8},worker));
    return total;
  }
  return {programme,update,dispatch,close:()=>db.close()};
}
