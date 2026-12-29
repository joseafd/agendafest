// Read-only. Rank already linked artists, never infer an identity from a name.
const {placeholder,collectAppearances,readLiveFeeds}=require('./artist-identity-review');
const {readFile}=require('node:fs/promises');

async function priorities(artists,catalog,roadburn,today) {
  const {announcedArtistKey}=await import('../src/data/artistIdentity.mjs');
  const {incomingProfile}=require('./artist-metadata');
  const {bioFromFacts}=require('./intake-biography');
  const appearances=await collectAppearances(catalog,roadburn,today);
  const starts=new Map([['roadburn-2027','2027-04-15'],['resurrection-fest-2027','2027-06-30']]);
  const changes=require('../src/data/reviewedLineupChanges.json');
  for (const e of [...catalog.editions,catalog.wacken2027].filter(Boolean)) {
    starts.set(e.id,e.startDate);
    if (!e.lineupWatch && e.endDate>=today && e.posterLineup?.source)
      for (const a of e.posterLineup.artists)
        appearances.push({...a,edition:e.id,url:a.url || e.posterLineup.source});
  }
  const sources=new Map(),owners=new Map();
  for (const a of artists) for (const s of a.sources) {
    const k=announcedArtistKey(s.name,s.url);
    if (!owners.has(k)) owners.set(k,new Set());
    owners.get(k).add(a.id);
  }
  for (const a of appearances) {
    const date=a.programme?.date;
    if (date && date<today) continue;
    if (changes.some(c=>c.cancelled && c.editionId===a.edition && c.name===a.name && c.url===a.url)) continue;
    const k=announcedArtistKey(a.name,a.url);
    if (owners.get(k)?.size!==1) continue;
    const [id]=owners.get(k);
    if (!sources.has(id)) sources.set(id,[]);
    sources.get(id).push({edition:a.edition,url:a.url,date:date || starts.get(a.edition),profile:a.profile});
  }
  const rows=[];
  for (const a of artists) {
    if (a.fields.description || placeholder.test(a.name.trim())) continue;
    const matches=sources.get(a.id) || [];
    const editions=[...new Set(matches.map(m=>m.edition))];
    const locked=a.locked.includes('description') || a.fields.description===null;
    const priority=locked?'protegida':!editions.length?'sin edición enlazada':editions.length>1?'varias ediciones':'una edición';
    const row={id:a.id,name:a.name,priority,editions,next:matches.map(m=>m.date).filter(Boolean).sort()[0]};
    rows.push(row);
    if (locked || !matches.length) continue;
    const fields={}, conflicts=[];
    for (const field of ['country','genre']) {
      if (a.fields[field]===null || a.locked.includes(field) && !a.fields[field]) continue;
      const {labelSet,reviewedValue}=require('./artist-field-review');
      const options=new Map();
      for (const {profile,url} of [{profile:a.fields},...matches]) {
        if (!profile?.[field]) continue;
        const value=incomingProfile({[field]:profile[field]},a.name)[field];
        if (!value) continue;
        const normalized=labelSet(field,reviewedValue(a,url,field,value));
        if (!options.has(normalized.key)) options.set(normalized.key,normalized.value);
      }
      if (options.size>1) conflicts.push(field);
      else if (options.size===1) fields[field]=[...options.values()][0];
    }
    row.sources=[...new Set(matches.map(m=>m.url))];
    if (conflicts.length) { row.conflicts=conflicts; continue; }
    row.profile=fields;
    const basic=bioFromFacts({name:a.name,profile:fields},{},{initial:true});
    if (basic) row.initial=basic.text;
  }
  const rank=['varias ediciones','una edición','sin edición enlazada','protegida'];
  rows.sort((a,b)=>rank.indexOf(a.priority)-rank.indexOf(b.priority) ||
    b.editions.length-a.editions.length || (a.next||'9999').localeCompare(b.next||'9999') || a.name.localeCompare(b.name,'es'));
  return rows;
}

// Optional, explicit batch. Reuse Studio's reader and restrict evidence to individual official pages.
async function propose(rows,artists,today,getPage,limit=20) {
  const {reviewBiographies}=require('./intake-biography');
  const check=await require('./artist-quality').createQualityChecker(artists);
  for (const row of rows.filter(r=>r.profile && !r.proposal).slice(0,limit)) {
    const a=artists.find(a=>a.id===row.id);
    if (!a || a.fields.description || a.fields.description===null || a.locked.includes('description')) continue;
    const urls=row.sources.filter(url=>/\/(?:band|bands|artiste|artist|artistas)\/[^/]+\/?$/.test(new URL(url).pathname));
    for (const url of new Set([a.fields.officialWebsite,...urls].filter(Boolean))) {
      const [result]=await reviewBiographies([{name:a.name,url,profile:row.profile}],getPage,today,{});
      const description=result.profile.description;
      if (!description || result.biographyInitial) continue;
      const issues=check({name:a.name,artistId:a.id,fields:{description}});
      if (issues.some(i=>i.field==='description')) continue;
      row.proposal={description,source:result.biographyEvidence};
      break;
    }
  }
}

async function main() {
  const today=new Date().toISOString().slice(0,10);
  const [catalog,roadburn]=process.argv[2] && process.argv[2]!=='--propose'
    ? JSON.parse(await readFile(process.argv[2],'utf8')) : await readLiveFeeds();
  const {artists}=require('../src/data/artistProfiles.json');
  const rows=await priorities(artists,catalog,roadburn,today);
  if (process.argv.includes('--propose')) {
    const offset=Number(process.argv.find(arg=>arg.startsWith('--offset='))?.slice(9) || 0);
    if (!Number.isSafeInteger(offset) || offset<0) throw Error('Posición de inicio no válida.');
    const {secureDownload}=require('./scraper');
    const {load}=require('./html-reader');
    await propose(rows.filter(r=>r.profile).slice(offset),artists,today,async url=>{
      const response=await secureDownload(url,1024*1024,0,new URL(url).origin);
      if (response.statusCode===200 && /^text\/html\b/i.test(response.contentType)) return load(response.body.toString('utf8'));
    });
  }
  console.log(JSON.stringify({today,total:rows.length,initial:rows.filter(r=>r.initial).length,
    proposals:rows.filter(r=>r.proposal).length,conflicts:rows.filter(r=>r.conflicts).length,
    counts:rows.reduce((m,r)=>{m[r.priority]=(m[r.priority]||0)+1;return m},{}),rows},null,2));
}
if (require.main===module) main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={priorities,propose};
