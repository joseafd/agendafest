process.env.NODE_ENV = 'test';
process.env.PORT = 3041;
process.env.AI_PROVIDER = 'mock';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const {
  detectImage,
  publicResource,
  storeTemporaryResource,
  applyResourceNamesToEdition,
  mergeScheduleImages,
  commitTemporaryResources,
  rollbackResourceCommit,
  finalizeResourceCommit,
  cleanupImportResources
} = require('../resources');
const draftRoot = fs.mkdtempSync(path.join(require('os').tmpdir(), 'af-progress-'));
process.env.AF_TEST_ADVANCES = draftRoot;
const { server, getPairingCode } = require('../server');

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

function request({ path: requestPath, method = 'GET', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port: 3041, path: requestPath, method, headers }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve({ res, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function run() {
  let tests = 0;
  let passed = 0;
  async function test(name, fn) {
    tests++;
    try {
      await fn();
      passed++;
      console.log(`🟢 TEST ${tests} PASADO: ${name}`);
    } catch (error) {
      console.error(`🔴 TEST ${tests} FALLADO: ${name}`);
      console.error(error);
    }
  }

  await test('valida la firma real y no confía solo en extensión o MIME', () => {
    assert.deepStrictEqual(detectImage(PNG_1X1), { extension: 'png', mimeType: 'image/png' });
    assert.strictEqual(detectImage(Buffer.from('<svg><script>alert(1)</script></svg>')), null);
    assert.throws(() => storeTemporaryResource({
      importId: 'IMP-12345678', type: 'logo', originalName: 'logo.jpg',
      declaredMimeType: 'image/jpeg', buffer: PNG_1X1, existingResources: []
    }), /no coincide/);
  });

  await test('normaliza nombres, sustituye recursos únicos y no expone rutas temporales', () => {
    const importId = 'IMP-RESOURCE-UNIT-1';
    let resources = storeTemporaryResource({
      importId, type: 'cartel', originalName: '../../cartel inicial.png',
      declaredMimeType: 'image/png', buffer: PNG_1X1, existingResources: []
    });
    const firstPath = resources[0].tempPath;
    resources = storeTemporaryResource({
      importId, type: 'cartel', originalName: 'cartel definitivo.png',
      declaredMimeType: 'image/png', buffer: PNG_1X1, existingResources: resources
    });
    assert.strictEqual(resources.length, 1);
    assert.strictEqual(resources[0].originalName, 'cartel definitivo.png');
    assert.strictEqual(fs.existsSync(firstPath), false);
    assert.strictEqual(Object.hasOwn(publicResource(resources[0]), 'tempPath'), false);
    cleanupImportResources(importId, resources);
  });

  await test('asigna nombres deterministas y prioriza horarios adjuntos para Gemini', () => {
    const importId = 'IMP-RESOURCE-UNIT-2';
    let resources = storeTemporaryResource({
      importId, type: 'horario', originalName: 'viernes.png',
      declaredMimeType: 'image/png', buffer: PNG_1X1, existingResources: []
    });
    resources = storeTemporaryResource({
      importId, type: 'horario', originalName: 'sabado.png',
      declaredMimeType: 'image/png', buffer: PNG_1X1, existingResources: resources
    });
    const edition = { festivalId: 'Festival Prueba', year: 2027 };
    resources = applyResourceNamesToEdition(edition, resources);
    assert.deepStrictEqual(edition.horarios, [
      'horariosfestivalprueba2027-01.png',
      'horariosfestivalprueba2027-02.png'
    ]);
    const images = mergeScheduleImages(resources, [{ url: 'https://example.com/web.png', mimeType: 'image/png', data: PNG_1X1.toString('base64') }]);
    assert.strictEqual(images[0].source, 'uploaded-schedule');
    assert.strictEqual(images[1].source, 'uploaded-schedule');
    assert.strictEqual(images[2].url, 'https://example.com/web.png');
    cleanupImportResources(importId, resources);
  });

  await test('revierte un recurso confirmado si la operación posterior falla', () => {
    const importId = 'IMP-RESOURCE-ROLLBACK';
    let resources = storeTemporaryResource({
      importId, type: 'mapa', originalName: 'mapa.png',
      declaredMimeType: 'image/png', buffer: PNG_1X1, existingResources: []
    });
    const edition = { festivalId: `prueba-rollback-${Date.now()}`, year: 2027 };
    resources = applyResourceNamesToEdition(edition, resources);
    const destination = path.join(__dirname, '..', '..', 'Recursos', resources[0].plannedName);
    const handle = commitTemporaryResources(resources, edition);
    assert.strictEqual(fs.existsSync(destination), true);
    rollbackResourceCommit(handle);
    assert.strictEqual(fs.existsSync(destination), false);
    finalizeResourceCommit(handle, importId, resources);
  });

  let sessionCookie = '';
  await test('la API autentica, carga, informa y cancela sin revelar rutas locales', async () => {
    const login = await request({
      path: '/api/login-pairing', method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: Buffer.from(JSON.stringify({ code: getPairingCode() }))
    });
    assert.strictEqual(login.res.statusCode, 200);
    sessionCookie = login.res.headers['set-cookie'][0].split(';')[0];
    const init = await request({
      path: '/api/import/init', method: 'POST',
      headers: { Cookie: sessionCookie, 'Content-Type': 'application/json' },
      body: Buffer.from(JSON.stringify({
        url: 'https://example.com/festival',
        aftermovieUrl: 'https://youtu.be/dQw4w9WgXcQ?t=3'
      }))
    });
    assert.strictEqual(init.res.statusCode, 200);
    const importId = JSON.parse(init.body).importId;
    const upload = await request({
      path: `/api/import/resources?importId=${encodeURIComponent(importId)}&type=cartel`, method: 'POST',
      headers: {
        Cookie: sessionCookie,
        'Content-Type': 'image/png',
        'Content-Length': PNG_1X1.length,
        'X-File-Name': encodeURIComponent('../cartel.png')
      },
      body: PNG_1X1
    });
    assert.strictEqual(upload.res.statusCode, 200);
    const status = await request({ path: `/api/import/status/${importId}`, headers: { Cookie: sessionCookie } });
    const statusBody = JSON.parse(status.body);
    assert.strictEqual(statusBody.resources[0].originalName, 'cartel.png');
    assert.strictEqual(statusBody.aftermovieUrl, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.strictEqual(JSON.stringify(statusBody).includes('tempPath'), false);

    const invalidAftermovie = await request({
      path: '/api/import/init', method: 'POST',
      headers: { Cookie: sessionCookie, 'Content-Type': 'application/json' },
      body: Buffer.from(JSON.stringify({
        url: 'https://example.com/otro-festival',
        aftermovieUrl: 'https://vimeo.com/123456789'
      }))
    });
    assert.strictEqual(invalidAftermovie.res.statusCode, 400);
    assert.match(JSON.parse(invalidAftermovie.body).error, /YouTube/);
    const cancel = await request({
      path: '/api/import/cancel', method: 'POST',
      headers: { Cookie: sessionCookie, 'Content-Type': 'application/json' },
      body: Buffer.from(JSON.stringify({ importId }))
    });
    assert.strictEqual(cancel.res.statusCode, 200);
  });

  await test('alta progresiva con revisión, reanudación, fechas reales y comparación final', async () => {
    async function post(action, data, status = 200) {
      const result = await request({path:'/api/import/' + action, method:'POST',
        headers:{ Cookie:sessionCookie, 'Content-Type':'application/json' }, body:Buffer.from(JSON.stringify(data))});
      assert.equal(result.res.statusCode, status, result.body.slice(0,200));
      return JSON.parse(result.body);
    }
    const url = 'https://instagram.com/p/ABC/';
    const open = async draft => {
      const {importId} = await post('init',{url});
      await post('process',{importId,manual:true,draft});
      return importId;
    };
    const { importId:first } = await post('init',{url});
    const upload = await request({path:'/api/import/resources?importId=' + first + '&type=cartel',method:'POST',
      headers:{Cookie:sessionCookie,'Content-Type':'image/png','X-File-Name':'anuncio.png'},body:PNG_1X1});
    assert.equal(upload.res.statusCode,200);
    await post('process',{importId:first,manual:true});
    const edition = {name:'Festival Prueba 2027',year:2027};
    const publicFile = path.join(draftRoot,'announcements.json');
    fs.writeFileSync(publicFile,'[]');
    const announcement = await post('advance',{importId:first,edition,lineup:[]});
    assert.equal(fs.readFileSync(publicFile,'utf8'),'[]');
    await post('announcement',{importId:first,revision:1},409);
    await post('announcement',{importId:first,revision:1,reviewed:true});
    const initial = JSON.parse(fs.readFileSync(publicFile,'utf8'))[0];
    assert.equal(initial.startDate,'');
    assert.equal(initial.artists.length,0);
    assert.ok(!JSON.stringify(initial).includes('anuncio.png'));
    assert.ok(announcement.result.pending.includes('bandas'));
    assert.equal(announcement.result.edition.id,'festival-prueba-2027');
    await post('cancel',{importId:first});
    const importId = await open(announcement.draft);
    const stale = await open(announcement.draft);
    const act = {artistName:'Banda de prueba'};
    const poster = await post('advance',{importId,edition,lineup:[act]});
    assert.equal(poster.draft.id, announcement.draft.id);
    assert.equal(poster.resources[0].originalName,'anuncio.png');
    assert.equal(poster.resources[0].sha256,announcement.resources[0].sha256);
    assert.equal(poster.resources[0].tempPath,undefined);
    await post('advance',{importId:stale,edition,lineup:[]},400);
    await post('preview',{importId,lineup:[act]},400);
    await post('save',{importId,lineup:[act]},400);
    Object.assign(edition,{startDate:'2027-07-12',endDate:'2027-07-14',location:'Avilés, España',timezone:'Europe/Madrid'});
    await post('advance',{importId,edition:{...edition,year:2028},lineup:[]},400);
    for (const day of ['2027-07-11','2027-02-30']) await post('advance',{importId,edition,lineup:[{...act,day}]},400);
    act.day = edition.startDate;
    const days = await post('advance',{importId,edition,lineup:[act]});
    assert.deepEqual(days.result.pending,['escenarios (1)','horarios (1)']);
    Object.assign(act,{stage:'Principal',startTime:'23:30',endTime:'01:00'});
    const complete = await post('advance',{importId,edition,lineup:[act]});
    assert.deepEqual(complete.result.pending,[]);
    await post('announcement',{importId,revision:poster.draft.revision,reviewed:true},409);
    await post('announcement',{importId,revision:complete.draft.revision,reviewed:true});
    const updated = JSON.parse(fs.readFileSync(publicFile,'utf8'));
    assert.equal(updated.length,1);
    assert.equal(updated[0].id,initial.id);
    assert.deepEqual(updated[0].artists,[{name:act.artistName,source:url,day:act.day,stage:act.stage}]);
    const check = await post('preview',{importId,lineup:[act]});
    assert.ok(check.preview.previewHash);
    await post('save',{importId,lineup:[act],previewHash:'obsoleto'},400);
    const reopened = require('../progressive').createStore(draftRoot);
    assert.equal(reopened.list().length,1);
    assert.equal(reopened.current(complete.draft).lineup[0].endTime,'01:00');
    for (const id of [importId,stale]) await post('cancel',{importId:id});
  });
  fs.rmSync(draftRoot,{recursive:true,force:true});
  server.close(() => {
    console.log(`\nPruebas de recursos: ${passed} / ${tests} superadas.`);
    process.exit(passed === tests ? 0 : 1);
  });
}

run().catch(error => {
  console.error(error);
  server.close(() => process.exit(1));
});
