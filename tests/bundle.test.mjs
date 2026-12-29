import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('las listas no cargan las biografías y cada texto se recupera por su ID', async () => {
  const assets = new URL('../dist/assets/', import.meta.url);
  const files = (await readdir(assets)).filter(name => /^artistProfiles-.*\.js$/.test(name));
  const parts = await Promise.all(files.map(async name => (await import(new URL(name, assets))).default));
  const directory = parts.find(part => part.artists);
  const biographies = parts.find(part => !part.artists);
  assert.ok(directory && biographies);
  const source = JSON.parse(await readFile(new URL('../src/data/artistProfiles.json', import.meta.url), 'utf8'));
  for (const artist of directory.artists) {
    if (!artist.biographyId) continue;
    assert.equal(artist.fields.description, undefined);
    assert.equal(artist.biographyId, artist.id);
    artist.fields.description = biographies[artist.biographyId];
    delete artist.biographyId;
  }
  assert.deepEqual(directory, source);
});

test('el paquete JavaScript inicial se mantiene por debajo de 250 KB', async () => {
  const html = await readFile(path.join(root, 'dist/index.html'), 'utf8');
  const entryMatch = html.match(/<script[^>]+src="\.\/assets\/([^"]+\.js)"/);

  assert.ok(entryMatch, 'No se encontró el paquete JavaScript inicial en dist/index.html');

  const entryPath = path.join(root, 'dist/assets', entryMatch[1]);
  const entryStats = await stat(entryPath);

  assert.ok(
    entryStats.size < 250_000,
    `El paquete inicial ocupa ${entryStats.size} bytes; el máximo permitido es 250000`,
  );
});

test('la compilación contiene paquetes independientes para datos y pantallas', async () => {
  const files = await readdir(path.join(root, 'dist/assets'));
  const jsFiles = files.filter((file) => file.endsWith('.js'));

  assert.ok(jsFiles.length >= 4, `Se esperaban al menos 4 paquetes JavaScript y se encontraron ${jsFiles.length}`);
});

test('los clips de festival son ligeros y no se precargan desde la portada', async () => {
  const assets = path.join(root, 'dist/assets');
  const files = await readdir(assets);
  const html = await readFile(path.join(root, 'dist/index.html'), 'utf8');
  const entry = html.match(/<script[^>]+src="\.\/assets\/([^"]+\.js)"/)?.[1];
  assert.ok(entry, 'No se encontró el paquete inicial');
  const initialJs = await readFile(path.join(assets, entry), 'utf8');
  for (const festival of ['resu', 'roadburn', 'hellfest', 'copenhell', 'z-live']) {
    const clip = files.find(file => file.startsWith(`${festival}-2027-hero-`) && file.endsWith('.mp4'));
    assert.ok(clip, `No se encontró el vídeo de ${festival}`);
    const { size } = await stat(path.join(assets, clip));
    assert.ok(size < 750_000, `${clip} pesa ${size} bytes; el máximo es 750000`);
    assert.ok(!html.includes(clip) && !initialJs.includes(clip));
  }
});

test('los datos de revisión de Rock Imperium y Alcatraz no se incluyen en producción', async () => {
  const assets = path.join(root, 'dist/assets');
  const files = await readdir(assets);
  assert.ok(!files.some(file => (/^(?:rock-imperium|alcatraz)-2027-review-/).test(file)), 'Pilot artwork must not be emitted in production');
  const jsFiles = files.filter(file => file.endsWith('.js'));
  for (const file of jsFiles) {
    const source = await readFile(path.join(assets, file), 'utf8');
    assert.ok(!source.includes('rock-n-roll-circus-kobe-2027'), file);
    assert.ok(!source.includes('Rock Imperium y Alcatraz 2027'), file);
    assert.ok(!source.includes('rockImperium:'), file);
    assert.ok(!source.includes('https://www.alcatraz.be/img/poster.jpg'), file);
    assert.ok(!source.includes('KXAXFJZmaz0'), file);
    assert.ok(!source.includes('2rmOQsZ1trs'), file);
    assert.ok(!source.includes('p-IOsjOJpnA'), file);
    assert.ok(!source.includes('https://www.alcatraz.be/en/bands/europe'), file);
    assert.ok(!source.includes('2027_rif_social_sober.jpg'), file);
    assert.ok(!source.includes('alcatraz-open-air-2027'), file);
    assert.ok(!source.includes('https://rrckobe.com/timetable'), file);
    assert.ok(!source.includes('__agendafest_local_spotify_review'), file);
  }
});
