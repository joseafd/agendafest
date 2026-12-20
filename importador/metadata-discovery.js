// Fixed provider endpoints and exact social anchors. No name searches.
const { createHash }=require('node:crypto');
const { canonicalSocial }=require('./artist-identity-review');
const props={instagramUrl:'P2003',facebookUrl:'P2013',xUrl:'P2002',tiktokUrl:'P7085'};
const qid=v=>typeof v==='string'&&/^Q[1-9]\d{0,14}$/.test(v);
const mbid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const distinct=values=>[...new Set(values)].sort();
const validFor=(provider,id)=>provider==='wikidata'?qid(id):provider==='musicbrainz'&&mbid(id);

function discoveryQuery(provider,anchors) {
  const available=Object.keys(props).sort().filter(f=>typeof anchors[f]==='string'&&canonicalSocial(f,anchors[f])===anchors[f]);
  if(available.length<2) return null;
  let url, fields, extract;
  if(provider==='wikidata') {
    // Strict values only. Canonical lowercase handles may miss case variants; no fuzzy fallback.
    fields=available.filter(f=>!anchors[f].includes('?')&&/^@?[a-z0-9_.-]+$/i.test(new URL(anchors[f]).pathname.slice(1)));
    if(fields.length<2) return null;
    const triples=fields.map(f=>'?item wdt:'+props[f]+' '+JSON.stringify(new URL(anchors[f]).pathname.slice(1).replace(/^@/,''))+' .');
    const query='SELECT DISTINCT ?item WHERE { '+triples.join(' ')+' } LIMIT 2';
    url='https://query.wikidata.org/sparql?'+new URLSearchParams({query,format:'json'});
    extract=body=>{
      if(!Array.isArray(body?.results?.bindings)||body.results.bindings.length>2) throw new Error('Respuesta WDQS no válida');
      return distinct(body.results.bindings.map(row=>{
        const match=/^https?:\/\/www\.wikidata\.org\/entity\/(Q[1-9]\d{0,14})$/.exec(row?.item?.value??'');
        if(row?.item?.type!=='uri'||!match) throw new Error('Resultado WDQS no válido');
        return match[1];
      }));
    };
  } else if(provider==='musicbrainz') {
    fields=available;
    const resources=new Set();
    for(const f of fields) {
      const canonical=anchors[f], u=new URL(canonical);
      // Exact variants only, bounded by the four supported platforms.
      for(const host of f==='xUrl'?['x.com','www.x.com','twitter.com','www.twitter.com']:[u.hostname,'www.'+u.hostname]) {
        resources.add('https://'+host+u.pathname+u.search);
        if(!u.search) resources.add('https://'+host+u.pathname+'/');
      }
    }
    const params=new URLSearchParams({inc:'artist-rels',fmt:'json'});
    for(const resource of [...resources].sort()) params.append('resource',resource);
    url='https://musicbrainz.org/ws/2/url?'+params;
    extract=body=>{
      if(!Array.isArray(body?.['url-list'])||body['url-list'].length>resources.size) throw new Error('Respuesta MB URL no válida');
      const matches=new Map();
      for(const row of body['url-list']) {
        const f=fields.find(field=>canonicalSocial(field,row?.resource)===anchors[field]);
        if(!f||!Array.isArray(row.relations)) throw new Error('URL o relaciones no válidas');
        for(const rel of row.relations) {
          if(rel?.['target-type']!=='artist'&&!rel?.artist) continue;
          if(!mbid(rel?.artist?.id)) throw new Error('MBID de relación no válido');
          const id=rel.artist.id.toLowerCase();
          if(!matches.has(id)) matches.set(id,new Set());
          matches.get(id).add(f);
        }
      }
      return distinct([...matches].filter(([,platforms])=>platforms.size>=2).map(([id])=>id)).slice(0,2);
    };
  } else throw new Error('Proveedor de descubrimiento no válido');
  const key=provider+':'+createHash('sha256').update(url).digest('hex');
  return {provider,key,url,extract};
}
function validDiscoveryEntry(key,entry,policy) {
  const match=/^(wikidata|musicbrainz):[a-f0-9]{64}$/.exec(key);
  if(!match||!entry||!Number.isSafeInteger(entry.fetchedAt)||entry.fetchedAt<0||!Number.isSafeInteger(entry.expiresAt)) return false;
  if(entry.state==='absent') return entry.expiresAt-entry.fetchedAt===policy.absent&&!Object.hasOwn(entry,'value');
  return entry.state==='success'&&entry.expiresAt-entry.fetchedAt===policy.success&&Array.isArray(entry.value?.ids)&&
    entry.value.ids.length>=1&&entry.value.ids.length<=2&&new Set(entry.value.ids).size===entry.value.ids.length&&entry.value.ids.every(id=>validFor(match[1],id));
}
module.exports={discoveryQuery,validDiscoveryEntry};
