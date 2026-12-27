// Studio only: source priority, identity checks and original, edition-neutral BIOs.
const { spotifySearchKey } = require('./catalog-spotify-photos');
const { translateCountryToSpanish, translateGenreToSpanish } = require('./gemini');
const clean = v => String(v ?? '').replace(/\s+/gu, ' ').trim();
const fold = v => clean(v).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const urlOf = value => { try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && !u.port ? u : undefined; } catch {} };
const countryAliases = {
  'United States': ['american','usa','estadounidense','estados unidos'], 'United Kingdom': ['british','english','scottish','welsh','england','scotland','wales','britanico','britanica','ingles','inglesa','reino unido'],
  Spain:['spanish','espanol','espanola'], Germany:['german','aleman','alemana'], France:['french','frances','francesa'], Norway:['norwegian','noruego','noruega'], Sweden:['swedish','sueco','sueca'], Finland:['finnish','finlandes','finlandesa'], Canada:['canadian','canadiense'], Japan:['japanese','japones','japonesa'], Ukraine:['ukrainian','ucraniano','ucraniana'], Tunisia:['tunisian','tunecino','tunecina'], Belgium:['belgian','belga'], Netherlands:['dutch','neerlandes','neerlandesa'], Denmark:['danish','danes','danesa'], Australia:['australian','australiano','australiana'],
};
function contains(text, term) { const words = v => ` ${fold(v).replace(/[^\p{L}\p{N}]+/gu,' ').trim()} `; return !!clean(term) && words(text).includes(words(term)); }
function hasCountry(text, country) {
  const pair = Object.entries(countryAliases).find(([key]) => [fold(key),fold(translateCountryToSpanish(key))].includes(fold(country)));
  return !!country && [country,translateCountryToSpanish(country),...(pair?.[1] ?? []),...(pair ? [pair[0]] : [])].some(v => contains(text,v));
}
function hasGenre(text, genre) { return clean(genre).split(/[,;/]/).some(v => contains(text,v) || contains(text,translateGenreToSpanish(v))) ||
  ['metal','rock','punk','hardcore','bluegrass','folk','grindcore','metalcore','deathcore','blackgaze'].some(v=>contains(genre,v)&&contains(text,v)); }
const musicRole = /\b(?:band|group|duo|trio|musician|singer|vocalist|guitarist|artist|banda|grupo|dúo|trío|músic[oa]|cantante|vocalista|guitarrista|artista)\b/iu;
function sameTitle(value,name) { return spotifySearchKey(clean(value).replace(/\s*\((?:band|group|musician|singer|artist|banda|grupo|músico|cantante|artista)\)$/iu,'')) === spotifySearchKey(name); }
function artistPageMatches($,name) {
  return [$('title').text(),$('meta[property="og:site_name"]').attr('content'),...$('h1, h2').toArray().map(n=>$(n).text())].some(v=>clean(v).split(/\s*[|–—]\s*|\s+-\s+|\s*::\s*/).some(p=>sameTitle(p.replace(/\s+(?:official(?: website| site)?|oficial)$/iu,''),name)));
}
function sourceText($) {
  const parts=[];
  $('main p, article p, .entry-content p, .elementor-widget-text-editor p, .artist__bio p, .artist-head__description p').each((_,n)=>{ const t=clean($(n).text()); if(t.length>=15&&!parts.includes(t))parts.push(t); });
  return parts.join('\n').slice(0,10000);
}
function readTextFacts(text,name,today) {
  const years=new Set(), albums=new Set(), collaborators=new Set(), places=new Set(); let role;
  for(const sentence of String(text??'').split(/(?<=[.!?])\s+|\n+/u)){
    const line=clean(sentence);
    if(!spotifySearchKey(line).startsWith(spotifySearchKey(name)))continue;
    // Name is the grammatical subject, not a mention of another artist or event.
    const rest=line.slice(name.length).replace(/^\s*[:–—,-]\s*/u,' ').trim();
    if(!/^(?:is|are|was|were|es|son|fue|se|formed|founded|naci[oó]|surgi[oó]|form[oó]|lanz[oó]|public[oó]|released|debuted|started|began)\b/iu.test(rest))continue;
    const head=rest.split(/[,;.!?]/u)[0];
    if(/\b(?:singer|vocalist|musician|guitarist|cantante|vocalista|músic[oa]|guitarrista)\b/iu.test(head)&&!/\b(?:band|group|banda|grupo)\b/iu.test(head))role='solista';
    else if(/\b(?:band|group|duo|trio|banda|grupo|dúo|trío)\b/iu.test(head))role='grupo';
    // A stated city of origin is useful even when there is no founding date.
    if(role==='grupo') {
      const place=/\b(?:band|group|banda|grupo)\s+(?:from|de)\s+([\p{Lu}][\p{L}'-]*(?:\s+[\p{Lu}][\p{L}'-]*){0,3})(?=[,.;!?]|$)/u.exec(rest)?.[1];
      if(place&&!/\b(?:Festival|Tour|Records)\b/u.test(place))places.add(clean(place));
    }
    const f=/\b(?:formed|founded|established|fundad[ao]s?|formad[ao]s?|naci[oó]|surgi[oó]|form[oó])\s+(?:in|en)\s+(?:(?:[\p{L} ,.'-]{1,70})\s+(?:in|en)\s+)?(\d{4})\b/iu.exec(rest);
    if(f&&role!=='solista'){const n=Number(f[1]);if(n>=1900&&n<=Number(today.slice(0,4)))years.add(n);}
    const a=/\b(?:debut album|first album|álbum debut|primer álbum|primer disco)\s*,?\s*(?:titled|called|titulado|llamado)?\s*[“"«]([^”"»\n]{1,90})[”"»]/iu.exec(rest)?.[1] || /\b(?:debut album|first album|álbum debut|primer álbum|primer disco),\s*([^,.;!?]{1,75}),?\s+(?:in|en)\s+\d{4}\b/iu.exec(rest)?.[1];
    if(a&&!/https?:|festival|entradas|tickets/iu.test(a))albums.add(clean(a));
    // A named project in a stated solo career is substantive without a year.
    if(role==='solista') {
      const affiliation=/\b(?:lead singer|lead vocalist|vocalist|singer) (?:of|for) ([\p{Lu}][\p{L}\p{N}'& -]{1,55})(?=[,.;!?]|$)/u.exec(rest)?.[1] || /\b(?:vocalista|cantante)(?: principal)? de ([\p{Lu}][\p{L}\p{N}'& -]{1,55})(?=[,.;!?]|$)/u.exec(rest)?.[1];
      if(affiliation&&!/\b(?:and|y|since|desde|festival|tour|during)\b/iu.test(affiliation))collaborators.add(clean(affiliation));
    }
  }
  const facts={...(years.size===1&&{formed:[...years][0]}),...(albums.size===1&&{debutAlbum:[...albums][0]}),...(collaborators.size===1&&{vocalistOf:[...collaborators][0]}),...(places.size===1&&{originPlace:[...places][0]}),...(role&&{role})};
  return Object.keys(facts).length?facts:undefined;
}
function readBiographyFacts($,name,today){
  if(!artistPageMatches($,name))return;
  const facts=readTextFacts(sourceText($),name,today)??{},years=new Set(facts.formed?[facts.formed]:[]);
  $('script[type="application/ld+json"]').each((_,n)=>{try{const d=JSON.parse($(n).text()); for(const e of Array.isArray(d)?d:[d,...(Array.isArray(d?.['@graph'])?d['@graph']:[])])if([e?.['@type']].flat().includes('MusicGroup')&&sameTitle(e.name,name)){const y=Number(/^(\d{4})(?:$|-)/.exec(String(e.foundingDate??''))?.[1]);if(y>=1900&&y<=Number(today.slice(0,4)))years.add(y);}}catch{}});
  delete facts.formed;if(years.size===1)facts.formed=[...years][0];return Object.keys(facts).length?facts:undefined;
}
function bioFromFacts(artist,facts,{initial=false}={}){
  const country=translateCountryToSpanish(artist.profile?.country),genre=clean(artist.profile?.genre).split(/[,;/]/).filter(Boolean).map(translateGenreToSpanish).slice(0,2).join(' y '),name=artist.name.toUpperCase();
  if(!facts?.formed&&!facts?.debutAlbum&&!facts?.vocalistOf&&!facts?.originPlace&&!(country&&genre&&(facts?.role||initial)))return;
  const lines=[];
  if(country&&genre)lines.push(`${name} ${facts?.role==='grupo'?'es una formación':facts?.role==='solista'?'es un artista':'es un proyecto musical'} de ${country} ${facts?.role==='grupo'?'vinculada':'vinculado'} al ${genre.toLowerCase()}.`);
  if(facts?.formed)lines.push(`${lines.length?'La formación':name} inició su trayectoria en ${facts.formed}.${!lines.length&&genre?` Su propuesta musical se encuadra en ${genre.toLowerCase()}.`:''}`);
  if(facts?.debutAlbum)lines.push(`${lines.length?'Su álbum':`El álbum de debut de ${name}`} ${lines.length?'de debut ':''}se titula «${facts.debutAlbum}».`);
  if(facts?.vocalistOf)lines.push(`${lines.length?'Su trayectoria como vocalista':`La trayectoria de ${name} como vocalista`} está vinculada a ${facts.vocalistOf}.`);
  if(facts?.originPlace&&!hasCountry(facts.originPlace,country))lines.push(`${lines.length?'La formación':name} procede de ${facts.originPlace}.`);
  const distinctPlace=facts?.originPlace&&!hasCountry(facts.originPlace,country);
  return lines.length?{text:lines.join(' '),initial:!facts?.formed&&!facts?.debutAlbum&&!facts?.vocalistOf&&!distinctPlace}:undefined;
}
function wikiUrl(name,lang){
  const suffixes=lang==='es'?['banda','grupo','cantante','músico']:['band','group','singer','musician'];
  const u=new URL(`https://${lang}.wikipedia.org/w/api.php`);
  u.search=new URLSearchParams({action:'query',prop:'extracts|pageprops|info',inprop:'url',exintro:'1',explaintext:'1',exchars:'1200',exlimit:'max',redirects:'1',format:'json',formatversion:'2',titles:[name,...suffixes.map(x=>`${name} (${x})`)].join('|')});return u.href;
}
function selectWiki(body,artist,lang,today){
  const pages=Array.isArray(body?.query?.pages)?body.query.pages:[];
  const approved=pages.filter(p=>!p.missing&&!Object.hasOwn(p.pageprops??{},'disambiguation')&&sameTitle(p.title,artist.name)&&musicRole.test(p.extract??'')&&hasCountry(p.extract,artist.profile?.country)&&hasGenre(p.extract,artist.profile?.genre));
  if(approved.length!==1)return;
  const p=approved[0],u=urlOf(p.fullurl);if(!u||u.origin!==`https://${lang}.wikipedia.org`||!u.pathname.startsWith('/wiki/'))return;
  const facts=readTextFacts(p.extract,artist.name,today);return facts?{facts,url:u.href}:undefined;
}
function bioLinks($,base){const links=[];$('a[href]').each((_,n)=>{const a=$(n);if(!/^(?:bio(?:graphy|grafia)?|about(?: us)?|history|historia|band|la banda|sobre nosotros)$/u.test(fold(a.text())))return;try{const u=new URL(a.attr('href'),base);if(urlOf(u.href)&&u.origin===new URL(base).origin&&!u.search&&!u.hash&&u.href!==base&&!links.includes(u.href))links.push(u.href);}catch{}});return links.slice(0,2);}
async function reviewBiographies(roster,getPage,today,{getJson,festivalSource,composeFallback,limit=40,concurrency=4,deadlineMs=90000}={}){
  const queue=roster.filter(a=>!a.profile?.description).slice(0,limit),replacements=new Map(),deadline=Date.now()+deadlineMs,pendingAi=[],cache=new Map();
  const within=()=>Date.now()<deadline;
  const page=async url=>{if(!within()||!urlOf(url))return;if(!cache.has(url))cache.set(url,Promise.resolve().then(()=>getPage(url)).catch(()=>undefined));return cache.get(url);};
  const save=(a,bio,url,type)=>replacements.set(a,{...a,profile:{...a.profile,description:bio.text},biographyEvidence:url,biographySourceType:type,...(bio.initial&&{biographyInitial:true})});
  await Promise.all(Array.from({length:Math.min(concurrency,queue.length)},async()=>{
    while(queue.length&&within()){
      const a=queue.shift();let initial;
      const consider=(facts,url,type)=>{const bio=bioFromFacts(a,facts);if(!bio)return false;if(bio.initial){initial??={bio,url,type};return false;}save(a,bio,url,type);return true;};
      const site=urlOf(a.profile?.officialWebsite)?.href,knownBio=urlOf(a.biographySource||a.url)?.href;
      // 1. Official website and explicitly linked bio pages; no guessed URLs.
      if(site){const home=await page(site),onSite=knownBio&&new URL(knownBio).origin===new URL(site).origin?[knownBio]:[];let found=false;
        for(const u of new Set([...(home?bioLinks(home,site):[]),...onSite,site])){const html=await page(u);if(html&&consider(readBiographyFacts(html,a.name,today),u,'Web oficial')){found=true;break;}}if(found)continue;}
      // 2. Spanish then English Wikipedia; match title, musical role, country and genre.
      let found=false;if(getJson&&a.profile?.country&&a.profile?.genre)for(const lang of ['es','en']){if(!within())break;try{const match=selectWiki(await getJson(wikiUrl(a.name,lang)),a,lang,today);if(match&&consider(match.facts,match.url,'Wikipedia')){found=true;break;}}catch{}}if(found)continue;
      // 3. Individual artist fiche previously identified, never general festival copy.
      if(knownBio&&(!site||new URL(knownBio).origin!==new URL(site).origin)&&(!festivalSource||knownBio!==new URL(festivalSource).href)){const html=await page(knownBio);if(html&&consider(readBiographyFacts(html,a.name,today),knownBio,'Ficha de artista del festival'))continue;}
      if(initial){save(a,initial.bio,initial.url,initial.type);continue;}
      // 4. Factual initial draft, never invent a career from model memory.
      const bio=bioFromFacts(a,{},{initial:true});if(bio&&a.biographySource&&knownBio)pendingAi.push({artist:a,bio,url:knownBio});
    }
  }));
  if(pendingAi.length){let drafts=new Map();if(composeFallback&&within()){try{drafts=await composeFallback(pendingAi.map(({artist,bio})=>({name:artist.name,text:bio.text})));}catch{}}for(const {artist,bio,url} of pendingAi){const draft=drafts.get(artist.name);save(artist,{...bio,text:draft||bio.text},url,draft?'IA · datos contrastados':'Ficha básica · datos contrastados');}}
  return roster.map(a=>replacements.get(a)??a);
}
module.exports={readBiographyFacts,reviewBiographies,readTextFacts,selectWiki,wikiUrl,bioFromFacts};
