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
const appId = 'com.agendafest.app.piloto';
const label = 'AgendaFest Piloto';
const windows = process.platform === 'win32';
function run(command, args, cwd) {
  const result = spawnSync(command, args, {cwd, stdio:'inherit', windowsHide:true});
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(command + ' terminó con error');
}

for (const key of Object.keys(process.env)) if (key.startsWith('VITE_')) delete process.env[key];
process.env.CAPACITOR_DISABLE_TELEMETRY = '1';
const {settings,define}=await import('./native-pilot.mjs');
await build({envFile:false,define,build:{outDir:www}});
await copyFile(join(root,'package.json'),join(stage,'package.json'));
await writeFile(join(stage,'capacitor.config.ts'), [
  "import base from '../capacitor.config';",
  'export default {...base, ...' + JSON.stringify({appId,appName:label,webDir:'www',loggingBehavior:'none',android:{webContentsDebuggingEnabled:false}}) + '};',
].join('\n'));
run(process.execPath,[join(root,'node_modules/@capacitor/cli/bin/capacitor'),'add','android'],stage);

async function patch(file, before, after) {
  const source = await readFile(file,'utf8');
  assert.ok(source.includes(before), 'Revisar plantilla de Capacitor en ' + file);
  await writeFile(file, source.replace(before,after));
}
const java=join(main,'java',...appId.split('.'));
await copyFile(join(root,'scripts/AgendaFestVault.java'),join(java,'AgendaFestVault.java'));
await patch(join(java,'MainActivity.java'),'extends BridgeActivity {}',`extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle state) {
        registerPlugin(AgendaFestVault.class);
        super.onCreate(state);
        network = getSystemService(android.net.ConnectivityManager.class);
        network.registerDefaultNetworkCallback(changes);
        updateNetwork();
    }

    private android.net.ConnectivityManager network;
    private final android.net.ConnectivityManager.NetworkCallback changes =
        new android.net.ConnectivityManager.NetworkCallback() {
            @Override public void onAvailable(android.net.Network n) { runOnUiThread(MainActivity.this::updateNetwork); }
            @Override public void onLost(android.net.Network n) { runOnUiThread(MainActivity.this::updateNetwork); }
        };

    private void updateNetwork() {
        if (network != null && getBridge() != null) {
            getBridge().getWebView().setNetworkAvailable(network.getActiveNetwork() != null);
        }
    }

    @Override public void onDestroy() {
        if (network != null) network.unregisterNetworkCallback(changes);
        network = null;
        super.onDestroy();
    }
}`);
const manifest = join(main,'AndroidManifest.xml');
await patch(manifest,'<uses-permission android:name="android.permission.INTERNET" />',
  '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />');
await patch(manifest,'android:allowBackup="true"','android:allowBackup="false" android:usesCleartextTraffic="false"');
await patch(manifest,'@mipmap/ic_launcher"','@drawable/agendafest"');
await patch(manifest,'@mipmap/ic_launcher_round"','@drawable/agendafest"');
await copyFile(join(www,'favicon.png'),join(main,'res/drawable/agendafest.png'));
await patch(join(main,'res/values/styles.xml'),'<item name="android:background">@drawable/splash</item>',
  '<item name="windowSplashScreenBackground">#075e64</item>\n        <item name="windowSplashScreenAnimatedIcon">@drawable/agendafest</item>');
const gradle = join(android,'app/build.gradle');
await patch(gradle,'versionCode 1','versionCode 10');
await patch(gradle,'versionName "1.0"','versionName "0.2.5-piloto"');
assert.ok((await readFile(gradle,'utf8')).includes('applicationId "' + appId + '"'));
const assets = join(main,'assets');
const config = JSON.parse(await readFile(join(assets,'capacitor.config.json'),'utf8'));
assert.equal(config.appId,appId);
assert.equal(config.server?.url,undefined);
const plugins = JSON.parse(await readFile(join(assets,'capacitor.plugins.json'),'utf8'));
assert.ok(plugins.some(plugin=>plugin.pkg==='@capacitor/local-notifications'));
const files = (await readdir(www,{recursive:true,withFileTypes:true})).filter(entry=>entry.isFile());
let bundle='';
for (const entry of files) {
  const original = join(entry.parentPath,entry.name);
  if (entry.name.endsWith('.js')) bundle+=await readFile(original,'utf8');
  const target = join(assets,'public',original.slice(www.length+1));
  assert.ok((await readFile(original)).equals(await readFile(target)),original);
}
for (const value of [settings.VITE_PILOT_URL,settings.VITE_PILOT_KEY,'af_cuenta','af_eliminar_cuenta','af_amigos','af_social','af_quedadas','AgendaFestVault']) {
  assert.ok(bundle.includes(value),'Faltan componentes de cuentas del piloto');
}
assert.ok(!bundle.includes('sb_secret_'));
assert.ok(!bundle.includes('api.counterapi.dev'));
console.log(files.length, 'archivos web comprobados. Proyecto:', android);
if (!process.argv.includes('--prepare')) {
  if (windows) run('cmd.exe',['/d','/c','gradlew.bat','--no-daemon',':app:assembleDebug'],android);
  else run('sh',['gradlew','--no-daemon',':app:assembleDebug'],android);
  const apk = await readFile(join(android,'app/build/outputs/apk/debug/app-debug.apk'));
  const output = join(root,'android-artifacts');
  const name = 'AgendaFest-0.2.5-piloto.apk';
  await mkdir(output,{recursive:true});
  await writeFile(join(output,name),apk);
  await writeFile(join(output,name+'.sha256'),createHash('sha256').update(apk).digest('hex')+'  '+name+'\n');
  console.log(join(output,name));
}
