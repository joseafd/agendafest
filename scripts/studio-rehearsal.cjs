const fs=require('fs'),os=require('os'),path=require('path'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'af-studio-'));
fs.copyFileSync('src/data/artistProfiles.json',path.join(root,'artistProfiles.json'));
Object.assign(process.env,{PORT:'0',NODE_ENV:'test',AF_TEST_ADVANCES:root,AI_PROVIDER:'mock',PUBLISH_ENABLED:'false'});
const source='https://www.karmoygeddon.no/';
const catalog=require('../importador/festival-catalog');
const preview=catalog.previewFestivalIntake;
const live=process.argv.includes('--live');
const pages=new Map();
const {secureDownload}=require('../importador/scraper');
// Keep the second consultation identical while exercising the same parser twice.
catalog.previewFestivalIntake=(url,options)=>preview(url,{...options,download:async (u,...limits)=>{
  assert.equal(new URL(u).origin,new URL(source).origin);
  if(!pages.has(u)){
    if(live) pages.set(u,await secureDownload(u,...limits));
    else {
      const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'karmoy-test.json'),'utf8'));
      const header='<title>Karmøygeddon Metal Festival</title><p>KOPERVIK 29TH OF APRIL TO 1ST OF MAY 2027</p>';
      const content={'/':'<a href="/schedule">SCHEDULE</a><a href="/travelinfo">TRAVEL INFO</a>',
        '/travelinfo':'<p>Karmøygeddon Metal Festival takes place in Kopervik, Norway</p>', '/schedule':fixture.map(line=>'<p>'+line+'</p>').join('')};
      if(!content[new URL(u).pathname])throw Error('Missing fixture');
      pages.set(u,{statusCode:200,contentType:'text/html',body:Buffer.from(header+content[new URL(u).pathname])});
    }
  }
  return pages.get(u);
}});
const log=console.log;
console.log=(...values)=>{if(!/emparejamiento|pairing|código/i.test(values.join(' ')))log(...values)};
const {server,getPairingCode}=require('../importador/server');
(async()=>{if(!server.listening)await require('node:events').once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const r=await fetch(base+'/api/login-pairing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:getPairingCode()})});assert.equal(r.status,200);
const cookie=r.headers.get('set-cookie').split(';')[0];
const request=(url,opt={})=>{if(!url.startsWith('/api/'))throw Error('unsupported');return fetch(base+url,{...opt,headers:{...opt.headers,cookie}})};
const store=require('../importador/progressive').createStore(root);
const json=async(route,data,status=200)=>{
  const response=await request('/api/'+route,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});
  assert.equal(response.status,status,route);
  return response.json();
};
for(let i=0;i<2;i++){
const dom=new JSDOM(fs.readFileSync('importador/public/index.html','utf8'),{url:base,runScripts:'outside-only'});const w=dom.window,doc=w.document,el=id=>doc.getElementById(id);
try {
let checked=false,done=false;
w.fetch=async (url,opt)=>{const response=await request(url,opt);if(url.endsWith('/preview')){const a=await response.clone().json();console.log('preview',response.status,a.identities?.counts,a.spotifyPhotoReview?.total,a.error);checked=true}
if(url.endsWith('/confirm')){let a=await response.clone().json();console.log('confirm',response.status,a.count,a.created,a.added,a.updated,a.error);done=true}return response};
w.eval(fs.readFileSync('importador/public/app.js','utf8'));el('catalogUrl').value='https://www.karmoygeddon.no/';el('catalogForm').requestSubmit();
for(let j=0;!checked&&j<400;j++)await new Promise(r=>setTimeout(r,100));
await new Promise(r=>setTimeout(r,120));
console.log(el('catalogStatus').textContent,el('finishTitle').textContent,el('finishSummary').textContent.slice(0,100));
if(!checked || el('confirmLocal').hidden || el('confirmLocal').disabled){console.log([...doc.querySelectorAll('[data-photo-pending=yes]')].map(e=>[e.dataset.name,e.dataset.photoIssue]).slice(0,7));throw Error('unresolved')}
el('confirmLocal').click();
for(let j=0;!done&&j<400;j++)await new Promise(r=>setTimeout(r,100));
await new Promise(r=>setTimeout(r,100));console.log(el('finishTitle').textContent,el('finishSummary').textContent.slice(0,140),el('finishSummary').textContent.slice(-40),el('openLocal').hidden,el('anotherLocal').hidden);
assert.equal(el('openLocal').hidden,false);
assert.equal(el('anotherLocal').hidden,false);
assert.match(el('finishTitle').textContent,/Importación completada/);
} finally {w.close()}}
const drafts=store.list();
assert.equal(drafts.length,1);
assert.equal(drafts[0].revision,1);
const before=store.current(drafts[0]);
await json('catalog/follow',{url:source},503);
assert.deepEqual(store.current(drafts[0]),before);
async function reopen(){
  const list=await json('import/advances');
  assert.equal(list.length,1);
  const {importId}=await json('import/init',{url:source});
  await json('import/process',{importId,manual:true,draft:list[0]});
  return json('import/status/'+importId);
}
const tx=await reopen(), rows=tx.result.lineup;
assert.equal(rows.length,41);
assert.equal(new Set(rows.map(r=>r.appearanceKey)).size,41);
const act=rows.find(r=>r.artistName.toUpperCase()==='SYLOSIS');
assert.equal(act.startTime,'22:05');
const update=startTime=>({importId:tx.id,edition:tx.result.edition,lineup:rows.map(r=>r===act?{...r,startTime}:r)});
await json('import/advance',update('99:99'),400);
assert.deepEqual(store.current(drafts[0]),before);
const saved=await json('import/advance',update('22:06'));
assert.equal(saved.draft.revision,2);
await json('import/cancel',{importId:tx.id});
const final=await reopen();
assert.equal(final.result.lineup.length,41);
assert.equal(final.result.lineup.find(r=>r.appearanceKey===act.appearanceKey).startTime,'22:06');
assert.equal(new Set(final.result.lineup.map(r=>r.appearanceKey)).size,41);
console.log('AF_STUDIO_OK',pages.size,'páginas, 41 pases, dos consultas, 503, rectificación ficticia y reapertura');
})().catch(e=>{console.error(e.stack);process.exitCode=1}).finally(()=>server.close(()=>fs.rmSync(root,{recursive:true,force:true})));
