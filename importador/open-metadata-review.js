// Offline proposal stage for the existing importer. No API calls, no cache writes,
// no mutations of the artist directory or the appearance.
const { canonicalSocial } = require('./artist-identity-review');
const { shortBiography } = require('./copenhell-narrative');
const identity = import('../src/data/artistIdentity.mjs');
const socialProps = { instagramUrl: 'P2003', facebookUrl: 'P2013', xUrl: 'P2002', tiktokUrl: 'P7085' };
const countryIds = { Q31:'BE', Q30:'US', Q183:'DE', Q35:'DK', Q34:'SE', Q20:'NO', Q33:'FI', Q145:'GB', Q142:'FR', Q29:'ES', Q55:'NL', Q16:'CA', Q408:'AU', Q38:'IT', Q36:'PL', Q45:'PT', Q39:'CH', Q40:'AT' };
const regionNames = new Intl.DisplayNames('es', { type:'region' });
const englishRegions = new Intl.DisplayNames('en', { type:'region' });
const genreNames = new Map([
  ...['post-hardcore','post-metal','post-rock','hardcore punk','heavy metal','hard rock','death metal','black metal','doom metal','thrash metal','metalcore','punk rock','math rock','rock','stoner rock'].map(v=>[v, v[0].toUpperCase()+v.slice(1)]),
  ['alternative rock','Rock alternativo'], ['rock alternativo','Rock alternativo'],
  ['alternative metal','Metal alternativo'], ['metal alternativo','Metal alternativo'],
  ['progressive metal','Metal progresivo'], ['metal progresivo','Metal progresivo'],
  ['mathrock','Math rock'],
]);
const validMbid = v => typeof v==='string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const validQid = v => typeof v==='string' && /^Q[1-9]\d{0,14}$/.test(v);
const key = v => String(v ?? '').normalize('NFD').replace(/\p{Diacritic}/gu,'').trim().toLowerCase();
const distinct = values => [...new Set(values)];
const text = v => typeof v==='string' && !!v.trim() && !/^(?:124|n\/a|unknown|tba|desconocido|[-–])$/i.test(v.trim());
const year = (v, maxYear) => typeof v==='string' && /^\+?\d{4}(?:-|$)/.test(v) && Number(v.replace(/^\+/,'').slice(0,4))>=1900 && Number(v.replace(/^\+/,'').slice(0,4))<=maxYear ? v.replace(/^\+/,'').slice(0,4):'';
function wdValues(entity, prop) {
  return (entity.claims?.[prop] ?? []).filter(c=>c.rank!=='deprecated').map(c=>c.mainsnak?.datavalue?.value);
}
function profileUrls(field, values) {
  return distinct(values.map(v=>canonicalSocial(field,v)).filter(Boolean));
}
function wdSocial(field, value) {
  if(typeof value!=='string' || !/^[a-z0-9_.@-]+$/i.test(value)) return '';
  const user=value.replace(/^@/,'');
  return field==='bandcampUrl'?'https://'+user+'.bandcamp.com/':
    'https://'+({instagramUrl:'instagram.com/',facebookUrl:'facebook.com/',xUrl:'x.com/',tiktokUrl:'tiktok.com/@'}[field])+user;
}
function parseMusicBrainz(artist, maxYear) {
  if (!validMbid(artist?.id) || artist.type!=='Group') return null;
  const links=(artist.relations ?? []).map(r=>r?.url?.resource);
  return { source:'MusicBrainz', id:artist.id, url:'https://musicbrainz.org/artist/'+artist.id,
    socials:Object.fromEntries(Object.keys(socialProps).map(f=>[f,profileUrls(f,links)])),
    spotify:links, qids:distinct(links.flatMap(link=>{try {const u=new URL(link);return u.protocol==='https:'&&u.hostname==='www.wikidata.org'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&/^\/wiki\/Q[1-9]\d{0,14}$/.test(u.pathname)?[u.pathname.split('/').pop()]:[];} catch{return [];}})), country:artist.country ? [artist.country] : [], genre:(artist.genres ?? []).map(g=>g.name),
    formedYear:artist['life-span']?.begin ? [year(artist['life-span'].begin,maxYear)] : [] };
}
function parseWikidata(entity, labels, maxYear) {
  if(!validQid(entity?.id) || !entity.claims) return null;
  return { source:'Wikidata', id:entity.id,url:'https://www.wikidata.org/wiki/'+entity.id,
    socials:Object.fromEntries(Object.entries(socialProps).map(([f,p])=>[f,profileUrls(f,wdValues(entity,p).map(v=>wdSocial(f,v)))])),
    country:wdValues(entity,'P495').map(v=>countryIds[v?.id] ?? ''),
    genre:wdValues(entity,'P136').map(v=>validQid(v?.id)&&labels?.[v.id]?.id===v.id?labels[v.id].labels?.en?.value ?? '':''),
    formedYear:wdValues(entity,'P571').length ? [...wdValues(entity,'P571'),...wdValues(entity,'P2031')].map(v=>v?.precision>=9?year(v.time,maxYear):'') : [],
    spotify:wdValues(entity,'P1902').map(id=>typeof id==='string'?'https://open.spotify.com/artist/'+id:''), mbids:wdValues(entity,'P434') };
}
const countryCode = value => {
  for(const code of Object.values(countryIds)) {
    if([code,regionNames.of(code),englishRegions.of(code)].some(v=>key(v)===key(value))) return code;
  }
  return '';
};
const normalizeGenre = value => genreNames.get(key(value)) ?? '';
function normalize(field, values) {
  if(!values.length) return {state:'missing'};
  const normalized=values.map(v=>field==='country'?countryCode(v):field==='genre'?normalizeGenre(v):v);
  const items=distinct(normalized).sort();
  if(items.some(v=>!v) || items.length>(field==='genre'?2:1)) return {state:'conflict'};
  return {state:'value', value:field==='country'?regionNames.of(items[0]):items.join(', ')};
}
function equivalent(field,a,b) {
  if(a===b) return true;
  if(field==='country') return countryCode(a)!=='' && countryCode(a)===countryCode(b);
  if(field==='genre') {
    const parts=v=>v.split(/[,;|]/).map(normalizeGenre).sort();
    const x=parts(a),y=parts(b);
    return x.every(Boolean)&&y.every(Boolean)&&JSON.stringify(x)===JSON.stringify(y);
  }
  return a===b;
}
async function reviewOpenMetadata({appearance, directory, observation, responses={}, reviewedOn, eligibilityOnly=false}) {
  const { announcedArtistKey, spotifyArtistId } = await identity;
  const report={mode:'proposal-only',appearance:{edition:appearance?.edition,name:appearance?.name,url:appearance?.url},reviewedOn,proposals:[],sources:[],independentCorroboration:false};
  const stop=reason=>({...report,state:'awaiting-evidence',reason});
  if(!/^\d{4}-\d{2}-\d{2}$/.test(reviewedOn??'') || appearance?.edition!=='copenhell-2027' || observation?.state!=='read') return stop('official-appearance-not-confirmed');
  const ref=announcedArtistKey(appearance.name,appearance.url);
  const artists=directory?.artists ?? [];
  const matches=artists.filter(r=>r.sources?.some(s=>announcedArtistKey(s.name,s.url)===ref));
  if(!ref || matches.length!==1) return stop('exact-record-not-unique');
  const record=matches[0];
  const official=appearance.profile ?? {}, fresh=observation.profile ?? {}, previous=record.fields ?? {};
  const current=field=>[previous[field],official[field],fresh[field],observation.narrative?.facts?.[field]?.value].filter(text);
  const protectedField=f=>record.locked?.includes(f)||previous[f]===null;
  if(['country','genre','description'].every(f=>protectedField(f)||[previous[f],official[f],fresh[f]].some(text))) return {...report,state:'nothing-missing'};
  const socialFields=Object.keys(socialProps);
  if(observation.conflicts?.some(f=>[...socialFields,'spotifyUrl'].includes(f))) return stop('official-identity-conflict');
  const anchors={};
  for(const f of socialFields) {
    const values=profileUrls(f,[previous[f],official[f],fresh[f]]);
    if(values.length>1 || (values.length&&protectedField(f)&&!previous[f])) return stop('official-identity-conflict');
    if(values.length===1 && !artists.some(r=>r.id!==record.id && canonicalSocial(f,r.fields?.[f])===values[0])) anchors[f]=values[0];
  }
  const spotifyIds=distinct([record.verifiedSpotify,spotifyArtistId(previous.spotifyUrl),spotifyArtistId(official.spotifyUrl),spotifyArtistId(fresh.spotifyUrl)].filter(Boolean));
  if(spotifyIds.length>1) return stop('official-spotify-conflict');
  if(Object.keys(anchors).length<2) return stop('insufficient-social-evidence');
  if(eligibilityOnly) return {...report,state:'eligible',anchors};
  const mb=responses.musicbrainz ?? [], wd=responses.wikidata ?? [];
  if(!Array.isArray(mb)||!Array.isArray(wd)||mb.length>1||wd.length>1) return stop('ambiguous-provider-results');
  const maxYear=Number(reviewedOn.slice(0,4));
  let parsed;
  try { parsed=[...mb.map(v=>parseMusicBrainz(v,maxYear)),...wd.map(v=>parseWikidata(v,responses.wikidataLabels,maxYear))]; }
  catch { return stop('invalid-provider-result'); }
  if(!parsed.length || parsed.some(v=>!v)) return stop('invalid-provider-result');
  if(mb.length&&wd.length&&(parsed[1].mbids.some(id=>id!==parsed[0].id)||parsed[0].qids.some(id=>id!==parsed[1].id))) return stop('cross-provider-id-conflict');
  const externalSpotify=distinct(parsed.flatMap(item=>item.spotify.map(spotifyArtistId).filter(Boolean)));
  if(externalSpotify.length>1||(spotifyIds.length&&externalSpotify.some(id=>id!==spotifyIds[0]))) return stop('provider-spotify-conflict');
  for(const item of parsed) {
    const matches=socialFields.filter(f=>anchors[f]&&item.socials[f].length===1&&item.socials[f][0]===anchors[f]);
    if(matches.length<2||socialFields.some(f=>item.socials[f].length>1||(anchors[f]&&item.socials[f].length&&!matches.includes(f))||item.socials[f].some(url=>artists.some(r=>r.id!==record.id&&canonicalSocial(f,r.fields?.[f])===url)))) return stop('provider-social-conflict-or-insufficient');
    report.sources.push({source:item.source,id:item.id,url:item.url,matchedPlatforms:matches});
  }
  const facts={}, conflict=new Set(observation.conflicts??[]);
  report.factChecks=[];
  for(const field of ['country','genre','formedYear']) {
    const evidence=parsed.map(item=>({source:item.source,url:item.url,...normalize(field,item[field]),observedValues:distinct(item[field].filter(v=>typeof v==='string'&&v.length<=150)).slice(0,20)}));
    const officialValues=current(field);
    const values=evidence.filter(e=>e.state==='value').map(e=>e.value);
    const candidate=values[0];
    const disagrees=values.some(v=>!equivalent(field,candidate,v)) || officialValues.some(v=>candidate&&!equivalent(field,candidate,v));
    if(evidence.some(e=>e.state==='conflict')||disagrees||officialValues.some(v=>!equivalent(field,officialValues[0],v))) conflict.add(field);
    report.factChecks.push({field,officialValues,evidence,conflict:conflict.has(field)});
    const raw=officialValues[0]||candidate;
    const value=raw?normalize(field,field==='genre'?raw.split(/[,;|]/):[raw]).value:undefined;
    if(value&&!conflict.has(field)&&!protectedField(field)) facts[field]={value};
    if(field==='formedYear') continue;
    if(!candidate&&!conflict.has(field)) continue;
    const status=protectedField(field)?'protected':conflict.has(field)?'conflict':officialValues.length?'already-available':'candidate-review';
    report.proposals.push({field,status,...(candidate&&{value:candidate}),evidence});
  }
  if(protectedField('description')) report.proposals.push({field:'description',status:'protected'});
  else if(current('description').length) report.proposals.push({field:'description',status:'retained-existing'});
  else if(['country','genre','formedYear'].some(f=>conflict.has(f))) report.proposals.push({field:'description',status:'conflict',conflicts:[...conflict].sort()});
  else if(observation.narrative?.description) report.proposals.push({field:'description',status:'official-candidate-preferred'});
  else {
    const value=shortBiography(appearance.name,facts);
    if(value) report.proposals.push({field:'description',value,status:'candidate-review',facts});
  }
  return {...report,state:'reviewed'};
}
module.exports={reviewOpenMetadata};
