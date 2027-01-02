// Build only. No Cloudflare credentials or database connection required.
import {build} from 'vite';
import {readFile,readdir,unlink,stat,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {settings} from './native-pilot.mjs';

const version='v011';
for(const key of Object.keys(process.env)) if(key.startsWith('VITE_')) delete process.env[key];
const define=Object.fromEntries(Object.entries({...settings,VITE_NATIVE_PILOT:'0'})
  .map(([k,v])=>['import.meta.env.'+k,JSON.stringify(v)]));
await build({envFile:false,define,build:{assetsDir:'assets/'+version}});
await unlink('dist/CNAME');
const headers='/*\n  X-Robots-Tag: noindex, nofollow\n  Referrer-Policy: no-referrer\n';
await writeFile('dist/_headers',headers,{flag:'wx'});
assert.equal(await readFile('dist/_headers','utf8'),headers);
execFileSync(process.execPath,['scripts/offline-build.mjs'],{stdio:'inherit'});
const html=await readFile('dist/index.html','utf8');
const worker=await readFile('dist/sw.js','utf8');
const prefix='assets/'+version+'/';
assert.ok(html.includes('./'+prefix) && worker.includes('./'+prefix));
assert.ok(!worker.includes('__BUILD__') && !worker.includes('__MEDIA_VERSION__'));
let count=0,js='';
for(const item of await readdir('dist',{recursive:true})){
  const name=item.replaceAll('\\','/');
  const info=await stat('dist/'+name);
  if(!info.isFile())continue;
  count++;
  assert.ok(info.size<=25*1024*1024 && !/(^|\/)(CNAME|\.env.*)$|\.(sql|map|apk)$/i.test(name));
  if(name.startsWith('assets/')) assert.ok(name.startsWith(prefix));
  if(/\.(js|css)$/.test(name) && name!=='sw.js') assert.ok(worker.includes('./'+name));
  if(name.endsWith('.js'))js+=await readFile('dist/'+name,'utf8');
}
assert.ok(count>0 && count<=20000);
for(const expected of [settings.VITE_PILOT_URL,settings.VITE_PILOT_KEY,'af_eliminar_cuenta','af_social','af_amigos'])
  assert.ok(js.includes(expected));
assert.ok(!js.includes('sb_secret_') && !js.includes('api.counterapi.dev'));
console.log('AF_PILOT_WEB',version,count,'files');
