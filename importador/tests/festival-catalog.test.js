const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { discoverFestival, mergeEdition, refreshCatalog, sourceProfile } = require('../festival-catalog');

const hellfest = 'https://hellfest.fr/';
const graspop = 'https://www.graspop.be/en';
const essentials = graspop + '/info/festival-essentials';
const sampleSource = 'https://festival.example/';
const today = '2026-12-08';
const page = html => ({ body: Buffer.from(html), contentType: 'text/html; charset=utf-8', statusCode: 200 });
function hellfestPage(start = 17, year = 2027, titleStart = start) {
  return page('<title>Hellfest | ' + titleStart + ' > 20 Juin ' + year + ' | Clisson - France</title>' +
    '<meta property="og:description" content="Site officiel du festival Hellfest, du ' + start + ' au 20 juin ' + year +
    ' à Clisson en France. Extreme Music Festival (Metal, Hard-Rock, Punk, Hardcore...)">');
}
const structured = value => page('<script type="application/ld+json">' + JSON.stringify(value) + '</script>');
const sampleEvent = {
  '@type': 'MusicEvent', name: 'Festival Ejemplo 2027', startDate: '2027-05-30', endDate: '2027-06-02',
  location: { name: 'El recinto', address: { addressLocality: 'Pamplona', addressCountry: 'ES', addressRegion: 'Navarra' } },
};

test('Hellfest usa la fecha de la portada y resuelve la provincia por municipio', async () => {
  const record = await discoverFestival('https://www.hellfest.fr/lineup', {
    download: async (url, maxSize, redirects, origin) => {
      assert.equal(url, hellfest);
      assert.equal(origin, 'https://hellfest.fr');
      assert.equal(maxSize, 2 * 1024 * 1024);
      assert.equal(redirects, 0);
      return hellfestPage();
    },
  });
  assert.equal(record.id, 'hellfest-2027');
  assert.equal(record.startDate, '2027-06-17');
  assert.equal(record.endDate, '2027-06-20');
  assert.equal(record.locality, 'Clisson');
  assert.equal(record.country, 'FR');
  assert.equal(record.region, 'Loire-Atlantique');
  assert.ok(record.evidence.region.includes('insee.fr'));
  assert.deepEqual(record.genres, ['metal', 'rock', 'punk', 'hardcore']);
  await assert.rejects(discoverFestival(hellfest, { download: async () => hellfestPage(17, 2027, 18) }), /contradictorias/);
});

test('Graspop usa la ficha práctica, no el año antiguo del título', async () => {
  const record = await discoverFestival('https://graspop.be/', {
    download: async url => url === graspop
      ? page('<title>Graspop Metal Meeting 2026</title><meta property="og:description" content="International hard rock and metal scene">')
      : (assert.equal(url, essentials), page('<main><p>Graspop Metal Meeting 2027 takes place from 17 through 20 June in Festival Park Stenehei, Dessel (Belgium).</p></main>')),
  });
  assert.equal(record.id, 'graspop-metal-meeting-2027');
  assert.equal(record.venue, 'Festival Park Stenehei');
  assert.equal(record.region, 'Antwerpen');
  assert.equal(record.evidence.dates, essentials);
});

test('lee una fuente estructurada sin inventar el género y no acepta datos ambiguos', async () => {
  const record = await discoverFestival(sampleSource, { download: async () => structured({ '@graph': [sampleEvent] }) });
  assert.deepEqual(record.genres, []);
  assert.equal(record.region, 'Navarra');
  assert.equal(record.id, 'auto-festival-example-2027');
  await assert.rejects(discoverFestival(sampleSource, {
    download: async () => structured([sampleEvent, { ...sampleEvent, startDate: '2027-05-31' }]),
  }), /varias ediciones/);
  await assert.rejects(discoverFestival(sampleSource, {
    download: async () => structured({ ...sampleEvent, startDate: '2027-02-31' }),
  }), /calendario válidas/);
  await assert.rejects(discoverFestival(sampleSource, {
    download: async () => structured({ ...sampleEvent, eventStatus: 'https://schema.org/EventCancelled' }),
  }), /no confirma/);
  assert.throws(() => sourceProfile('https://example.com/?token=privado'), /sin parámetros/);
  assert.throws(() => sourceProfile('http://example.com'), /HTTPS/);
});

test('repite consultas sin duplicar, conserva la ficha ante fallos y separa una nueva edición', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agendafest-catalog-'));
  const file = path.join(directory, 'catalog.json');
  t.after(async () => { await fs.unlink(file); await fs.rmdir(directory); });
  const refresh = (download, inputs = []) => refreshCatalog({ file, inputs, download, today });
  const loadPage = async () => hellfestPage();
  assert.deepEqual(await refresh(loadPage, [hellfest]), { changed: true, failures: [], count: 1 });
  const original = await fs.readFile(file, 'utf8');
  assert.deepEqual(await refresh(loadPage, [hellfest]), { changed: false, failures: [], count: 1 });
  const unavailable = await refresh(async () => { throw new Error('Temporalmente fuera de servicio'); });
  assert.equal(unavailable.failures[0].needsReview, false);
  const inconsistent = await refresh(async () => hellfestPage(18));
  assert.equal(inconsistent.failures[0].needsReview, true);
  assert.equal(await fs.readFile(file, 'utf8'), original);
  assert.deepEqual(await refresh(async () => hellfestPage(17, 2028)), { changed: true, failures: [], count: 2 });
  assert.equal((await refresh(loadPage)).changed, false);
  assert.equal(JSON.parse(await fs.readFile(file, 'utf8')).editions[1].id, 'hellfest-2028');
});

test('no sustituye la fuente registrada ni añade un alta de una edición antigua', async () => {
  const entry = await discoverFestival(hellfest, { download: async () => hellfestPage() });
  const current = { version: 1, editions: [entry] };
  assert.throws(() => mergeEdition(current, { ...entry, source: sampleSource }, today), /contradice/);
  assert.throws(() => mergeEdition({ version: 1, editions: [] }, entry, '2027-06-21'), /finalizada/);
});
