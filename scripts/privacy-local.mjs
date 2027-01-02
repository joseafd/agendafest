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
await rpc('social',a,{accion:'compartir',ed,persona});
assert.deepEqual((await plan()).ids,['one']);
await rpc('social',a,{accion:'retirar',ed,persona});
assert.equal(await plan(),null);
console.log('AF_SHARE_OK');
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
