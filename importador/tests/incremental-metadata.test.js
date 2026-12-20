const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {acquireMetadata,loadCache,policy,sourceUrl}=require('../incremental-metadata');
const {reviewOpenMetadata}=require('../open-metadata-review');
const {readCopenhellProfile}=require('../copenhell-profile-review');
const day=86_400_000;
const mbid='90b8f9f7-dfda-409c-a9dc-391bd0de6d8a';
const appearance={edition:'copenhell-2027',name:'Example Band',url:'https://copenhell.dk/artist/example-band/'};
const html='<link rel="canonical" href="'+appearance.url+'"><main><article><header><h1>Example Band</h1></header><a href="https://instagram.com/exampleband">Instagram</a><a href="https://facebook.com/exampleband">Facebook</a></article></main>';
const claim=value=>({rank:'normal',mainsnak:{datavalue:{value}}});
const wd=(id='Q123')=>({id,claims:{P2003:[claim('exampleband')],P2013:[claim('exampleband')],P495:[claim({id:'Q31'})]}});
const mb={id:mbid,type:'Group',relations:[{url:{resource:'https://instagram.com/exampleband'}},{url:{resource:'https://facebook.com/exampleband'}}],genres:[],country:'BE'};
async function fixture(t) {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'af-incremental-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  let clock=Date.UTC(2026,11,20);
  const calls=[];
  const data={appearances:[appearance],directory:{artists:[{id:'one',name:appearance.name,sources:[{name:appearance.name,url:appearance.url}],fields:{},locked:[]}]},manifest:[{url:appearance.url,html,identifiers:{wikidata:'Q123',musicbrainz:mbid}}],
    reviewedOn:'2026-12-20',cacheFile:path.join(dir,'cache.json'),fetchEnabled:true,userAgent:'AgendaFest/test (https://github.com/joseafd/agendafest)',now:()=>clock,pause:async ms=>{clock+=ms;},
    transport:async url=>{calls.push({url,clock});return url.includes('musicbrainz.org')?{status:200,body:mb}:{status:200,body:{entities:{Q123:wd()}}};}};
  return {data,calls,advance:ms=>{clock+=ms;},run:overrides=>acquireMetadata({...data,...overrides})};
}
test('first run two calls, persistent reuse zero calls, serial spacing and review unchanged',async t=>{
  const f=await fixture(t),first=await f.run(),second=await f.run();
  assert.equal(first.metrics.requests,2);
  assert.equal(second.metrics.requests,0);
  assert.equal(second.metrics.cacheHits,2);
  assert.equal(f.calls[1].clock-f.calls[0].clock,2000);
  assert.deepEqual(first.manifest,second.manifest);
  const report=await reviewOpenMetadata({appearance,directory:f.data.directory,observation:await readCopenhellProfile(appearance,html),responses:second.manifest[0].openMetadata,reviewedOn:f.data.reviewedOn});
  assert.equal(report.state,'reviewed');
  assert.equal(report.proposals.find(p=>p.field==='country').status,'candidate-review');
});
test('cache-only first run no transport or file',async t=>{
  const f=await fixture(t),result=await f.run({fetchEnabled:false});
  assert.equal(result.metrics.requests,0);
  assert.equal(result.status[0].state,'incomplete');
  assert.equal(Object.hasOwn(result.manifest[0],'openMetadata'),false);
  await assert.rejects(fs.stat(f.data.cacheFile),{code:'ENOENT'});
});
test('budget resumes incrementally next launch, retains interval across runs',async t=>{
  const f=await fixture(t),first=await f.run({maxRequests:1}),second=await f.run({maxRequests:1});
  assert.equal(first.metrics.requests,1);
  assert.equal(first.status[0].state,'incomplete');
  assert.equal(second.metrics.requests,1);
  assert.equal(second.status[0].state,'ready-for-review');
  assert.ok(f.calls[1].clock-f.calls[0].clock>=2000);
});
test('expiration causes refresh; expired response withheld on failure',async t=>{
  const f=await fixture(t); await f.run(); f.advance(policy.success+2000);
  const cached=await f.run({fetchEnabled:false}); assert.equal(cached.status[0].state,'incomplete');
  const fail=await f.run({transport:async()=>({status:503})});
  assert.equal(fail.metrics.failures,2);
  assert.equal(Object.hasOwn(fail.manifest[0],'openMetadata'),false);
  const cache=await loadCache(f.data.cacheFile); assert.equal(Object.keys(cache.entries).length,2);
  assert.equal(cache.entries['wikidata:Q123'].state,'success');
});
test('403/429 cause persistent provider cooldown including Retry-After',async t=>{
  const f=await fixture(t); const failure=await f.run({transport:async url=>({status:url.includes('wikidata')?429:403,retryAfter:'172800'})});
  assert.equal(failure.metrics.failures,2);
  f.advance(day+1);
  assert.equal((await f.run()).metrics.requests,0);
  f.advance(day+1); assert.equal((await f.run()).metrics.requests,2);
});
test('HTTP 404 negative cached for seven days then rechecked',async t=>{
  const f=await fixture(t);
  await f.run({transport:async()=>({status:404})});
  const repeat=await f.run(); assert.equal(repeat.metrics.negativeHits,2); assert.equal(repeat.metrics.requests,0);
  f.advance(policy.absent+2000); assert.equal((await f.run()).metrics.requests,2);
});
test('invalid provider IDs and response identity mismatches never become candidates',async t=>{
  const f=await fixture(t);
  await assert.rejects(f.run({manifest:[{url:appearance.url,html,identifiers:{wikidata:'https://bad.example'}}]}),/Identificador/);
  const result=await f.run({transport:async()=>({status:200,body:{entities:{Q123:wd('Q456')}}})});
  assert.equal(result.metrics.failures,2); assert.equal(Object.hasOwn(result.manifest[0],'openMetadata'),false);
  assert.equal(Object.keys((await loadCache(f.data.cacheFile)).entries).length,0);
});
test('gates: no exact record, protected or filled fields, invalid HTML skip all network',async t=>{
  const f=await fixture(t);
  for(const override of [{directory:{artists:[]}},{directory:{artists:[{...f.data.directory.artists[0],locked:['country','genre','description']}]}},{manifest:[{...f.data.manifest[0],html:'<html>bad</html>'}]}]){
    assert.equal((await f.run(override)).metrics.requests,0);
  }
  assert.equal(f.calls.length,0);
});
test('genre lookup reused by QID across runs and unavailable labels defer',async t=>{
  const f=await fixture(t);
  const body=wd(); body.claims.P136=[claim({id:'Q111'})];
  const transport=async url=>url.includes('Q111')?{status:200,body:{entities:{Q111:{id:'Q111',claims:{},labels:{en:{value:'post-metal'}}}}}}:
    url.includes('Q123')?{status:200,body:{entities:{Q123:body}}}:{status:200,body:mb};
  const first=await f.run({transport,maxRequests:2}); assert.equal(first.status[0].state,'incomplete');
  const second=await f.run({transport,maxRequests:2}); assert.equal(second.metrics.requests,1);
  assert.equal(second.manifest[0].openMetadata.wikidataLabels.Q111.labels.en.value,'post-metal');
  assert.equal((await f.run({transport})).metrics.requests,0);
});
test('unrelated entity does not cause additional genre queries',async t=>{
  const f=await fixture(t),body=wd(); body.claims.P136=[claim({id:'Q111'})];body.claims.P2003=[claim('wrong')];
  const result=await f.run({transport:async url=>url.includes('wikidata')?{status:200,body:{entities:{Q123:body}}}:{status:200,body:mb}});
  assert.equal(result.metrics.requests,2);
  const report=await reviewOpenMetadata({appearance,directory:f.data.directory,observation:await readCopenhellProfile(appearance,html),responses:result.manifest[0].openMetadata,reviewedOn:f.data.reviewedOn});
  assert.equal(report.state,'awaiting-evidence');
});
test('corrupt cache and active lock never overwrite or send requests',async t=>{
  const f=await fixture(t);
  await fs.writeFile(f.data.cacheFile,'invalid');
  await assert.rejects(f.run(),/Caché ilegible/);
  assert.equal(await fs.readFile(f.data.cacheFile,'utf8'),'invalid');
  await fs.writeFile(f.data.cacheFile+'.lock','active');
  await assert.rejects(f.run(),/bloqueo/);
  assert.equal(f.calls.length,0);
});
test('endpoints fixed, no arbitrary URLs or name cache keys',()=>{
  assert.equal(sourceUrl('wikidata','Q123'),'https://www.wikidata.org/wiki/Special:EntityData/Q123.json');
  assert.match(sourceUrl('musicbrainz',mbid),/^https:\/\/musicbrainz\.org\/ws\/2\/artist\//);
  assert.throws(()=>sourceUrl('wikidata','Brutus'));
});
