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
const id='com.agendafest.app.piloto';
for (const key of Object.keys(process.env)) if (key.startsWith('VITE_')) delete process.env[key];
process.env.CAPACITOR_DISABLE_TELEMETRY='1';
const {define,settings}=await import('./native-pilot.mjs');
await build({envFile:false,define,build:{outDir:www}});
await copyFile('package.json',join(stage,'package.json'));
await writeFile(join(stage,'capacitor.config.ts'),[
  "import base from '../capacitor.config';",
  'export default {...base,...'+JSON.stringify({appId:id,appName:'AgendaFest Piloto',webDir:'www',loggingBehavior:'none'})+'};',
].join('\n'));
execFileSync(process.execPath,[join(root,'node_modules/@capacitor/cli/bin/capacitor'),'add','ios','--packagemanager','SPM'],
  {cwd:stage,stdio:'inherit'});
const project=join(app,'App.xcodeproj');
const pbx=join(project,'project.pbxproj');
const source=await readFile(pbx,'utf8');
assert.ok(source.includes(id));
assert.equal(source.split('MARKETING_VERSION = 1.0;').length,3);
await writeFile(pbx,source.replaceAll('MARKETING_VERSION = 1.0;','MARKETING_VERSION = 0.2.5;')
  .replaceAll('CURRENT_PROJECT_VERSION = 1;','CURRENT_PROJECT_VERSION = 10;')
  .replaceAll('TARGETED_DEVICE_FAMILY = "1,2";','TARGETED_DEVICE_FAMILY = 1;'));
const storyboard=join(native,'Base.lproj/Main.storyboard');
const xml=await readFile(storyboard,'utf8');
const before='customClass="CAPBridgeViewController" customModule="Capacitor"';
assert.ok(xml.includes(before));
await writeFile(storyboard,xml.replace(before,'customClass="AgendaFestController" customModule="App" customModuleProvider="target"'));
const delegate=join(native,'AppDelegate.swift');
let plugin=await readFile('scripts/AgendaFestVault.swift','utf8');
if (process.argv.includes('--smoke')) {
  assert.ok(process.argv.includes('--simulator') && !check && process.env.GITHUB_ACTIONS==='true');
  const js=await readFile('scripts/mobile-smoke.js','utf8');
  const probe=await readFile('scripts/SimulatorProbe.swift','utf8');
  plugin=plugin.replace('super.capacitorDidLoad()', 'super.capacitorDidLoad()\n        probe()');
  plugin+='\n'+probe.replace('__SMOKE__',()=>Buffer.from(js).toString('base64'));
}
await writeFile(delegate,await readFile(delegate,'utf8')+'\n'+plugin);
const config=JSON.parse(await readFile(join(native,'capacitor.config.json'),'utf8'));
assert.equal(config.appId,id);
assert.equal(config.server?.url,undefined);
const deps=await readFile(join(app,'CapApp-SPM/Package.swift'),'utf8');
assert.ok(deps.includes('@capacitor/local-notifications'));
const files=(await readdir(www,{recursive:true,withFileTypes:true})).filter(entry=>entry.isFile());
let bundle='';
for (const file of files) {
  const path=join(file.parentPath,file.name);
  const bytes=await readFile(path);
  assert.ok(bytes.equals(await readFile(join(native,'public',path.slice(www.length+1)))));
  if (file.name.endsWith('.js')) bundle+=bytes.toString();
}
for (const value of [settings.VITE_PILOT_URL,settings.VITE_PILOT_KEY,'af_cuenta','af_eliminar_cuenta','af_amigos','af_social','af_quedadas','AgendaFestVault']) {
  assert.ok(bundle.includes(value),'Faltan componentes de cuentas del piloto');
}
assert.ok(!bundle.includes('sb_secret_'));
assert.ok(!bundle.includes('api.counterapi.dev'));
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
      'CODE_SIGN_IDENTITY=-','build'],{stdio:'inherit'});
  }
}
