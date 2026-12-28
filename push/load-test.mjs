// No network, credentials or delivery provider. Simulate a single busy minute.
import { openQueue } from './queue.mjs';
import assert from 'node:assert/strict';
const q = openQueue(':memory:');
const now = Date.now();
const programme = Array.from({length:300},(_,i)=>({act:String(i),start:now+900000,band:'Demo',detail:'Main'}));
q.programme(programme);
for(let i=0;i<5000;i++) {
  q.update(String(i).padStart(43,'a'),{subscription:{endpoint:'https://web.push.apple.com/test-'+i,
    keys:{auth:'a'.repeat(22),p256dh:'b'.repeat(87)}},lang:'es',acts:[String(i%300)]},now);
}
let calls = 0;
const start = performance.now();
while(await q.dispatch(async () => { calls++; },()=>now)) {}
assert.equal(calls,5000);
console.log({calls,localQueueMs:Math.round(performance.now()-start)});
q.close();
