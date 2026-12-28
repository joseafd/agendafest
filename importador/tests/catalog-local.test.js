const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {importLocal}=require('../catalog-local');
const {createStore}=require('../progressive');
const {readSnapshot}=require('../artist-directory-storage');

test('Alta por URL · elección inválida, guardado en lote, bloqueos y doble confirmación',async t=>{
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'af-batch-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const file=path.join(root,'artists.json');
  const source='https://festival.example/', url=source+'schedule';
  const roster=['Alpha','Beta'].map(name=>({name,url,programme:{date:'2027-04-29',stage:'Main',startTime:'23:40',endTime:'00:55'}}));
  const id='af-'+'a'.repeat(20);
  const old={name:'Alpha',id,fields:{genre:'Metal'},locked:['genre'],sources:[{name:'Alpha',url}],scheduled:[]};
  const text=JSON.stringify({version:1,artists:[old]});
  fs.writeFileSync(file,text);
  const review={edition:{name:'Festival',source,startDate:'2027-04-29',endDate:'2027-05-01',timezone:'Europe/Oslo',locality:'Kopervik',lineupWatch:{artists:roster}},
    identities:{results:[{...roster[0],artistId:id,status:'linked',incomingProfile:{genre:'Rock',country:'Noruega'}},{...roster[1],status:'new'}]}};
  const choices=roster.map(({name,url})=>({name,url}));
  choices[1].photo={imageUrl:'http://example.org/image'};
  await assert.rejects(importLocal(review,choices,file,root),/Beta/);
  assert.equal(fs.readFileSync(file,'utf8'),text);
  assert.deepEqual(createStore(root).list(),[]);
  choices[1].photo.imageUrl='https://example.org/image';
  const result=await importLocal(review,choices,file,root);
  assert.equal(result.created,1);
  assert.equal(result.linked,1);
  const artists=readSnapshot(file).data.artists;
  assert.equal(artists[0].fields.genre,'Metal');
  assert.equal(artists[0].fields.country,'Noruega');
  const saved=createStore(root).current({id:result.id,revision:1});
  assert.equal(saved.lineup[1].announcedAt,url);
  assert.equal(saved.lineup[1].endTime,'00:55');
  assert.equal(saved.lineup[1].artistId,artists[1].id);
  await assert.rejects(importLocal(review,choices,file,root),/Ya existe/);
});
