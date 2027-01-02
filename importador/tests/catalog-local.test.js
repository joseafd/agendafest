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
  roster[1].profile = { country: 'FRANCE', genre: 'BLACK-METAL/Black metal; Thrash metal, Folk' };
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
  assert.equal(artists[1].fields.country, 'Francia');
  assert.equal(artists[1].fields.genre, 'Black metal, Thrash metal');
  assert.equal(artists[0].fields.genre,'Metal');
  assert.equal(artists[0].fields.country,'Noruega');
  const saved=createStore(root).current({id:result.id,revision:1});
  const draft = JSON.parse(fs.readFileSync(path.join(root, result.id + '.json'), 'utf8'));
  assert.deepEqual(draft.lineup[1].genre, ['Black metal', 'Thrash metal']);
  assert.equal(saved.lineup[1].country, 'Francia');
  assert.equal(saved.lineup[1].genre, 'Black metal, Thrash metal');
  assert.equal(saved.lineup[1].announcedAt,url);
  assert.equal(saved.lineup[1].endTime,'00:55');
  assert.equal(saved.lineup[1].artistId,artists[1].id);
  await assert.rejects(importLocal(review,choices,file,root),/Ya existe/);
  review.localDraft=createStore(root).list()[0];
  roster.pop();
  choices.pop();
  const same=await importLocal(review,choices,file,root);
  assert.equal(same.revision,1);
  assert.equal(same.retained,1);
  roster[0].programme.stage='Tent';
  await assert.rejects(importLocal(review,choices,file,root),/Confirma el cambio/);
  roster[0].programme.stage='Main';
  roster.push({name:'Gamma',url,profile:{country:'Origen sin confirmar',genre:'PUNK'}});
  review.identities.results.push({name:'Gamma',url,status:'new'});
  choices.push({name:'Gamma',url});
  const more=await importLocal(review,choices,file,root);
  assert.equal(more.count,3);
  const gamma = readSnapshot(file).data.artists.find(a => a.name === 'Gamma');
  assert.equal(gamma.fields.country, undefined);
  assert.equal(gamma.fields.genre, 'Punk');
  assert.ok(more.incomplete.includes('Gamma'));
  assert.equal(more.id,result.id);
  assert.equal(more.revision,2);
  await assert.rejects(importLocal(review,choices,file,root),/otra revisión/);
  review.localDraft=createStore(root).list()[0];
  roster[1].programme={date:'2027-05-01',stage:'Main',startTime:'21:00',endTime:'22:00'};
  const complete=await importLocal(review,choices,file,root);
  assert.equal(complete.updated,1);
  const last=createStore(root).current(complete);
  assert.equal(last.lineup[2].startTime,'21:00');
  assert.equal(last.lineup[1].appearanceKey,saved.lineup[1].appearanceKey);
});

test('Del alta por URL a la revisión manual tras un 503, con corrección y baja explícita', async t => {
  const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'af-reopen-'));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  const file = path.join(root, 'artistProfiles.json');
  const url = 'https://festival.example/';
  const id = 'af-' + 'b'.repeat(20);
  const artist = {id, name:'Alpha', fields:{genre:'Metal'}, locked:['genre'], sources:[{name:'Alpha',url}], scheduled:[]};
  fs.writeFileSync(file, JSON.stringify({version:1,artists:[artist]}));
  const roster = ['Alpha','Beta'].map((name,i) => ({name,url,
    programme:{date:'2027-04-29',stage:'Main',startTime:i?'22:00':'20:00',endTime:i?'23:00':'21:00'}}));
  const review = {edition:{name:'Festival',source:url,startDate:'2027-04-29',endDate:'2027-05-01',
    timezone:'Europe/Oslo',locality:'Kopervik',lineupWatch:{artists:roster}},
    identities:{results:[{...roster[0],artistId:id,status:'linked',incomingProfile:{genre:'Pop'}},{...roster[1],status:'new'}]}};
  const choices = roster.map(({name,url}) => ({name,url}));
  const first = await importLocal(review, choices, file, root);
  const store = createStore(root);
  const before = store.current(first);
  const directory = readSnapshot(file);
  review.localDraft = store.list()[0];
  review.identities = await require('../artist-directory').reviewIntakeIdentities(review.edition, directory.data.artists);
  const repeated = await importLocal(review, choices, file, root);
  assert.equal(repeated.revision, first.revision);
  assert.equal(repeated.count, 2);
  assert.equal(directory.data.artists.find(a => a.id === id).fields.genre, 'Metal');
  roster[0].programme.startTime = '20:15';
  await assert.rejects(importLocal(review, choices, file, root), /Confirma el cambio/);

  // Este archivo de pruebas tiene su propio proceso. Nunca usar los borradores del operador.
  Object.assign(process.env, {NODE_ENV:'test', AF_TEST_ADVANCES:root, AI_PROVIDER:'mock', PUBLISH_ENABLED:'false', PORT:'0'});
  const {server,getPairingCode} = require('../server');
  t.after(() => server.close());
  if (!server.listening) await require('node:events').once(server,'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/';
  let cookie = '';
  async function request(route, data, status=200) {
    const response = await fetch(base + route, {method:data?'POST':'GET',
      headers:{'Content-Type':'application/json',cookie}, body:JSON.stringify(data)});
    assert.equal(response.status,status,route);
    if (!cookie) cookie = response.headers.get('set-cookie').split(';')[0];
    return response.json();
  }
  await request('login-pairing',{code:getPairingCode()});
  await request('catalog/follow',{url},503);
  assert.deepEqual(store.current(first), before);
  async function reopen() {
    const drafts = await request('import/advances');
    assert.equal(drafts.length,1);
    const {importId} = await request('import/init',{url});
    await request('import/process',{importId,manual:true,draft:drafts[0]});
    return request('import/status/' + importId);
  }
  const opened = await reopen();
  assert.equal(opened.result.lineup.length,2);
  const alpha = opened.result.lineup.find(row => row.artistId === id);
  const change = {importId:opened.id,edition:opened.result.edition,lineup:[{...alpha,startTime:'20:15'}]};
  await request('import/advance',{...change,lineup:[{...alpha,startTime:'29:00'}]},400);
  assert.deepEqual(store.current(first), before);
  const saved = await request('import/advance',change);
  assert.equal(saved.draft.revision,first.revision+1);
  await request('import/cancel',{importId:opened.id});
  const final = await reopen();
  assert.equal(final.result.lineup.length,1);
  assert.equal(final.result.lineup[0].appearanceKey,alpha.appearanceKey);
  assert.equal(final.result.lineup[0].startTime,'20:15');
  assert.equal(final.result.lineup[0].announcedAt,alpha.announcedAt);
  assert.equal(readSnapshot(file).revision,directory.revision);
  review.localDraft = store.list()[0];
  await assert.rejects(importLocal(review, choices, file, root), /Beta.*baja ya se guardó/);
  assert.equal(store.current(saved.draft).lineup.length, 1);
  assert.equal(readSnapshot(file).revision,directory.revision);
  const beta = opened.result.lineup.find(row => row.artistName === 'Beta');
  const restored = await request('import/advance', {importId:final.id,edition:final.result.edition,
    lineup:[...final.result.lineup,beta]});
  review.localDraft = store.list()[0];
  const again = await importLocal(review, choices, file, root);
  assert.equal(again.count,2);
  assert.equal(again.revision,restored.draft.revision);
  assert.throws(() => store.current(first), /otra revisión/);
});

test('Roadburn 2027 · dos actuaciones verificadas de Eyehategod sobreviven a la recarga y a una baja parcial de ensayo',async t=>{
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'af-roadburn-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const file=path.join(root,'artists.json'),source='https://roadburn.com/line-up/';
  const name='Eyehategod',id='af-'+'b'.repeat(20);
  const links=['take-as-needed-for-pain','dopesick'].map(album=>({name,url:'https://roadburn.com/band/eyehategod-performing-'+album}));
  const roster=links.map((link,i)=>({...link,programme:{date:'2027-04-'+(15+i)}}));
  const artist={id,name,sources:links,fields:{genre:'Metal'},locked:['genre'],scheduled:[]};
  fs.writeFileSync(file,JSON.stringify({version:1,artists:[artist]}));
  const review={edition:{name:'Roadburn',source,startDate:'2027-04-15',endDate:'2027-04-18',timezone:'Europe/Amsterdam',
    locality:'Tilburg',lineupWatch:{artists:roster}},identities:{results:links.map(link=>({...link,artistId:id,status:'linked'}))}};
  const store=createStore(root);
  review.localDraft=await importLocal(review,links,file,root);
  const first=store.current(review.localDraft);
  assert.equal(new Set(first.lineup.map(r=>r.appearanceKey)).size,2);
  assert.deepEqual(first.lineup.map(r=>r.day),['2027-04-15','2027-04-16']);
  assert.ok(first.lineup.every(r=>!r.startTime && !r.endTime && r.artistId===id));
  const again=await importLocal(review,links,file,root);
  assert.equal(again.added,0);
  assert.equal(again.revision,1);
  assert.deepEqual(readSnapshot(file).data.artists,[artist]);
  const tx={url:source,draft:again,resourceUploads:[]};
  const partial=store.save(tx,first.edition,[first.lineup[1]]);
  assert.equal(partial.withdrawn[0].passSource,links[0].url);
  review.localDraft=tx.draft;
  await assert.rejects(importLocal(review,links,file,root),/baja/);
  assert.equal(store.current(tx.draft).lineup[0].appearanceKey,first.lineup[1].appearanceKey);
});
