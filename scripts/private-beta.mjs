// Rehearse a device build. No upload, provisioning or credentials in the build.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
const [os,number,...extra]=process.argv.slice(2);
assert.ok(['android','ios'].includes(os) && /^[1-9]\d{0,8}$/.test(number) && Number(number)>(os==='android'?8:6),
  'Uso: node scripts/private-beta.mjs android|ios NUMERO (entero mayor que 8 en Android o 6 en iOS)');
const win=process.platform==='win32';
const run=(bin,args,cwd=root)=>execFileSync(bin,args,{cwd,stdio:'inherit',windowsHide:true});
if(os==='ios') assert.equal(process.platform,'darwin');
const rehearsal=extra.length===1 && extra[0]==='--rehearse';
const sign=extra.length===3 && extra[0]==='--sign';
assert.ok(!extra.length || (os==='android' && (sign || rehearsal)));
if(sign){
  assert.ok(!process.env.CI && process.stdin.isTTY,'Firma estable solo en terminal local');
  assert.match(extra[2],/^[a-fA-F0-9]{64}$/);
  const rel=relative(await realpath(root),await realpath(extra[1]));
  assert.ok(isAbsolute(rel) || /^\.\.[\\/]/.test(rel),'El almacén debe estar fuera del proyecto');
}
if(rehearsal) assert.equal(process.env.GITHUB_ACTIONS,'true');
const before=new Set(await readdir(root));
run(process.execPath,['scripts/'+os+'-test.mjs','--prepare']);
const stages=(await readdir(root)).filter(x=>!before.has(x)&&x.startsWith('.af-'+os+'-'));
assert.equal(stages.length,1);
const stage=join(root,stages[0]);
async function replace(file,re,value,count){
  const source=await readFile(file,'utf8');
  assert.equal(source.match(re)?.length,count);
  await writeFile(file,source.replace(re,value));
}
if(os==='ios'){
  const app=join(stage,'ios/App');
  const project=join(app,'App.xcodeproj');
  assert.ok(!(await readFile(join(app,'App/AppDelegate.swift'),'utf8')).includes('func probe('));
  await replace(join(project,'project.pbxproj'),/CURRENT_PROJECT_VERSION = \d+;/g,'CURRENT_PROJECT_VERSION = '+number+';',2);
  const archive=join(stage,'AgendaFest.xcarchive');
  run('xcodebuild',['-project',project,'-scheme','App','-configuration','Release',
    '-destination','generic/platform=iOS','-archivePath',archive,'-derivedDataPath',join(stage,'DerivedData'),
    'CODE_SIGNING_ALLOWED=NO','archive']);
  const plist=join(archive,'Products/Applications/App.app/Info.plist');
  for(const [key,value] of Object.entries({CFBundleShortVersionString:'0.2.3',CFBundleVersion:number,CFBundleIdentifier:'com.agendafest.app.piloto',DTPlatformName:'iphoneos'})){
    assert.equal(execFileSync('plutil',['-extract',key,'raw','-o','-',plist],{encoding:'utf8'}).trim(),value);
  }
  console.log('Archivo iPhoneOS Release verificado sin firma de distribución:',archive);
} else {
  const android=join(stage,'android');
  await replace(join(android,'app/build.gradle'),/versionCode \d+/g,'versionCode '+number,1);
  const tools=join(process.env.ANDROID_HOME,'build-tools/36.0.0');
  if(win) run('cmd.exe',['/d','/c','gradlew.bat','--no-daemon',':app:assembleRelease'],android);
  else run('sh',['gradlew','--no-daemon',':app:assembleRelease'],android);
  const unsigned=join(android,'app/build/outputs/apk/release/app-release-unsigned.apk');
  const aligned=join(stage,'aligned.apk');
  run(join(tools,'zipalign'+(win?'.exe':'')),['-P','16','-f','4',unsigned,aligned]);
  const info=execFileSync(join(tools,'aapt'+(win?'.exe':'')),['dump','badging',aligned],{encoding:'utf8'});
  assert.ok(info.includes("package: name='com.agendafest.app.piloto' versionCode='"+number+"' versionName='0.2.4-piloto'"));
  assert.ok(!info.includes('application-debuggable'));
  console.log('Release sin depuración, alineada y sin firmar:',aligned);
  if(sign || rehearsal){
    const jar=['-jar',join(tools,'lib/apksigner.jar')];
    const args=rehearsal?['--ks',join(process.env.RUNNER_TEMP,'rehearsal.p12'),'--ks-pass','env:REHEARSAL_PASSWORD']:['--ks',resolve(extra[1])];
    const apk=join(stage,'candidate.apk');
    run('java',[...jar,'sign',...args,'--ks-key-alias','agendafest','--out',apk,aligned]);
    const report=execFileSync('java',[...jar,'verify','--verbose','--print-certs',apk],{encoding:'utf8'});
    const certs=[...report.matchAll(/^Signer #\d+ certificate SHA-256 digest: ([a-f0-9]{64})$/gmi)];
    assert.equal(certs.length,1);
    assert.ok(report.includes('Verified using v2 scheme (APK Signature Scheme v2): true'));
    if(sign) assert.equal(certs[0][1].toLowerCase(),extra[2].toLowerCase(),'Certificado inesperado. No distribuir');
    const digest=createHash('sha256').update(await readFile(apk)).digest('hex');
    await writeFile(apk+'.sha256',digest+'  candidate.apk\n');
    console.log(rehearsal?'Ensayo de firma temporal correcto':'Firma estable contrastada',digest);
  }
}
