// Studio only. A candidate is tied to an appearance, never to a name search.
const identity = import('../src/data/artistIdentity.mjs');
const { artistHeadingMatches } = require('./intake-official-sites');
const { isPosterResponse } = require('./catalog-posters');
const { load } = require('./html-reader');

function photoUrl(value, base) {
  if (!value || typeof value !== 'string' || value.length > 2000) return;
  try {
    const u = new URL(value, base);
    if (u.protocol !== 'https:' || u.username || u.password || u.port ||
        /(^|\.)(spotify\.com|scdn\.co|spotifycdn\.com|ytimg\.com)$/i.test(u.hostname) ||
        /(?:^|[^\p{L}])(?:logos?|posters?|cartel|line[-_ ]?up|cover|album|artwork|placeholder|avatar|favicon|banner|default|no[-_ ]?image|flyer|merch|tickets?|tour)(?:[^\p{L}]|$)|\.svg$/iu.test(decodeURIComponent(u.pathname))) return;
    u.hash = '';
    return u.href;
  } catch { return; }
}

const press = /^(?:press(?: kit| photos?| area| room)?|media kit|prensa|fotos? de prensa|descargas|downloads|epk)$/i;
const promo = /\b(?:promo(?:tional)?|press|prensa|band photo|retrato|portrait)\b/i;
function candidates($, page, name, normalizeArtistName, pressPage = false) {
  const found = [];
  $('img[src],img[data-src],a[href]').each((_, node) => {
    const el = $(node), alt = (el.attr('alt') || el.attr('title') || el.text()).trim();
    const src = el.attr('data-src') || el.attr('src') || el.attr('href');
    if (!src || (node.name === 'a' && !/\.(?:jpeg|jpg|webp|png|avif)(?:\?|$)/i.test(src))) return;
    const url = photoUrl(src,page);
    if (!url || /logo|poster|cartel|cover|album|artwork|lineup|flyer/i.test(alt)) return;
    const exact = normalizeArtistName(alt) === normalizeArtistName(name);
    const label = (alt+' '+new URL(url).pathname).replace(/[_-]/g,' ');
    const words = text => ' '+normalizeArtistName(text).replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
    const named = words(name).trim() && words(label).includes(words(name));
    if (!exact && !(promo.test(label) && (named || pressPage && !alt))) return;
    const credit = el.attr('data-credit') || el.closest('figure').find('figcaption').first().text().trim();
    found.push({url, ...(credit && {credit:credit.slice(0,240)})});
  });
  return found;
}

function photoNetwork(download) {
  return {
    async page(url) {
      const r = await download(url,1024*1024,0,new URL(url).origin);
      if (r.statusCode===200 && /^(text\/html|application\/xhtml\+xml)\b/i.test(r.contentType)) return load(r.body.toString('utf8'));
    },
    async check(url) {
      return isPosterResponse(await download(url,6*1024*1024,0,new URL(url).origin));
    }
  };
}

async function promotionalPhotos(roster, {page,check,deadlineMs=30000,limit=120}) {
  const { canonicalArtistSource, normalizeArtistName } = await identity;
  const until=Date.now()+deadlineMs, owners=new Map(), sites=new Map(), seen=new Map();
  const add=(map,key,name)=>{if(key) map.set(key,(map.get(key) || new Set()).add(name));};
  const entries=roster.map(a=>{
    const site=canonicalArtistSource(a.profile?.officialWebsite) && a.profile.officialWebsite;
    const direct=[a.profile?.imageUrl,a.profile?.thumbnailUrl].map(v=>photoUrl(v)).filter(Boolean);
    const source=canonicalArtistSource(a.url) && a.url;
    for(const url of direct) add(owners,url,a.name);
    if(site) add(sites,new URL(site).origin,a.name);
    if(source) add(sites,source,a.name);
    return {a,site,source,direct};
  });
  const result=Array(roster.length).fill(null);
  let budget=limit, cursor=0;
  async function read(fn,url) {
    if(!url || Date.now()>=until || budget<=0) return;
    budget--;
    try { return await fn(url); } catch { return; }
  }
  async function resolve({a,site,source,direct}) {
    if(a.skipPhoto) return;
    const tried=new Set();
    async function choose(list,kind,from) {
      for(const entry of list.slice(0,4)) {
        const {url}=entry;
        if(tried.has(url) || owners.get(url)?.size>1) continue;
        tried.add(url);
        if(await read(check,url)) return {...entry,kind,source:from || url};
      }
    }
    const primary=await choose(direct.map(url=>({url})),'festival',source);
    if(primary) return primary;
    if(source && source!==site && sites.get(source)?.size===1) {
      const $=await read(page,source);
      if($ && await artistHeadingMatches($,a.name)) {
        const photo=await choose(candidates($,source,a.name,normalizeArtistName),'festival',source);
        if(photo) return photo;
      }
    }
    if(!site || sites.get(new URL(site).origin)?.size!==1) return;
    const home=await read(page,site);
    if(!home || !await artistHeadingMatches(home,a.name)) return;
    const link=home('a[href]').toArray().find(n=>press.test(home(n).text().trim()));
    if(link) {
      const kit=new URL(home(link).attr('href'),site);
      if(kit.origin===new URL(site).origin && !kit.username && !kit.password && kit.href!==site) {
        const $=await read(page,kit.href);
        if($) {
          const photo=await choose(candidates($,kit.href,a.name,normalizeArtistName,true),'band',kit.href);
          if(photo) return photo;
        }
      }
    }
    return choose(candidates(home,site,a.name,normalizeArtistName),'band',site);
  }
  await Promise.all(Array.from({length:4},async()=>{
    while(cursor<entries.length && budget>0 && Date.now()<until) {
      const i=cursor++;
      try { result[i]=await resolve(entries[i]) || null; } catch { continue; }
      if(result[i]) add(seen,result[i].url,entries[i].a.name);
    }
  }));
  return result.map(p=>p && seen.get(p.url).size===1 ? p : null);
}
module.exports={promotionalPhotos,photoNetwork};
