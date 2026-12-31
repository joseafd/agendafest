import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { runInNewContext } from 'node:vm';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/',import.meta.url));
const html = await readFile(join(dist,'index.html'),'utf8');
const entries = [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.(?:js|css))"/g)].map(m=>m[1]);

test('inventario de Pages y peso de arranque', async () => {
  const groups = {}, large = [];
  let files = 0, bytes = 0, largest = {size:0};
  for (const name of await readdir(dist,{recursive:true})) {
    const info = await stat(join(dist,name));
    if (!info.isFile()) continue;
    const size = info.size;
    files++;
    bytes += size;
    const ext = extname(name).toLowerCase();
    const type = /\.(webp|jpeg|jpg|gif|png|avif|svg|ico)$/.test(ext) ? 'images'
      : /\.(mp4|mov|webm)$/.test(ext) ? 'video' : ['.js','.css','.json'].includes(ext) ? ext : 'other';
    const group = groups[type] ??= {count:0,bytes:0,max:0};
    group.count++;
    group.bytes += size;
    group.max = Math.max(group.max,size);
    if (size > largest.size) largest = {name,size};
    if (size > 25*1024**2) large.push(name);
  }
  assert.ok(entries.some(name=>name.endsWith('.js')));
  const initial = await Promise.all(['index.html',...new Set(entries)].map(async name=>{
    const data = await readFile(join(dist,name));
    return {name, bytes:data.length,gzip:gzipSync(data).length};
  }));
  console.log('AF_PAGES',JSON.stringify({files,bytes,largest,groups,large,initial}));
  assert.ok(files > 0);
  // Report suitability independently from the existing GitHub Pages deployment.
  console.log('AF_FREE_FITS',files<=20000 && !large.length);
});

test('apertura sin cobertura tras una visita y recursos sin visitar',async ()=>{
  const scope='https://trial.invalid/';
  const handlers={}, cache=new Map();
  let connected=true;
  const url=r=>new URL(r.url??r,scope);
  const fetch=async r=>{
    if(!connected) throw Error('offline');
    return new Response(await readFile(join(dist,url(r).pathname.slice(1)||'index.html')));
  };
  const bucket={
    match:async r=>cache.get(url(r).href)?.clone(),
    put:async(r,v)=>{cache.set(url(r).href,v.clone());},
    addAll:async paths=>{for(const r of paths) await bucket.put(r,await fetch(r));},
  };
  const self={registration:{scope},skipWaiting(){},addEventListener:(k,cb)=>{handlers[k]=cb;}};
  runInNewContext(await readFile(join(dist,'sw.js'),'utf8'),{
    self, URL, Response,fetch,caches:{open:async()=>bucket,match:bucket.match},
  });
  let ready;
  handlers.install({waitUntil:p=>{ready=p;}});
  await ready;
  const request=(path,destination='')=>{
    let result;
    handlers.fetch({request:{url:url(path).href,method:'GET',destination},respondWith:p=>{result=p;}});
    return result;
  };
  const missing=entries.filter(name=>!cache.has(url(name).href));
  for(const name of entries) await request(name);
  connected=false;
  assert.equal(await (await request('./')).text(),html);
  for(const name of entries) assert.equal(await (await request(name)).text(),await readFile(join(dist,name),'utf8'));
  assert.equal(request('hero.mp4','video'),undefined);
  assert.equal((await request('images/unseen.jpg')).status,503);
  console.log('AF_OFFLINE',JSON.stringify({notPrecached:missing.length,warm:entries.length,unseenImage:503,video:'browser'}));
});
