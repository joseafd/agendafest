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
  return async () => ({ body: `<p>April 15–18, ${year}</p>${content}` });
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
