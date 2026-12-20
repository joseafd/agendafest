const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { checkRoadburn } = require('../roadburn-pilot');

const existingAct = '<h3><a href="/band/existing/">Existing</a></h3>';
const newAct = '<h3><a href="/band/new-artist/">New Artist</a></h3>';
const announcement = `
  <h2><a href="/new-artist-added/">New Artist added to the line-up</a></h2>
  <h3><a href="/new-artist-added/?from=home#news">New Artist added to the line-up</a></h3>
`;

function sourcePage(content, year = 2027) {
  return async () => ({ statusCode: 200, body: `<p>April 15–18, ${year}</p>${content}` });
}

async function useState(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agendafest-roadburn-'));
  const statePath = path.join(directory, 'roadburn.json');
  t.after(async () => {
    for (const file of [statePath, `${statePath}.next`, `${statePath}.lock`]) {
      await fs.unlink(file).catch(error => {
        if (error.code !== 'ENOENT') throw error;
      });
    }
    await fs.rmdir(directory);
  });
  return statePath;
}

test('guarda una base y detecta altas una sola vez en consultas posteriores', async t => {
  const statePath = await useState(t);
  const check = download => checkRoadburn({ statePath, download });

  const first = await check(sourcePage(existingAct));
  assert.equal(first.baselineCreated, true);
  assert.deepEqual(first.changes, { artists: [], announcements: [] });

  const updatedPage = sourcePage(existingAct + newAct + announcement);
  const updated = await check(updatedPage);
  assert.equal(updated.baselineCreated, false);
  assert.deepEqual(updated.changes.artists.map(entry => entry.title), ['New Artist']);
  assert.equal(updated.changes.announcements.length, 1);
  assert.deepEqual((await check(updatedPage)).changes, { artists: [], announcements: [] });

  await check(sourcePage(existingAct));
  assert.deepEqual((await check(updatedPage)).changes, { artists: [], announcements: [] });
});

test('conserva el estado válido si la fuente falla, cambia de edición o devuelve un cartel vacío', async t => {
  const statePath = await useState(t);
  const check = download => checkRoadburn({ statePath, download });
  await check(sourcePage(existingAct));
  const before = await fs.readFile(statePath, 'utf8');

  await assert.rejects(check(async () => { throw new Error('Sin conexión'); }), /Sin conexión/);
  await assert.rejects(check(sourcePage(existingAct, 2028)), /edición esperada/);
  await assert.rejects(check(sourcePage('')), /cartel reconocible/);
  assert.equal(await fs.readFile(statePath, 'utf8'), before);
  assert.equal((await check(sourcePage(existingAct + newAct))).changes.artists.length, 1);
});

test('recupera un corte de conexión y un HTTP 503 sin duplicar altas', async t => {
  const statePath = await useState(t);
  await checkRoadburn({ statePath, download: sourcePage(existingAct) });
  const delays = [];
  let attempts = 0;
  const result = await checkRoadburn({
    statePath,
    wait: async ms => { delays.push(ms); },
    download: async () => {
      attempts++;
      if (attempts === 1) throw new Error('Error de conexión: socket hang up');
      if (attempts === 2) return { statusCode: 503, body: 'Unavailable' };
      return sourcePage(existingAct + newAct)();
    },
  });
  assert.equal(attempts, 3);
  assert.deepEqual(delays, [1000, 3000]);
  assert.deepEqual(result.changes.artists.map(entry => entry.title), ['New Artist']);
  assert.deepEqual((await checkRoadburn({ statePath, download: sourcePage(existingAct + newAct) })).changes.artists, []);
});

test('limita los reintentos y conserva el último estado ante errores persistentes o no transitorios', async t => {
  const statePath = await useState(t);
  await checkRoadburn({ statePath, download: sourcePage(existingAct) });
  const before = await fs.readFile(statePath, 'utf8');
  let attempts = 0;
  const wait = async () => {};
  await assert.rejects(checkRoadburn({ statePath, wait, download: async () => {
    attempts++;
    throw new Error('Error de conexión: socket hang up');
  } }), /socket hang up/);
  assert.equal(attempts, 3);
  attempts = 0;
  await assert.rejects(checkRoadburn({ statePath, wait, download: async () => {
    attempts++;
    throw new Error('SSRF / DNS Rebinding bloqueado: IP privada');
  } }), /SSRF/);
  assert.equal(attempts, 1);
  attempts = 0;
  await assert.rejects(checkRoadburn({ statePath, wait, download: async () => {
    attempts++;
    return { statusCode: 403, body: 'Forbidden' };
  } }), /HTTP 403/);
  assert.equal(attempts, 1);
  assert.equal(await fs.readFile(statePath, 'utf8'), before);
});
