// Build an unsigned, offline-first iPhone project without touching an existing Xcode project.
import { build } from 'vite';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
const check=process.argv.includes('--check');
if (!check && process.platform!=='darwin') throw Error('Se necesita macOS. Para validar la estructura usa --check.');
const pkg=JSON.parse(await readFile('package.json','utf8'));
const installed=JSON.parse(await readFile('node_modules/@capacitor/ios/package.json','utf8'));
assert.equal(installed.version,pkg.dependencies['@capacitor/ios'],'Ejecuta npm ci');
const stage=await mkdtemp(join(root,'.af-ios-'));
const www=join(stage,'www');
const app=join(stage,'ios/App');
const native=join(app,'App');
const id='com.agendafest.app.pruebas';
for (const key of Object.keys(process.env)) if (key.startsWith('VITE_')) delete process.env[key];
process.env.CAPACITOR_DISABLE_TELEMETRY='1';
await build({envFile:false,build:{outDir:www}});
await copyFile('package.json',join(stage,'package.json'));
await writeFile(join(stage,'capacitor.config.ts'),[
  "import base from '../capacitor.config';",
  'export default {...base,...'+JSON.stringify({appId:id,appName:'AgendaFest Pruebas',webDir:'www',loggingBehavior:'none'})+'};',
].join('\n'));
execFileSync(process.execPath,[join(root,'node_modules/@capacitor/cli/bin/capacitor'),'add','ios','--packagemanager','SPM'],
  {cwd:stage,stdio:'inherit'});
const project=join(app,'App.xcodeproj');
const pbx=join(project,'project.pbxproj');
const source=await readFile(pbx,'utf8');
assert.ok(source.includes(id));
assert.equal(source.split('MARKETING_VERSION = 1.0;').length,3);
await writeFile(pbx,source.replaceAll('MARKETING_VERSION = 1.0;','MARKETING_VERSION = 0.1.0;')
  .replaceAll('TARGETED_DEVICE_FAMILY = "1,2";','TARGETED_DEVICE_FAMILY = 1;'));
const config=JSON.parse(await readFile(join(native,'capacitor.config.json'),'utf8'));
assert.equal(config.appId,id);
assert.equal(config.server?.url,undefined);
const deps=await readFile(join(app,'CapApp-SPM/Package.swift'),'utf8');
assert.ok(deps.includes('@capacitor/local-notifications'));
const files=(await readdir(www,{recursive:true,withFileTypes:true})).filter(entry=>entry.isFile());
for (const file of files) {
  const path=join(file.parentPath,file.name);
  const bytes=await readFile(path);
  assert.ok(bytes.equals(await readFile(join(native,'public',path.slice(www.length+1)))));
  if (file.name.endsWith('.js')) assert.ok(!/sb_publishable_[a-zA-Z0-9_-]{20,}|sb_secret_/.test(bytes.toString()));
}
const assets=join(native,'Assets.xcassets');
const icon=join(assets,'AppIcon.appiconset/AppIcon-512@2x.png');
const logo=join(www,'favicon.png');
assert.equal((await readFile(logo))[25],2,'Se esperaba PNG RGB sin transparencia');
assert.ok((await readFile(icon)).length);
const splash=join(assets,'Splash.imageset');
for (const file of await readdir(splash)) if (file.endsWith('.png')) await copyFile(logo,join(splash,file));
console.log(files.length,'archivos web y estructura SPM comprobados');
if (!check) {
  execFileSync('/usr/bin/sips',['-z','1024','1024',logo,'--out',icon]);
  const png=await readFile(icon);
  assert.equal(png.readUInt32BE(16),1024);
  assert.equal(png.readUInt32BE(20),1024);
  assert.equal(png[25],2);
  console.log('Proyecto para simulador:',project);
  if (process.argv.includes('--simulator')) {
    execFileSync('xcodebuild',['-project',project,'-scheme','App','-configuration','Debug',
      '-destination','generic/platform=iOS Simulator','-derivedDataPath',join(stage,'DerivedData'),
      'CODE_SIGNING_ALLOWED=NO','build'],{stdio:'inherit'});
  }
}
