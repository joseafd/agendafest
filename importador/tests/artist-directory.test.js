const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { findArtists, getArtist, saveArtist, reviewIntakeIdentities } = require('../artist-directory');
const { createQualityChecker, reviewIntakeQuality, reviewLegacyQuality } = require('../artist-quality');
const { reviewSpotifyPhotos } = require('../catalog-spotify-photos');

test('Studio conserva los anuncios provisionales fuera de las identidades', async t => {
  const file = await fixture(t);
  const { revision } = await getArtist(original.id, file);
  const source = { name: 'Very  Special Guest', url: 'https://festival.example/guest' };
  const report = await reviewIntakeIdentities({ lineupWatch: { artists: [source] } }, [original]);
  assert.equal(report.total, 0);
  await assert.rejects(saveArtist('new', { revision, source, patch: {}, locked: [] }, file), { status: 400 });
  assert.equal((await getArtist(original.id, file)).revision, revision);
});

test('Studio normaliza las entradas antes de escribir y rechaza orígenes ambiguos sin cambios parciales', async t => {
  const file = await fixture(t);
  const {revision} = await getArtist(original.id, file);
  const save = patch => saveArtist(original.id, { revision, patch, locked: original.locked }, file);
  await assert.rejects(save({country: 'FRANCE / XYZ'}), {status: 400});
  await assert.rejects(save({genre: 'Metal/Punk/Rock'}), {status: 400});
  const result = await save({country: 'NORVEGE / Sweden / NO', genre: 'Metal-core/Metalcore; Melodic death metal'});
  const data = JSON.parse(await fs.readFile(file, 'utf8'));
  assert.equal(data.artists[0].fields.country, 'Noruega / Suecia');
  assert.equal(data.artists[0].fields.genre, 'Metalcore, Death metal melódico');
  assert.deepEqual(result.artist.locked, original.locked);
});

test('la carga por Spotify conserva dos estilos distintos y es idempotente', () => {
  const { normalizeSpanishArtistMetadata } = require('../gemini');
  const row = normalizeSpanishArtistMetadata({country:'UK', spotifyGenres:['Heavy-Metal', 'heavy metal', 'POSTROCK', 'punk']});
  assert.equal(row.country, 'Reino Unido');
  assert.equal(row.genre, 'Heavy metal, Post-rock');
  assert.deepEqual(normalizeSpanishArtistMetadata(row), row);
});
test('Various Artists no aporta identidad ni foto al importar una banda', () => {
  const { incomingProfile, approvedRow, normalizeField } = require('../artist-metadata');
  const spotifyId = '0LyfQWJT6nXafLPZqxe9Of';
  const spotifyUrl = 'https://open.spotify.com/intl-es/artist/' + spotifyId + '?si=test';
  assert.throws(() => approvedRow({spotifyId}), /Various Artists/);
  assert.throws(() => normalizeField('spotifyUrl', spotifyUrl), /Various Artists/);
  const imageUrl = 'https://i.scdn.co/image/test';
  assert.deepEqual(incomingProfile({spotifyUrl, imageUrl, country:'FRANCE'}), {country:'Francia'});
  const other = 'https://example.org/photo';
  assert.deepEqual(incomingProfile({spotifyId, imageUrl:other}), {imageUrl:other});
});
test('la carga conserva el nombre artístico, los parámetros de vídeo y la identidad de Spotify', () => {
  const { incomingProfile, approvedRow } = require('../artist-metadata');
  const id = '7lAi1Cv19DsukgGjbZQxFg';
  const raw = {artistName: 'AC/DC', spotifyId: id, spotifyUrl: 'https://open.spotify.com/intl-es/artist/' + id + '?si=123',
    description: '  Texto   de prueba.  ', youtubeUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
    sourceUrls: ['https://example.org/a', 'https://example.org/a']};
  const item = approvedRow(raw);
  assert.equal(item.artistName, 'AC/DC');
  assert.equal(item.description, 'Texto de prueba.');
  assert.equal(item.spotifyUrl, 'https://open.spotify.com/artist/' + id);
  assert.equal(item.youtubeUrl, raw.youtubeUrl);
  assert.deepEqual(item.sourceUrls, ['https://example.org/a']);
  assert.deepEqual(approvedRow(item), item);
  assert.throws(() => approvedRow({...raw, spotifyId: 'a'.repeat(22)}), /Spotify/);
  const errors = [];
  const clean = incomingProfile({imageUrl:'124', facebookUrl:'https://example.org/other', instagramUrl: 'https://instagram.com/alpha'}, 'Alpha', msg => errors.push(msg));
  assert.deepEqual(clean, {instagramUrl:'https://instagram.com/alpha'});
  assert.equal(errors.length, 2);
  assert.throws(() => approvedRow({artistName:'Alpha', sourceUrls:['http://bad.example']}), /HTTPS/);
});

const url = 'https://festival.example/artist/alpha';
const original = {
  id: 'af-12345678901234567890', name: 'Alpha', scheduled: ['known-act'], sources: [{ name: 'Alpha', url }],
  fields: { instagramUrl: 'https://instagram.com/alpha', spotifyUrl: 'https://open.spotify.com/artist/1234567890123456789012' },
  locked: ['spotifyUrl'], verifiedSpotify: '1234567890123456789012',
};


test('reviewed Rock Imperium evidence reuses only the confirmed directory identities and photos, without writing', async () => {
  const { rockImperium: pilot } = require('../../src/data/testPilots2027.json');
  const directory = [
    ['Marilyn Manson', 'af-bb27c7d7af28c62c5403', '2VYQTNDsvvKN9wmU5W7xpj', 'https://www.graspop.be/en/bands/marilyn-manson'],
    ['Igorrr', 'af-da22cea2aafa96348cff', '2p2uE4i92Dn4DkThfoKIB9', 'https://www.graspop.be/en/bands/igorrr', 'https://igorrr.com/'],
    ['Cryptopsy', 'af-402496cf9e4e7d658634', '29PgYwTelpNl6370XLqFtN', 'https://hellfest.fr/artiste/cryptopsy'],
    ['Overkill', 'af-eb22854d5479ae52d5b1', '0NmYchKQ8JIR9QHYJA0FRe', 'https://hellfest.fr/artiste/overkill'],
    ['Calva Louise', 'af-2eed203f2c57cf7c5836', '02nZLQtQ4vL5iHyp6atBrh', 'https://www.graspop.be/en/bands/calva-louise', 'https://calvalouise.com/'],
    ['Helloween', 'af-021f7035ef58ff64da1e', '4pQN0GB0fNEEOfQCaWotsY', 'https://www.graspop.be/en/bands/helloween', 'https://www.helloween.org/'],
  ].map(([name, id, verifiedSpotify, url, officialWebsite]) => ({ name, id, verifiedSpotify, sources: [{ name, url }], fields: { spotifyUrl: `https://open.spotify.com/artist/${verifiedSpotify}`, ...(officialWebsite && { officialWebsite }) }, locked: [] }));
  directory.push({ name: 'Evanescence', id: 'af-33333333333333333333', sources: [], fields: {}, locked: [] });
  const before = JSON.stringify(directory);
  const edition = { id: 'rock-imperium-2027', reviewOnly: true, posterLineup: { source: pilot.poster, artists: pilot.artists.map(row => ({ name: row.name, programme: { date: row.date }, profile: { genre: 'Metal' } })) } };
  const identities = await reviewIntakeIdentities(edition, directory);
  assert.deepEqual(identities.results.filter(row => row.status === 'verified-spotify').map(row => row.name), ['Marilyn Manson', 'Igorrr', 'Cryptopsy', 'Overkill', 'Calva Louise', 'Helloween']);
  assert.equal(identities.results.find(row => row.name === 'Evanescence').status, 'review');
  assert.deepEqual(identities.results.find(row => row.name === 'Evanescence').incomingProfile,{genre:'Metal'});
  const requested = [];
  const photos = await reviewSpotifyPhotos(edition, directory, { lookup: async id => { requested.push(id); return { id, images: [{ url: 'https://i.scdn.co/image/test', width: 640, height: 640 }] }; } });
  assert.equal(requested.length, 6);
  const quality = await reviewIntakeQuality(edition, directory, identities, photos);
  assert.equal(quality.minimum.identity, 6);
  assert.equal(quality.minimum.genre, 33);
  assert.equal(quality.minimum.complete, 6);
  const changed = structuredClone(edition); changed.posterLineup.artists[0].programme.date = '2027-07-02';
  assert.equal((await reviewIntakeIdentities(changed, directory)).results[0].status, 'review');
  assert.equal((await reviewIntakeIdentities({ ...edition, reviewOnly: false }, directory)).counts['verified-spotify'], 0);
  assert.equal(JSON.stringify(directory), before);
});

test('intake minimum excludes nominal photos and treats biography and origin as complementary', async () => {
  const a = { name: 'Alpha', url, profile: { genre: 'Metal', youtubeUrl: 'https://www.youtube.com/watch?v=abc' } };
  const b = { name: 'Unknown', url: 'https://festival.example/artist/unknown', profile: { genre: 'Rock' } };
  const edition = { lineupWatch: { artists: [a, b] } };
  const identities = await reviewIntakeIdentities(edition, [original]);
  const photos = { results: [{ name: a.name, url, category: 'accredited', status: 'spotify', spotifyUrl: original.fields.spotifyUrl }, { name: b.name, url: b.url, category: 'candidate', status: 'needs-identity' }] };
  const quality = await reviewIntakeQuality(edition, [original], identities, photos);
  assert.deepEqual(quality.minimum, { identity: 1, artwork: 1, genre: 2, music: 1, complete: 1 });
  assert.equal(quality.results[0].status, 'pending');
});

test('intake reuses a Spotify identity after one unique exact official account corroborates it', async () => {
  const record = { ...original, fields: { ...original.fields, facebookUrl: 'https://facebook.com/alpha-band' } };
  const artist = { name: 'Alpha', url: 'https://new.example/alpha', profile: { instagramUrl: 'https://www.instagram.com/alpha/', facebookUrl: 'https://www.facebook.com/alpha-band/' } };
  const edition = { lineupWatch: { artists: [artist] } };
  const report = await reviewIntakeIdentities(edition, [record]);
  assert.equal(report.results[0].status, 'verified-spotify');
  assert.equal(report.results[0].artistId, record.id);
  const photos = await reviewSpotifyPhotos(edition, [record], { lookup: async id => ({ id, images: [{ url: 'https://i.scdn.co/image/test', width: 640, height: 640 }] }) });
  assert.equal(photos.results[0].status, 'spotify');
  const one = { lineupWatch: { artists: [{ ...artist, profile: { instagramUrl: artist.profile.instagramUrl } }] } };
  assert.equal((await reviewIntakeIdentities(one, [record])).results[0].status, 'verified-spotify');
  const duplicate = { ...record, id: 'af-22222222222222222222', name: 'Other', verifiedSpotify: undefined };
  assert.equal((await reviewIntakeIdentities(edition, [record, duplicate])).results[0].status, 'review');
  const reused = { lineupWatch: { artists: [artist, { ...artist, name: 'Other', url: 'https://new.example/other' }] } };
  assert.equal((await reviewIntakeIdentities(reused, [record])).results[0].status, 'review');
  const conflicting = { ...record, fields: { ...record.fields, tiktokUrl: 'https://www.tiktok.com/@alpha' } };
  const wrong = { lineupWatch: { artists: [{ ...artist, profile: { ...artist.profile, tiktokUrl: 'https://www.tiktok.com/@different' } }] } };
  assert.equal((await reviewIntakeIdentities(wrong, [conflicting])).results[0].status, 'review');
  const proposal = await reviewSpotifyPhotos(one, [record], { lookup: async id => ({ id, images: [] }) });
  assert.equal(proposal.results[0].status, 'no-photo');
  assert.equal(proposal.results[0].preferredPhoto, undefined);
});

async function fixture(t) {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'af-artist-directory-'));
  const file = path.join(tmp, 'artists.json');
  await fs.writeFile(file, JSON.stringify({ version: 1, artists: [original] }));
  t.after(async () => { await fs.unlink(file); await fs.rmdir(tmp); });
  return file;
}

test('Studio guarda un campo bloqueado una vez y añade otra aparición sin tocar la identidad antigua', async t => {
  const file = await fixture(t);
  const first = await getArtist(original.id, file);
  const saved = await saveArtist(original.id, {
    revision: first.revision, patch: { instagramUrl: 'https://instagram.com/newalpha', imageUrl: null },
    locked: ['spotifyUrl', 'instagramUrl', 'imageUrl'], source: { name: 'ALPHA', url: 'https://second.example/2027/alpha/' },
  }, file);
  const second = await getArtist(original.id, file);
  assert.notEqual(saved.revision, first.revision);
  assert.deepEqual(second.artist.scheduled, original.scheduled);
  assert.equal(second.artist.verifiedSpotify, original.verifiedSpotify);
  assert.equal(second.artist.sources.length, 2);
  assert.equal(second.artist.sources[1].url, 'https://second.example/2027/alpha');
  assert.equal(second.artist.fields.instagramUrl, 'https://instagram.com/newalpha');
  assert.equal(second.artist.fields.imageUrl, null);
  assert.ok(second.artist.locked.includes('instagramUrl'));
  assert.equal((await findArtists('alpha', file)).total, 1);
  await assert.rejects(saveArtist(original.id, { revision: first.revision, patch: {}, locked: [] }, file), { status: 409 });
});

test('prohíbe duplicar una aparición o un identificador verificado pero permite homónimos acreditados por otra fuente', async t => {
  const file = await fixture(t);
  const { revision } = await getArtist('new', file);
  const now = patch => saveArtist('new', { revision, patch: {}, locked: [], ...patch }, file);
  await assert.rejects(now({ source: { name: 'ALPHA', url: url + '/' } }), { status: 409 });
  const source = { name: 'Alpha', url: 'https://different.example/artist/alpha' };
  await assert.rejects(now({ source, patch: { spotifyUrl: original.fields.spotifyUrl }, locked: ['spotifyUrl'] }), { status: 409 });
  await assert.rejects(now({ source, patch: { instagramUrl: 'https://another.example/alpha' } }), { status: 400 });
  await assert.rejects(now({ source, patch: { country: 'Suecia', displayName: 'Alpha (Suecia)' } }), { status: 409 });
  const distinctIdentity = { url: 'https://different.example/artist/alpha', reason: 'Identidad contrastada; grupo distinto de Suecia.' };
  const added = await now({ source, patch: { country: 'Suecia', displayName: 'Alpha (Suecia)' }, distinctIdentity });
  assert.notEqual(added.artist.id, original.id);
  assert.equal((await findArtists('Alpha', file)).total, 2);
  const stored = JSON.parse(await fs.readFile(file, 'utf8'));
  assert.deepEqual(stored.homonymReviews[0].candidates, [original.id]);
  assert.equal(stored.homonymReviews[0].artistId, added.artist.id);
  assert.equal(stored.homonymReviews[0].url, distinctIdentity.url);
});

test('el alta detecta identidades por fuente, Spotify acreditado, posibles homónimos y conflicto sin escribir fichas', async () => {
  const spotifyUrl = original.fields.spotifyUrl;
  const roster = [
    { name: 'ALPHA', url },
    { name: 'alpha', url: 'https://second.example/artist/alpha' },
    { name: 'Alpha', url: 'https://third.example/artist/alpha', profile: { spotifyUrl } },
    { name: 'Otra banda', url: 'https://fourth.example/artist/other', profile: { spotifyUrl } },
    { name: 'Nueva', url: 'https://festival.example/artist/new' },
  ];
  const directory = [structuredClone(original)];
  const report = await reviewIntakeIdentities({ lineupWatch: { artists: roster.filter((_, index) => index !== 3) } }, directory);
  assert.deepEqual(report.results.map(row => row.status), ['linked', 'review', 'verified-spotify', 'new']);
  assert.equal(report.results[1].candidates[0].id, original.id);
  assert.equal(report.results[1].artistId, undefined);
  assert.equal(report.results[2].artistId, original.id);
  const conflict = await reviewIntakeIdentities({ lineupWatch: { artists: roster } }, directory);
  assert.deepEqual(conflict.results.slice(2, 4).map(row => row.status), ['conflict', 'conflict']);
  assert.equal(conflict.results[3].artistId, undefined);
  assert.deepEqual(directory, [original]);
  const duplicate = { ...original, id: 'af-22222222222222222222', sources: [{ name: 'Alpha', url: 'https://second.example/artist/alpha' }], verifiedSpotify: undefined };
  const known = await reviewIntakeIdentities({ lineupWatch: { artists: [roster[0]] } }, [...directory, duplicate]);
  assert.equal(known.results[0].status, 'review');
  assert.equal(known.results[0].candidates.length, 2);
});

test('Studio acepta dos géneros, rechaza tres y conserva los datos y bloqueos existentes', async t => {
  const file = await fixture(t);
  const first = await getArtist(original.id, file);
  await assert.rejects(saveArtist(original.id, {
    revision: first.revision, patch: { genre: 'Metal, Rock, Punk' }, locked: original.locked,
  }, file), { status: 400 });
  const saved = await saveArtist(original.id, {
    revision: first.revision, patch: { genre: 'Post-metal, Doom metal' }, locked: [...original.locked, 'genre'],
  }, file);
  assert.equal(saved.artist.fields.genre, 'Post-metal, Doom metal');
  assert.deepEqual(saved.artist.scheduled, original.scheduled);
  assert.deepEqual(saved.artist.sources, original.sources);
  assert.deepEqual(saved.artist.locked, ['spotifyUrl', 'genre']);
});

test('el editor rechaza biografías incompatibles, placeholders y Spotify compartido pero permite corregir una ficha incompleta', async t => {
  const file = await fixture(t);
  const first = await getArtist(original.id, file);
  const save = patch => saveArtist(original.id, { revision: first.revision, patch, locked: original.locked }, file);
  await assert.rejects(save({ description: 'Art Gates Records es un sello discográfico independiente.' }), { status: 400 });
  await assert.rejects(save({ country: '124' }), { status: 400 });
  await assert.rejects(save({ officialWebsite: 'no es enlace' }), { status: 400 });
  assert.equal((await getArtist(original.id, file)).revision, first.revision);
  const saved = await save({ description: 'Banda de metal local. Publicó un disco con Art Gates Records.' });
  assert.ok(saved.quality.some(i => i.field === 'country' && i.severity === 'pending'));
  const other = await saveArtist('new', { revision: saved.revision, patch: {}, locked: [], source: {name: 'Beta', url: 'https://festival.example/beta'} }, file);
  await assert.rejects(saveArtist(other.artist.id, { revision: other.revision, patch: { spotifyUrl: original.fields.spotifyUrl }, locked: [] }, file), { status: 409 });
  assert.equal((await getArtist(other.artist.id, file)).revision, other.revision);
});

test('calidad de alta solo utiliza vínculos acreditados, conserva bloqueos y distingue fuente de ficha', async () => {
  const a = { ...structuredClone(original), fields: { description: 'Art Gates Records es un sello discográfico.', country: 'España', imageUrl: null, spotifyUrl: original.fields.spotifyUrl }, locked: ['imageUrl'] };
  const b = { id: 'af-22222222222222222222', name: 'Beta', fields: { description: 'Beta es una banda de metal local.', spotifyUrl: original.fields.spotifyUrl }, locked: [], sources: [], scheduled: [] };
  const directory = [a, b], before = structuredClone(directory);
  const roster = [{ name: 'Alpha', url, profile: { description: 'Beta es una banda de metal local.', country: 'España' } },
    { name: 'Alpha', url: 'https://different.example/artist/alpha' }, { name: 'Nueva', url: 'https://festival.example/new' }];
  const edition = { lineupWatch: { artists: roster } };
  const identities = await reviewIntakeIdentities(edition, directory);
  const report = await reviewIntakeQuality(edition, directory, identities);
  assert.equal(report.total, 3);
  assert.equal(report.results[0].artistId, a.id);
  assert.ok(report.results[0].issues.some(i => i.code === 'unrelated-subject' && i.origin === 'directorio'));
  assert.ok(report.results[0].issues.some(i => i.code === 'other-artist-subject' && i.origin === 'fuente oficial'));
  assert.ok(report.results[0].issues.some(i => i.code === 'shared-spotify'));
  assert.ok(report.results[0].issues.some(i => i.field === 'imageUrl' && i.protected && i.severity === 'pending'));
  assert.equal(report.results[1].artistId, undefined);
  assert.equal(report.results[1].status, 'pending');
  assert.equal(report.results[2].status, 'pending');
  assert.deepEqual(directory, before);
});

test('control distingue advertencias lingüísticas de errores y no exige longitud mínima', async () => {
  const checker = await createQualityChecker([original]);
  const brief = checker({name: 'Beta', fields: { description: 'Trío de doom.' }});
  assert.ok(!brief.some(i => i.field === 'description'));
  const warning = checker({name: 'Beta', fields: { description: 'Alpha es una banda de rock que…' }});
  assert.ok(warning.some(i => i.code === 'other-artist-subject' && i.severity === 'review'));
  assert.ok(warning.some(i => i.code === 'possible-truncation'));
  assert.ok(!warning.some(i => i.severity === 'error'));
});

test('importación antigua distingue actuaciones repetidas de ID reutilizado y permite omitir datos dudosos', async () => {
  const spotifyId = '1234567890123456789012';
  const proposal = { artistName: 'Alpha', spotifyId, bio: 'Trío de doom.' };
  const repeat = await reviewLegacyQuality([proposal, {...proposal, artistName: 'ALPHA'}], []);
  assert.ok(repeat.every(row => !row.issues.some(i => i.severity === 'error')));
  const collision = await reviewLegacyQuality([proposal, {...proposal, artistName: 'Beta'}], []);
  assert.ok(collision.every(row => row.issues.some(i => i.code === 'shared-id-in-lineup')));
  const clean = await reviewLegacyQuality([proposal, {...proposal, artistName: 'Beta', spotifyId: '', bio: ''}], []);
  assert.ok(clean.every(row => !row.issues.some(i => i.severity === 'error')));
  const bad = await reviewLegacyQuality([{artistName: 'Beta', bio: 'Art Gates Records es un sello discográfico.'}], []);
  assert.ok(bad[0].issues.some(i => i.code === 'unrelated-subject'));
});

test('TikTok legacy cleanup deletes only the exact unlocked placeholder and is idempotent',()=>{
 const {removeLegacyTikTok}=require('../repair-legacy-tiktok.cjs');const fs=require('node:fs');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'af-tiktok-'));const file=path.join(dir,'directory.json');
 const data={version:1,artists:[{id:'one',fields:{tiktokUrl:'124',genre:'Metal'},locked:[]},{id:'two',fields:{tiktokUrl:'124'},locked:['tiktokUrl']},{id:'three',fields:{tiktokUrl:'https://www.tiktok.com/@artist'},locked:[]},{id:'four',fields:{tiktokUrl:null},locked:[]}]};
 try{fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');assert.deepEqual(removeLegacyTikTok(file),{found:2,removed:0,eligible:1,protected:1});assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),data);assert.equal(removeLegacyTikTok(file,{apply:true}).removed,1);delete data.artists[0].fields.tiktokUrl;assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),data);assert.equal(removeLegacyTikTok(file,{apply:true}).removed,0);}finally{fs.unlinkSync(file);fs.rmdirSync(dir);}
});

test('Studio contrasta la cuenta exclusiva de una página anterior sin exigir Spotify ni modificar la ficha', async () => {
  const prior = 'https://hellfest.fr/artiste/alpha';
  const artist = { ...original, sources: [{ name: 'Alpha', url: prior }], fields: {}, locked: [], verifiedSpotify: undefined };
  const entry = { name: 'ALPHA', url, profile: { instagramUrl: 'https://instagram.com/alpha' } };
  const html = '<div class="artist__head"><h1 class="artist__title">Alpha</h1></div>' +
    '<div class="artist__socials"><a href="https://instagram.com/Alpha">IG</a></div>';
  async function review(record, artists = [entry], page = html) {
    const report = await reviewIntakeIdentities({ lineupWatch: { artists } }, [record], {
      getPage: async target => { assert.equal(target, prior); return require('../html-reader').load(page); },
    });
    return report.results[0];
  }
  const linked = await review(artist);
  assert.equal(linked.status, 'verified-social');
  assert.equal(linked.artistId, artist.id);
  assert.equal(linked.evidence.prior, prior);
  assert.equal(linked.evidence.witness, entry.profile.instagramUrl);
  assert.deepEqual(artist.fields, {});
  assert.equal((await review(artist, [entry, { ...entry, name: 'Beta' }])).status, 'review');
  assert.equal((await review({ ...artist, locked: ['instagramUrl'] })).status, 'review');
  assert.equal((await review(artist, [entry], html.replace('>Alpha<', '>Beta<'))).status, 'review');
  assert.equal((await review(artist, [entry], html.replace('/Alpha"', '/other"'))).status, 'review');
  assert.equal((await review({ ...artist, fields: { instagramUrl: 'https://instagram.com/other' } })).status, 'review');
});
