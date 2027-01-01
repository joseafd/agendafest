import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { accessSync, constants } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readProjectFile = (filePath) => readFile(path.join(root, filePath), 'utf8');

test('el manifiesto PWA es válido y todos sus iconos existen', async () => {
  const manifest = JSON.parse(await readProjectFile('public/manifest.json'));

  assert.equal(manifest.name, 'AgendaFest - Portal de Conciertos');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.match(manifest.theme_color, /^#[0-9a-f]{6}$/i);
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length > 0);

  for (const icon of manifest.icons) {
    assert.ok(icon.src, 'Cada icono debe declarar src');
    assert.ok(icon.sizes, `El icono ${icon.src} debe declarar sizes`);
    accessSync(path.join(root, 'public', icon.src), constants.R_OK);
  }
});

test('el documento enlaza el manifiesto y registra el Service Worker una sola vez', async () => {
  const [html, main] = await Promise.all([
    readProjectFile('index.html'),
    readProjectFile('src/main.tsx'),
  ]);

  assert.match(html, /rel="manifest"\s+href="\.\/manifest\.json"/);
  assert.doesNotMatch(html, /serviceWorker\.register/);
  assert.equal((main.match(/serviceWorker\.register/g) || []).length, 1);
});

test('los recursos esenciales precargados por el Service Worker existen', async () => {
  const serviceWorker = await readProjectFile('public/sw.js');
  const precacheBlock = serviceWorker.match(/const PRECACHE_ASSETS = \[([\s\S]*?)\];/);

  assert.ok(precacheBlock, 'No se encontró PRECACHE_ASSETS');
  const assets = [...precacheBlock[1].matchAll(/['"]\.\/([^'"]+)['"]/g)]
    .map((match) => match[1])
    .filter(Boolean);

  for (const asset of assets) {
    const sourcePath = asset === 'index.html'
      ? path.join(root, asset)
      : path.join(root, 'public', asset);
    accessSync(sourcePath, constants.R_OK);
  }
});

test('el Service Worker deja al navegador las peticiones del vídeo', async () => {
  const handlers = {};
  const scope = 'https://example.test/agenda/';
  runInNewContext(await readProjectFile('public/sw.js'), {
    URL,
    self: { registration: { scope }, addEventListener: (event, handler) => { handlers[event] = handler; } },
  });
  handlers.fetch({
    request: { url: scope + 'assets/resu-2027-hero-example.mp4', method: 'GET', destination: 'video', headers: new Headers({ Range: 'bytes=0-1' }) },
    respondWith: () => assert.fail('El vídeo debe conservar la respuesta parcial del servidor'),
  });
});

test('las miniaturas de artista pesan como máximo 30 KB y no se precargan', async () => {
  const dir = path.join(root, 'public/images/artist-thumbnails');
  const index = JSON.parse(await readProjectFile('src/data/catalogArtistPhotos.json'));
  const worker = await readProjectFile('public/sw.js');
  const files = await readdir(dir).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  assert.deepEqual(files.sort(), [...new Set(index.map(photo => photo.file))].sort());
  for (const photo of index) {
    const { file } = photo;
    assert.match(file, /^[a-z0-9-]+-v\d+\.jpg$/);
    assert.equal(photo.presentation, 'crop-and-overlay-without-credit');
    assert.ok(photo.permissionReference.trim());
    assert.equal(new URL(photo.source).protocol, 'https:');
    assert.ok((await stat(path.join(dir, file))).size <= 30_000, `${file} supera 30 KB`);
    assert.ok(!worker.includes(file), `${file} no debe precargarse`);
  }
});

test('la caché de miniaturas no vuelve a pedir una foto y conserva como máximo 48', async () => {
  const entries = new Map();
  const handlers = {};
  const scope = 'https://example.test/agenda/';
  let fetchCalls = 0;
  const networkResponse = { ok: true, clone() { return this; } };
  runInNewContext(await readProjectFile('public/sw.js'), {
    URL,
    self: { registration: { scope }, addEventListener: (event, handler) => { handlers[event] = handler; } },
    caches: { open: async name => {
      assert.equal(name, 'agendafest-artist-thumbnails-v2');
      return {
        match: async request => entries.get(request.url),
        put: async (request, response) => entries.set(request.url, response),
        keys: async () => [...entries.keys()],
        delete: async key => entries.delete(key),
      };
    } },
    fetch: async () => { fetchCalls++; return networkResponse; },
  });
  const request = async number => {
    let response;
    handlers.fetch({
      request: { url: `${scope}images/artist-thumbnails/artista-${number}-v1.jpg`, method: 'GET' },
      respondWith: value => { response = value; },
    });
    assert.ok(response);
    return response;
  };
  for (let n = 0; n < 50; n++) await request(n);
  assert.equal(entries.size, 48);
  assert.equal(await request(49), networkResponse);
  assert.equal(fetchCalls, 50);
  await request(0);
  assert.equal(fetchCalls, 51);
  assert.equal(entries.size, 48);
});

test('Web Push muestra el aviso y solo abre el ámbito de AgendaFest', async () => {
  const handlers = {};
  const scope = 'https://agendafest.app/';
  let title, options, task, opened;
  const self = {registration: {scope, showNotification: async (t,o) => { title=t; options=o; }},
    clients:{matchAll:async()=>[],openWindow:async url=>{opened=url;}},
    addEventListener:(name,fn)=>{handlers[name]=fn;}};
  runInNewContext(await readProjectFile('public/sw.js'),{self,URL});
  const waitUntil = promise => { task=promise; };
  handlers.push({waitUntil,data:{json:()=>({band:'Prueba',detail:'12:00 · Main',lang:'es',tag:'a'.repeat(32),url:'https://example.org'})}});
  await task;
  assert.equal(title,'Empieza pronto · Prueba');
  assert.equal(options.body,'12:00 · Main');
  handlers.notificationclick({waitUntil,notification:{close(){}}});
  await task;
  assert.equal(opened,scope);
});

test('una respuesta HTML con estado 200 en lugar de un módulo no activa la nueva caché',async()=>{
 const handlers={},scope='https://example.test/agenda/';
 const entry={file:'./start-test.html',assets:['./assets/a.js'],integrity:{'./assets/a.js':'sha256-test'}};
 const worker=(await readProjectFile('public/sw.js')).replace('/* ENTRY */ null',JSON.stringify(entry))
   .replace('/* CORE */ []',JSON.stringify(entry.assets));
 const stored=new Map();
 let active=false,broken=true,install;
 runInNewContext(worker,{
   URL,self:{registration:{scope},addEventListener:(name,fn)=>{handlers[name]=fn;},skipWaiting:()=>{active=true;}},
   caches:{open:async()=>({put:async(k,v)=>stored.set(k,v)})},
   fetch:async(url,options)=>{
     if(url.endsWith('.js')){
       assert.equal(options.cache,'no-store');
       assert.equal(options.integrity,entry.integrity['./assets/a.js']);
       return new Response(broken?'<html>':'export default 1',{headers:{'content-type':broken?'text/html':'text/javascript; charset=utf-8'}});
     }
     return new Response(url.endsWith('.html')?'<script src="./assets/a.js"></script>':'ok');
   }
 });
 const run=()=>{handlers.install({waitUntil:p=>{install=p;}});return install;};
 await assert.rejects(run(),/Invalid public asset/);
 assert.equal(active,false);
 assert.equal(stored.has(scope),false);
 broken=false;
 await run();
 assert.equal(active,true);
 assert.equal(await stored.get(scope+'assets/a.js').text(),'export default 1');
 assert.equal(await stored.get(scope).text(),await stored.get(scope+'index.html').text());
});

test('la recuperación de arranque solo reintenta una vez y conserva enlaces de acceso y modo offline',async()=>{
 const html=await readProjectFile('index.html');
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 for(const [suffix,online,connected,expected] of [['',true,true,1],['?af_reload=1',true,true,0],['#amigo=123',true,true,0],['?code=abc',true,true,0],['',false,true,0],['',true,false,0]]){
   const panel={isConnected:connected,hidden:true};
   const redirects=[];
   let timeout;
   runInNewContext(script,{URL,navigator:{onLine:online},location:{href:'https://example.test/agenda/'+suffix,replace:url=>redirects.push(url)},
     document:{getElementById:()=>panel},window:{addEventListener:()=>{}},setTimeout:fn=>{timeout=fn;}});
   timeout();timeout();
   assert.equal(redirects.length,expected);
   assert.equal(panel.hidden,!connected);
   if(expected)assert.match(redirects[0],/^https:\/\/example.test\/agenda\/\?af_reload=\d+$/);
 }
});
