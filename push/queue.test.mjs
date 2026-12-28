import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openQueue } from './queue.mjs';

const subscription = {endpoint:'https://web.push.apple.com/test',keys:{auth:'a'.repeat(22),p256dh:'b'.repeat(87)}};
const token = 'c'.repeat(43);
const data = {subscription,lang:'es',acts:['festival/1']};
const now = 1800000000000;
const row = {act:'festival/1',start:now+900000,band:'Metal',detail:'12:00 · Main'};
function setup(t) {
  const q = openQueue(':memory:');
  t.after(()=>q.close());
  q.programme([row]);
  q.update(token,data,now);
  return q;
}

test('quince minutos, sin duplicados al sincronizar y con reprogramación', async t=>{
  const q=setup(t), calls=[];
  const send=async (...args)=>calls.push(args);
  assert.equal(await q.dispatch(send,()=>now-1),0);
  assert.equal(await q.dispatch(send,()=>now),1);
  assert.equal(calls[0][2].TTL,900);
  assert.equal(JSON.parse(calls[0][1]).band,row.band);
  q.update(token,data,now);
  assert.equal(await q.dispatch(send,()=>now),0);
  q.programme([{...row,start:row.start+600000}]);
  assert.equal(await q.dispatch(send,()=>now),0);
  assert.equal(await q.dispatch(send,()=>now+600000),1);
  assert.equal(calls[0][2].topic,calls[1][2].topic);
});

test('la baja, la retirada de la selección y la revocación evitan el envío', async t=>{
  const q=setup(t);
  q.programme([{...row,act:'another'}]);
  assert.equal(await q.dispatch(assert.fail,()=>now),0);
  q.programme([row]);
  q.update(token,{...data,acts:[]},now);
  assert.equal(await q.dispatch(assert.fail,()=>now),0);
  q.update(token,data,now);
  q.update(token,{subscription,remove:true},now);
  assert.equal(await q.dispatch(assert.fail,()=>now),0);
});

test('solo destinos permitidos, propietario e identificadores del programa', async t=>{
  const q=setup(t);
  assert.throws(()=>q.update('x'.repeat(43),data,now),/owner/);
  assert.throws(()=>q.update(token,{...data,acts:['unknown']},now),/unknown/);
  assert.throws(()=>q.update(token,{...data,subscription:{...subscription,endpoint:'https://example.org/test'}},now),/subscription/);
  assert.equal(await q.dispatch(assert.fail,()=>now),0);
  q.update(token,data,now);
  assert.throws(()=>q.programme([row,row]));
  assert.equal(await q.dispatch(async()=>{},()=>now),1);
});

test('reintento temporal, retirada de destino caducado y descarte al empezar', async t=>{
  const q=setup(t);
  assert.equal(await q.dispatch(async()=>{throw Error('offline');},()=>now),1);
  assert.equal(await q.dispatch(assert.fail,()=>now+1000),0);
  assert.equal(await q.dispatch(async()=>{throw {statusCode:410};},()=>now+60000),1);
  assert.equal(await q.dispatch(assert.fail,()=>now+120000),0);
  q.update(token,data,now);
  assert.equal(await q.dispatch(assert.fail,()=>row.start),0);
});

test('purga dispositivos inactivos a los 90 días', async t=>{
  const q=setup(t);
  const later=now+90*86400000;
  q.programme([{...row,start:later+900000}]);
  assert.equal(await q.dispatch(assert.fail,()=>later),0);
});
