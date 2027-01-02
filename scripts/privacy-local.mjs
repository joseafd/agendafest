import assert from 'node:assert/strict';
const {ANON_KEY:anon,SERVICE_ROLE_KEY:admin}=process.env;
assert.ok(anon && admin && process.env.GITHUB_ACTIONS==='true');
async function post(path,token,body,deny=false){
  const res=await fetch('http://127.0.0.1:54321/'+path,{method:'POST',redirect:'error',
    headers:{apikey:token===admin?admin:anon,Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(body)});
  const data=await res.json();
  if(deny){assert.ok([401,403].includes(res.status),path+' expected denial '+res.status);return;}
  if(!res.ok) throw Error(path+' '+res.status+' '+data.code+' '+data.error_code);
  return data;
}
const rpc=(name,...args)=>post('rest/v1/rpc/af_'+name,...args);
async function login(email){
  const link=await post('auth/v1/admin/generate_link',admin,{type:'magiclink',email});
  assert.ok(link.email_otp);
  const session=await post('auth/v1/verify',anon,{type:'email',email,token:link.email_otp});
  assert.ok(session.access_token);
  return session.access_token;
}
const a=await login('ana@example.test'),b=await login('eva@example.test');
const ed='karm-ygeddon-metal-festival-2027';
for(const [token,id] of [[a,'one'],[b,'two']]){
  const user=await rpc('cuenta',token,{});
  await rpc('cuenta',token,{base:user.version,cambios:{['af_'+ed+'_favorites']:JSON.stringify([id])}});
}
const keep=await rpc('cuenta',b,{});
const invite=await rpc('amigos',a,{accion:'crear'});
await rpc('amigos',b,{accion:'aceptar',dato:invite.token});
const persona=(await rpc('amigos',a,{})).friends[0].id;
const plan=async()=> (await rpc('social',b,{accion:'ver',ed})).friends[0].plan;
assert.equal(await plan(),null);
const view=()=>rpc('social',b,{accion:'ver',ed});
await rpc('social',a,{accion:'estado',ed,valor:'voy'});
assert.equal((await view()).friends[0].attendance,null);
await rpc('social',a,{accion:'asistencia',ed,valor:'si'});
assert.equal((await view()).friends[0].attendance,'voy');
await rpc('social',a,{accion:'asistencia',ed,valor:'no'});
assert.equal((await view()).friends[0].attendance,null);
console.log('AF_ATTENDANCE_OK');
await rpc('social',a,{accion:'compartir',ed,persona});
assert.deepEqual((await plan()).ids,['one']);
await rpc('social',a,{accion:'retirar',ed,persona});
assert.equal(await plan(),null);
console.log('AF_SHARE_OK');
await rpc('social',a,{accion:'compartir',ed,persona});
// A block must end access even when the previous agenda grant was still active.
assert.equal((await rpc('social',b,{accion:'ver',ed:'resurrection-fest-2026'})).friends[0].plan,null);
const id=crypto.randomUUID();
const meetings=()=>rpc('quedadas',b,{accion:'ver'});
await rpc('quedadas',a,{accion:'crear',datos:{id,edition:ed,guests:[persona],
  place:'Puerta',time:'2027-04-29T22:05:00Z',minutes:30}});
assert.equal((await meetings())[0].id,id);
await rpc('quedadas',b,{accion:'responder',datos:{id,answer:'voy'}});
assert.equal((await rpc('quedadas',a,{accion:'ver'}))[0].responses[0].answer,'voy');
const blocked=await rpc('social',a,{accion:'bloquear',ed,persona});
assert.equal(blocked.blocked[0].id,persona);
assert.deepEqual(blocked.friends,[]);
assert.deepEqual((await view()).friends,[]);
assert.deepEqual(await meetings(),[]);
await rpc('social',a,{accion:'desbloquear',ed,persona});
assert.deepEqual((await view()).friends,[]);
const again=await rpc('amigos',a,{accion:'crear'});
await rpc('amigos',b,{accion:'aceptar',dato:again.token});
assert.equal(await plan(),null);
assert.deepEqual(await meetings(),[]);
console.log('AF_BLOCK_MEETING_OK');
await rpc('social',a,{accion:'compartir',ed,persona});
const ownerProfile=(await rpc('amigos',b,{})).friends[0].id;
await rpc('social',a,{accion:'denunciar',ed,persona,valor:'spam'});
await rpc('social',b,{accion:'denunciar',ed,persona:ownerProfile,valor:'otro'});
await rpc('eliminar_cuenta',a,{confirmacion:'NO'},true);
const fresh=await login('ana@example.test');
assert.equal((await rpc('cuenta',fresh,{})).owner,(await rpc('cuenta',a,{})).owner);
assert.equal(await rpc('eliminar_cuenta',fresh,{confirmacion:'ELIMINAR'}),true);
for(const token of [a,fresh])await rpc('cuenta',token,{},true);
assert.deepEqual((await rpc('amigos',b,{})).friends,[]);
assert.deepEqual(await rpc('cuenta',b,{}),keep);
console.log('AF_DELETE_OK');
