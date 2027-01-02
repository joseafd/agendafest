import { createHash } from 'node:crypto';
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
  const fetch=async (r,options={})=>{
    if(!connected) throw Error('offline');
    const name = decodeURIComponent(url(r).pathname.slice(1)) || 'index.html';
    if (name==='index.html') return new Response('<html>previous release</html>');
    const bytes=await readFile(join(dist,name));
    const mime={'.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json'};
    if (/^assets\/.+\.(js|css)$/.test(name)) {
      assert.equal(options.integrity,'sha256-'+createHash('sha256').update(bytes).digest('base64'),name);
    }
    return new Response(bytes,{headers:{'content-type':mime[extname(name)]??'application/octet-stream'}});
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
  // A stale HTTP response for the public entry points must never mix releases.
  assert.equal(await (await request('./')).text(),html);
  assert.equal(await (await request('./index.html')).text(),html);
  cache.delete(url('./').href);
  assert.equal(await (await request('./')).text(),html);
  const missing=entries.filter(name=>!cache.has(url(name).href));
  assert.deepEqual(missing,[]);
  assert.ok([...cache.keys()].some(key=>key.endsWith('.js')));
  for(const name of await readdir(join(dist,'assets'))) {
    if (/\.(css|js)$/.test(name)) assert.ok(cache.has(url('./assets/'+name).href),name);
  }
  const photo=(await readdir(join(dist,'images'))).find(name=>name.endsWith('.jpg'));
  assert.ok(photo);
  const image='./images/'+encodeURIComponent(photo)+'?v=3';
  const send=async (action,edition)=>{
    let reply,done;
    handlers.message({data:{type:'af-edition',edition,action,images:[image,'https://else.invalid/private.jpg']},
      ports:[{postMessage:value=>{reply=value;}}],waitUntil:promise=>{done=promise;}});
    await done;
    return reply.status;
  };
  assert.equal(await send('status','2027'),'idle');
  assert.equal(await send('save','2027'),'ready');
  assert.equal(await send('status','2026'),'idle');
  assert.equal(cache.has('https://else.invalid/private.jpg'),false);
  for (const key of ['Authorization','Range']) {
    handlers.fetch({request:{url:url(image).href,method:'GET',headers:new Headers({[key]:'test'})},
      respondWith:()=>assert.fail('Private/range request intercepted')});
  }
  connected=false;
  assert.equal(await send('status','2027'),'ready');
  const badges=(await readdir(join(dist,'assets'))).filter(name=>/-(logo|wordmark|thumb)-[\w-]+\.(webp|png|jpg)$/i.test(name));
  assert.ok(badges.length);
  for(const name of badges) {
    const response=await request('./assets/'+name);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile(join(dist,'assets',name)));
  }
  console.log('AF_OFFLINE_BADGES',badges.length);
  assert.equal((await request(image)).status,200);
  cache.delete(url(image).href);
  assert.equal(await send('status','2027'),'partial');
  assert.equal((await request(image)).status,503);
  assert.equal(await (await request('./')).text(),html);
  for(const name of entries) assert.equal(await (await request(name)).text(),await readFile(join(dist,name),'utf8'));
  assert.equal(request('hero.mp4','video'),undefined);
  assert.equal(request('images/unseen.jpg'),undefined);
  assert.equal(request('https://outside.invalid/assets/session.js'),undefined);
  assert.equal(request('./?code=private'),undefined);
  assert.equal(request('auth/callback'),undefined);
  assert.equal(request('rest/v1/agenda'),undefined);
  assert.equal(request('./images/private.jpg?token=secret'),undefined);
  assert.equal(request('index.html?favs=personal'),undefined);
  console.log('AF_OFFLINE',JSON.stringify({notPrecached:missing.length,warm:entries.length,unlisted:'bypass',video:'browser'}));
});
