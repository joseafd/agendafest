// Local, proposal-only acquisition. Deliberately independent of the legacy name cache.
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { setTimeout: sleep } = require('node:timers/promises');
const { readCopenhellProfile } = require('./copenhell-profile-review');
const { reviewOpenMetadata } = require('./open-metadata-review');
const { discoveryQuery, validDiscoveryEntry } = require('./metadata-discovery');

const DAY = 86_400_000;
const LIMIT = 2 * 1024 * 1024;
const CACHE_LIMIT = 32 * 1024 * 1024;
const MAX_REQUESTS = 12;
const INTERVAL = 2000;
const validQid = id => typeof id === 'string' && /^Q[1-9]\d{0,14}$/.test(id);
const validMbid = id => typeof id === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const own = (obj,key) => Object.hasOwn(obj,key) ? obj[key] : undefined;
const providers = ['wikidata','musicbrainz'];
const policy = { success:30*DAY, absent:7*DAY, blocked:DAY, transient:60*60*1000 };

function keyFor(provider,id) {
  if (provider === 'wikidata' && validQid(id)) return provider+':'+id;
  if (provider === 'musicbrainz' && validMbid(id)) return provider+':'+id.toLowerCase();
  throw new Error('Identificador de proveedor no válido');
}
function sourceUrl(provider,id) {
  keyFor(provider,id);
  return provider === 'wikidata'
    ? 'https://www.wikidata.org/wiki/Special:EntityData/'+id+'.json'
    : 'https://musicbrainz.org/ws/2/artist/'+id.toLowerCase()+'?inc=url-rels+genres&fmt=json';
}
function extract(provider,id,body) {
  if (!record(body)) throw new Error('Respuesta no válida');
  if (provider === 'wikidata') {
    const entity = own(body.entities ?? {},id);
    if (!record(entity) || entity.id !== id || !record(entity.claims)) throw new Error('Entidad no coincide con QID');
    return entity;
  }
  if (body.id !== id.toLowerCase() || typeof body.type !== 'string' ||
      !Array.isArray(body.relations) || !Array.isArray(body.genres)) throw new Error('Artista no coincide con MBID o respuesta incompleta');
  return body;
}
function validateCached(key,entry) {
  if (!record(entry) || !Number.isSafeInteger(entry.fetchedAt) ||
      !Number.isSafeInteger(entry.expiresAt) || entry.fetchedAt < 0 || entry.expiresAt <= entry.fetchedAt) return false;
  const [provider,id,...rest] = key.split(':');
  try { if (rest.length || keyFor(provider,id) !== key) return false; } catch { return false; }
  if (entry.state === 'absent') return entry.expiresAt-entry.fetchedAt === policy.absent && !Object.hasOwn(entry,'value');
  if (entry.state !== 'success' || entry.expiresAt-entry.fetchedAt !== policy.success || !record(entry.value)) return false;
  try {
    extract(provider,id,provider === 'wikidata' ? {entities:{[id]:entry.value}} : entry.value);
    return Buffer.byteLength(JSON.stringify(entry.value)) <= LIMIT;
  } catch { return false; }
}

async function loadCache(file) {
  let raw;
  try {
    if ((await fs.stat(file)).size > CACHE_LIMIT) throw new Error('Caché demasiado grande');
    raw = JSON.parse(await fs.readFile(file,'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return { version:1, entries:{}, cooldowns:{}, lastRequestAt:0 };
    throw new Error('Caché ilegible; se conserva sin sobrescribir: '+error.message);
  }
  if (raw?.version !== 1 || !record(raw.entries) || !record(raw.cooldowns) || !Number.isSafeInteger(raw.lastRequestAt) || raw.lastRequestAt<0 ||
      Object.entries(raw.entries).some(([k,v])=>!validateCached(k,v)) ||
      (raw.discoveries!==undefined && (!record(raw.discoveries)||Object.entries(raw.discoveries).some(([k,v])=>!validDiscoveryEntry(k,v,policy)))) ||
      Object.entries(raw.cooldowns).some(([k,v])=>!providers.includes(k)||!Number.isSafeInteger(v)||v<0)) {
    throw new Error('Formato de caché no válido; se conserva sin sobrescribir');
  }
  return raw;
}
async function saveCache(file, cache, now) {
  // Remove only long-expired entries; never discard unexpired evidence to make space.
  for (const table of [cache.entries,cache.discoveries??{}]) for (const [k,v] of Object.entries(table)) if (v.expiresAt < now-90*DAY) delete table[k];
  const body = JSON.stringify(cache);
  if (Buffer.byteLength(body)>CACHE_LIMIT) throw new Error('Caché llena; no se sustituye el archivo anterior');
  const temp = file+'.'+randomUUID()+'.tmp';
  try {
    await fs.writeFile(temp,body,{mode:0o600,flag:'wx'});
    await fs.rename(temp,file);
  } finally { await fs.rm(temp,{force:true}); }
}
function retryAfter(value,now) {
  if (typeof value !== 'string') return 0;
  const time = /^\d+$/.test(value) ? now+Number(value)*1000 : Date.parse(value);
  return Number.isSafeInteger(time) && time>now ? time : 0;
}
async function request(url,userAgent) {
  const response = await fetch(url,{headers:{Accept:'application/json','User-Agent':userAgent},redirect:'error',signal:AbortSignal.timeout(10_000)});
  if (!response.ok) {
    await response.body?.cancel();
    return { status:response.status, retryAfter:response.headers.get('retry-after') };
  }
  if (!response.body) throw new Error('Sin contenido');
  const reader=response.body.getReader(), chunks=[];
  let size=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done) break;
      size+=value.byteLength;
      if(size>LIMIT) throw new Error('Respuesta demasiado grande');
      chunks.push(value);
    }
    return {status:response.status,body:JSON.parse(Buffer.concat(chunks).toString('utf8'))};
  } finally { await reader.cancel(); }
}
function genreIds(entity) {
  const claims=entity.claims.P136;
  if (claims === undefined) return [];
  if (!Array.isArray(claims)) return [];
  const ids=[...new Set(claims.filter(c=>c?.rank!=='deprecated').map(c=>c?.mainsnak?.datavalue?.value?.id))];
  return ids.length<=2 && ids.every(validQid) ? ids.sort() : [];
}

// Cache-only is the default. One writer, single sequential transport, no automatic retries.
async function acquireMetadata({ appearances, directory, manifest, reviewedOn, cacheFile, fetchEnabled=false,
  userAgent='', maxRequests=MAX_REQUESTS, transport=request, now=Date.now, pause=sleep }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reviewedOn??'') || !Array.isArray(manifest) || manifest.length>61 ||
      !Number.isInteger(maxRequests) || maxRequests<1 || maxRequests>MAX_REQUESTS ||
      (fetchEnabled && (!userAgent.startsWith('AgendaFest/') || !/(https:\/\/|@)/.test(userAgent)))) throw new Error('Configuración de adquisición no válida');
  const selected=new Map();
  for (const entry of manifest) {
    const matches=appearances.filter(a=>a.edition==='copenhell-2027'&&a.url===entry?.url);
    if (matches.length!==1 || selected.has(entry.url) || typeof entry.html!=='string' || Buffer.byteLength(entry.html)>LIMIT ||
        (entry.identifiers!==undefined && (!record(entry.identifiers)||Object.keys(entry.identifiers).some(k=>!providers.includes(k)))) || Object.hasOwn(entry,'openMetadata')) throw new Error('Manifiesto de adquisición no válido');
    const ids=Object.entries(entry.identifiers??{}).map(([p,id])=>keyFor(p,id));
    selected.set(entry.url,{appearance:matches[0],entry,ids});
  }
  // Acquire the lock before loading the cache to avoid concurrent writer races.
  let lock;
  const lockPath=cacheFile+'.lock';
  if(fetchEnabled) {
    await fs.mkdir(path.dirname(cacheFile),{recursive:true});
    try { lock=await fs.open(lockPath,'wx',0o600); }
    catch (error) { if(error.code==='EEXIST') throw new Error('Otra adquisición en curso o bloqueo de una ejecución interrumpida'); throw error; }
  }
  try {
    const cache=await loadCache(cacheFile);
    cache.discoveries??={};
    if (cache.lastRequestAt>now()) throw new Error('Reloj anterior al último intento; no se realizan consultas');
    const metrics={requests:0, cacheHits:0, negativeHits:0, deferred:0, failures:0, bytes:0};
    const results=[];
    let nextAt=cache.lastRequestAt+INTERVAL;
    async function get(key,discovery=null) {
      const [provider,id]=key.split(':');
      const table=discovery?cache.discoveries:cache.entries;
      const existing=own(table,key), at=now();
      if(existing && existing.fetchedAt<=at && at<existing.expiresAt) {
        metrics[existing.state==='success'?'cacheHits':'negativeHits']++;
        return {...existing,from:'cache'};
      }
      if (!fetchEnabled || metrics.requests>=maxRequests || (cache.cooldowns[provider]??0)>at) {
        metrics.deferred++;
        return {state:'deferred',reason:!fetchEnabled?'cache-only':metrics.requests>=maxRequests?'budget':'provider-cooldown'};
      }
      await pause(Math.max(0,nextAt-now()));
      metrics.requests++;
      cache.lastRequestAt=now();
      // Record the attempt before transport, even if the process is interrupted.
      await saveCache(cacheFile,cache,now());
      let result;
      try {
        result=await transport(discovery?discovery.url:sourceUrl(provider,id),userAgent);
        if(result.status>=200&&result.status<300) {
          const value=discovery?{ids:discovery.extract(result.body)}:extract(provider,id,result.body);
          const size=Buffer.byteLength(JSON.stringify(value));
          if(size>LIMIT) throw new Error('Respuesta demasiado grande');
          metrics.bytes+=size;
          const timestamp=now();
          table[key]=discovery&&!value.ids.length?{state:'absent',fetchedAt:timestamp,expiresAt:timestamp+policy.absent}:{state:'success',value,fetchedAt:timestamp,expiresAt:timestamp+policy.success};
        } else if(result.status===404&&(!discovery||provider==='musicbrainz')) {
          const timestamp=now();
          table[key]={state:'absent',fetchedAt:timestamp,expiresAt:timestamp+policy.absent};
        } else throw new Error('HTTP '+result.status);
      } catch {
        const timestamp=now();
        const blocked=[401,403,429].includes(result?.status);
        cache.cooldowns[provider]=Math.max(timestamp+(blocked?policy.blocked:policy.transient),retryAfter(result?.retryAfter,timestamp));
        metrics.failures++;
        await saveCache(cacheFile,cache,timestamp);
        return {state:'unavailable',reason:blocked?'provider-blocked':'provider-error',retryAt:cache.cooldowns[provider]};
      } finally { nextAt=now()+INTERVAL; }
      await saveCache(cacheFile,cache,now());
      return {...table[key],from:'network'};
    }

    for(const {appearance,entry,ids} of selected.values()) {
      const observation=await readCopenhellProfile(appearance,entry.html);
      const gate=await reviewOpenMetadata({appearance,directory,observation,reviewedOn,eligibilityOnly:true});
      const fixture={url:entry.url,html:entry.html};
      const status={url:entry.url,state:gate.state,reason:gate.reason,queries:[]};
      const responses={}, labels={};
      const lookup=async key=>{
        const item=await get(key);
        const {value,...metadata}=item;
        status.queries.push({key,...metadata});
        return item;
      };
      if(gate.state==='eligible') {
        let complete=true;
        const automaticallyDiscover=ids.length===0;
        const resolvedIds=[...ids];
        if(automaticallyDiscover) {
          status.discovery=[];
          for(const provider of providers) {
            const query=discoveryQuery(provider,gate.anchors);
            if(!query) {status.discovery.push({provider,state:'unsupported-anchors'}); continue;}
            const result=await get(query.key,query);
            const {value,...metadata}=result;
            const candidates=value?.ids??[];
            const state=result.state==='success'?(candidates.length===1?'candidate':'ambiguous'):result.state;
            status.discovery.push({provider,...metadata,state,candidates});
            if(state==='candidate') resolvedIds.push(keyFor(provider,candidates[0]));
            else if(state!=='absent') complete=false;
          }
        }
        for(const key of resolvedIds.sort()) {
          const result=await lookup(key);
          const provider=key.split(':')[0];
          if (result.state!=='success') {complete=false;continue;}
          responses[provider]=[result.value];
          // Avoid additional entity lookups unless the first provider response corroborates this band.
          const single=await reviewOpenMetadata({appearance,directory,observation,reviewedOn,responses:{[provider]:[result.value]}});
          if(automaticallyDiscover&&single.state!=='reviewed') {complete=false;status.reason=single.reason;}
          if(provider==='wikidata' && single.state==='reviewed') for(const id of genreIds(result.value)) {
            const label=await lookup(keyFor('wikidata',id));
            if(label.state!=='success') complete=false;
            else labels[id]={id,labels:{en:{value:label.value.labels?.en?.value}}};
          }
        }
        // Never promote partial/failed refreshes to evidence. Keep previous valid cache,
        // but do not use expired responses in the new report.
        if(automaticallyDiscover&&complete&&resolvedIds.length) {
          const check=await reviewOpenMetadata({appearance,directory,observation,reviewedOn,responses:{...responses,wikidataLabels:labels}});
          if(check.state!=='reviewed') {complete=false;status.reason=check.reason;}
          else status.discoveredIdentifiers=Object.fromEntries(resolvedIds.map(key=>key.split(':')));
        }
        if(complete&&resolvedIds.length) {
          responses.wikidataLabels=labels;
          fixture.openMetadata=responses;
          status.state='ready-for-review';
        } else status.state=complete?'no-identifiers':'incomplete';
      }
      results.push({fixture,status});
    }
    return {mode:'proposal-only',metrics,manifest:results.map(r=>r.fixture),status:results.map(r=>r.status)};
  } finally {
    if(lock) { await lock.close(); await fs.rm(lockPath,{force:true}); }
  }
}
module.exports={acquireMetadata,sourceUrl,loadCache,MAX_REQUESTS,policy};
