import { spawnSync } from 'node:child_process';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Only public, immutable build inputs. Never walk the source tree or the importer's drafts.
const root = fileURLToPath(new URL('../dist/',import.meta.url));
const photos = spawnSync('java',['-Djava.awt.headless=true','-Xmx512m','scripts/ArtistPhotos.java'],
  {cwd:join(root,'..'),stdio:'inherit',windowsHide:true,timeout:120000});
if (photos.status !== 0) console.warn('JDK 17+ no disponible o proceso de fotos incompleto. Se mantienen las imágenes válidas.');
const core = [], media = [], integrity = {};
const mediaHash = createHash('sha256');
const hash = createHash('sha256');
for (const path of (await readdir(root,{recursive:true})).sort()) {
  const name = path.replaceAll('\\','/');
  const badge=/^assets\/.+-(?:logo|wordmark|thumb)-[\w-]+\.(?:webp|png|jpg)$/i.test(name);
  const isCore = badge || /^assets\/.+\.(js|css|woff2?|ttf|json)$/i.test(name);
  const image = /^(assets|images)\/.+\.(jpg|jpeg|webp|avif|gif|png|svg|ico)$/i.test(name);
  if (!isCore && !image && !['index.html','manifest.json','icon.svg','sw.js'].includes(name)) continue;
  const url = './' + name.split('/').map(encodeURIComponent).join('/');
  if (isCore) core.push(url);
  if (image) media.push(url);
  const bytes = await readFile(join(root,path));
  if (isCore) integrity[url] = 'sha256-' + createHash('sha256').update(bytes).digest('base64');
  if (image) mediaHash.update(name).update(bytes);
  hash.update(name).update(bytes);
}
if (!core.some(name=>name.endsWith('.js'))) throw Error('Missing application scripts');
const html = await readFile(join(root,'index.html'),'utf8');
const assets = core.filter(name=>html.includes(name));
if (!assets.some(name=>name.endsWith('.js'))) throw Error('Missing versioned entry');
const file = './start-' + createHash('sha256').update(html).digest('hex').slice(0,20) + '.html';
await writeFile(join(root,file),html);
const worker = await readFile(new URL('../public/sw.js',import.meta.url),'utf8');
await writeFile(join(root,'sw.js'),worker.replace('__BUILD__',hash.digest('hex').slice(0,20))
  .replace('__MEDIA_VERSION__',mediaHash.digest('hex').slice(0,20))
  .replace('/* ENTRY */ null',()=>JSON.stringify({file,assets,integrity}))
  .replace('/* CORE */ []',()=>JSON.stringify(core)).replace('/* MEDIA */ []',()=>JSON.stringify(media)));
console.log('Offline public assets',core.length,'core,',media.length,'optional');
