// Generate a fresh debug-only project. Never edit an operator's Android Studio project.
import { build } from 'vite';
import { copyFile, mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const installed = JSON.parse(await readFile(join(root,'node_modules/@capacitor/android/package.json'),'utf8'));
const expected = JSON.parse(await readFile(join(root,'package.json'),'utf8')).dependencies['@capacitor/android'];
assert.equal(installed.version,expected,'Ejecuta npm ci antes de preparar Android.');
const stage = await mkdtemp(join(root, '.af-android-'));
const android = join(stage, 'android');
const main = join(android, 'app/src/main');
const www = join(stage, 'www');
const appId = 'com.agendafest.app.pruebas';
const label = 'AgendaFest Pruebas';
const windows = process.platform === 'win32';
function run(command, args, cwd) {
  const result = spawnSync(command, args, {cwd, stdio:'inherit', windowsHide:true});
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(command + ' terminó con error');
}

for (const key of Object.keys(process.env)) if (key.startsWith('VITE_')) delete process.env[key];
process.env.CAPACITOR_DISABLE_TELEMETRY = '1';
await build({envFile:false, build:{outDir:www}});
await copyFile(join(root,'package.json'),join(stage,'package.json'));
await writeFile(join(stage,'capacitor.config.ts'), [
  "import base from '../capacitor.config';",
  'export default {...base, ...' + JSON.stringify({appId,appName:label,webDir:'www'}) + '};',
].join('\n'));
run(process.execPath,[join(root,'node_modules/@capacitor/cli/bin/capacitor'),'add','android'],stage);

async function patch(file, before, after) {
  const source = await readFile(file,'utf8');
  assert.ok(source.includes(before), 'Revisar plantilla de Capacitor en ' + file);
  await writeFile(file, source.replace(before,after));
}
const manifest = join(main,'AndroidManifest.xml');
await patch(manifest,'android:allowBackup="true"','android:allowBackup="false" android:usesCleartextTraffic="false"');
await patch(manifest,'@mipmap/ic_launcher"','@drawable/agendafest"');
await patch(manifest,'@mipmap/ic_launcher_round"','@drawable/agendafest"');
await copyFile(join(www,'favicon.png'),join(main,'res/drawable/agendafest.png'));
await patch(join(main,'res/values/styles.xml'),'<item name="android:background">@drawable/splash</item>',
  '<item name="windowSplashScreenBackground">#075e64</item>\n        <item name="windowSplashScreenAnimatedIcon">@drawable/agendafest</item>');
const gradle = join(android,'app/build.gradle');
await patch(gradle,'versionName "1.0"','versionName "0.1.0-pruebas"');
assert.ok((await readFile(gradle,'utf8')).includes('applicationId "' + appId + '"'));
const assets = join(main,'assets');
const config = JSON.parse(await readFile(join(assets,'capacitor.config.json'),'utf8'));
assert.equal(config.appId,appId);
assert.equal(config.server?.url,undefined);
const plugins = JSON.parse(await readFile(join(assets,'capacitor.plugins.json'),'utf8'));
assert.ok(plugins.some(plugin=>plugin.pkg==='@capacitor/local-notifications'));
const files = (await readdir(www,{recursive:true,withFileTypes:true})).filter(entry=>entry.isFile());
for (const entry of files) {
  const original = join(entry.parentPath,entry.name);
  const target = join(assets,'public',original.slice(www.length+1));
  assert.ok((await readFile(original)).equals(await readFile(target)),original);
}
console.log(files.length, 'archivos web comprobados. Proyecto:', android);
if (!process.argv.includes('--prepare')) {
  if (windows) run('cmd.exe',['/d','/c','gradlew.bat','--no-daemon',':app:assembleDebug'],android);
  else run('sh',['gradlew','--no-daemon',':app:assembleDebug'],android);
  const apk = await readFile(join(android,'app/build/outputs/apk/debug/app-debug.apk'));
  const output = join(root,'android-artifacts');
  const name = 'AgendaFest-0.1.0-pruebas.apk';
  await mkdir(output,{recursive:true});
  await writeFile(join(output,name),apk);
  await writeFile(join(output,name+'.sha256'),createHash('sha256').update(apk).digest('hex')+'  '+name+'\n');
  console.log(join(output,name));
}
