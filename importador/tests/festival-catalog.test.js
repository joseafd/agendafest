const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { discoverFestival, previewFestivalIntake, mergeEdition, refreshCatalog, sourceProfile, formatConsultationSummary } = require('../festival-catalog');
const { readLineup } = require('../catalog-lineup');
const { readArtistProfile } = require('../catalog-artist-profiles');
const { isPosterResponse, readPoster, refreshPosters } = require('../catalog-posters');
const { load } = require('../html-reader');
const { archive: resuNews } = require('../catalog-resurrection');
const resuSeed = require('../../src/data/resurrection2027Lineup.json');
const { urls: copenhellUrls, readAnnouncement: readCopenhellAnnouncement, replayCopenhell } = require('../copenhell-pilot');
const { urls: wackenUrls, concertsUrl: wackenConcerts, readAnnouncement: readWackenAnnouncement, replayWacken } = require('../wacken-pilot');
const { newsUrl: wackenNewsUrl } = require('../catalog-wacken');
const rockPilot = require('../catalog-rock-imperium-review');

const hellfest = 'https://hellfest.fr/';
const graspop = 'https://www.graspop.be/en';
const essentials = graspop + '/info/festival-essentials';
const sampleSource = 'https://festival.example/';
const hellfestLineup = hellfest + 'lineup';
const graspopLineup = graspop + '/line-up/list';
const graspopPoster = graspop + '/line-up/poster';
const today = '2026-12-08';
const page = html => ({ body: Buffer.from(html), contentType: 'text/html; charset=utf-8', statusCode: 200 });

test('Rock Imperium pilot verifies official announcement and exact reviewed image, preserving 33 day assignments without hours', async () => {
  const { createHash } = require('node:crypto');
  const poster = { contentType: 'image/jpeg', statusCode: 200, body: Buffer.from('ffd8ff000000000000000000', 'hex') };
  const expectedHash = createHash('sha256').update(poster.body).digest('hex');
  const getPage = async url => load(url === rockPilot.source ? '<title>Rock Imperium Festival 2027</title>' : '<p>Rock Imperium Festival 2027 presenta su cartel completo, del 1 al 4 de julio en el Parque El Batel de Cartagena.</p>');
  const download = async (url, max, redirects, origin) => { assert.equal(url, 'https://www.madnesslive.es/img/cms/posters/es_2027_rif_poster_web_1.jpg'); assert.equal(origin, 'https://www.madnesslive.es'); return poster; };
  const { edition } = await rockPilot.reviewRockImperium({ getPage, download, expectedHash });
  assert.equal(edition.reviewOnly, true);
  assert.equal(edition.posterLineup.artists.length, 33);
  assert.deepEqual([1, 2, 3, 4].map(day => edition.posterLineup.artists.filter(a => a.programme.date === `2027-07-0${day}`).length), [4, 10, 10, 9]);
  assert.ok(edition.posterLineup.artists.every(a => !a.programme.stage && !a.programme.startTime));
  await assert.rejects(rockPilot.reviewRockImperium({ getPage, download }), /no coincide byte a byte/);
  await assert.rejects(rockPilot.reviewRockImperium({ getPage: async () => load('<title>2027</title><p>Otro evento</p>'), download, expectedHash }), /no confirma/);
});
const exampleArtists = [['alpha', 'Alpha'], ['beta', 'Béta'], ['gamma', 'Gamma'], ['delta', 'Delta']];
const hellfestRoster = (artists = exampleArtists, year = 2027, extra = '') => page(
  '<div class="device-content"><div class="subtitle">hellfest ' + year + '</div></div>' +
  artists.map(([id, name]) => '<a class="lineup__stage-artist-name" href="/artiste/' + id + '">' + name + '</a>').join('') + extra);
const gmmRoster = (artists = exampleArtists) => page('<title>Graspop Metal Meeting 2026</title>' +
  artists.map(([id, name]) => '<a class="artist__link" href="/en/bands/' + id + '"><span>first time</span><h2 class="artist__name">' + name + '</h2><span>Thursday · Stage</span></a>').join(''));
const fixturePage = value => load(value.body.toString('utf8'));

const wackenNews = (title, date, html) => load(`<section class="news-single"><div class="article"><h1>${title}</h1><time datetime="${date}"></time><div class="news-text-wrap">${html}</div></div></section>`);

const wackenFixtureTickets = (names = ['Alpha', 'Delta', 'Eta', 'Theta'], year = 2027) => load(`<div id="page-content"><div class="video-overlay"><h2>Wacken</h2><p>28–31 July ${year} | Wacken, Germany</p></div><h2 class="woa-bandlist">${names.map(name => `<span class="band">${name} · </span>`).join('')}</h2><p>Metal in Wacken, Schleswig-Holstein.</p></div>`);
const wackenFixturePages = () => new Map([
  [wackenUrls.tickets, wackenFixtureTickets()],
  [wackenUrls.bands, load(`<script>const pString = '1'; t3vue.festival = '10'; if(pString === '1') { t3vue.ajaxUrls.list = '${wackenConcerts}'; }</script>`)],
  [wackenUrls.baseline, wackenNews('The Bullhead speaks one last time', '2026-08-01', '<p>Already confirmed bands (in alphabetical order):</p><p>Alpha, Beta and many more…</p><p>The Wacken Open Air 2027 will take place in July.</p>')],
  [wackenUrls.additions, wackenNews('3 New Bands for Wacken Open Air 2027!', '2026-11-17', '<p>Here are a few highlights:</p><p><strong>Gamma:</strong> Details.</p><p><strong>Also joining the line-up:</strong><br>Delta und Epsilon.</p>')],
  [wackenUrls.wackinger, wackenNews('2 New Acts: Wackinger Village 2027', '2026-12-06', '<p>2 new acts for the Wackinger Village at W:O:A 2027.</p><p><strong>Zeta, Eta</strong> will play.</p><p>See you there.</p><p><strong>Tickets</strong></p>')],
  [wackenNewsUrl, load('<section class="card-body"><a href="/en/news-details/ticket-sales/"><h3>Tickets</h3></a></section>')],
]);
const wackenFixtureRecord = (title, i) => ({
  artist: { title, uid: i + 1, pathSegment: title.toLowerCase(), events: [{ stage: 'from old edition' }] },
  festival: { uid: 11 }, performance: [{ uid: 1, title: 'Concert' }], detailLink: `/de/2026/line-up/${i}/`,
});
const wackenFixtureRecords = () => ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta'].map(wackenFixtureRecord);

test('Wacken concilia las altas con su catálogo oficial y separa Wackinger Village', async () => {
  const pages = wackenFixturePages();
  const records = wackenFixtureRecords();
  for (const kind of ['baseline', 'additions', 'wackinger']) assert.match(wackenUrls[kind], /\/en\/news-infos\/news-details\//);
  const run = () => replayWacken(async url => pages.get(url), async url => {
    assert.equal(url, wackenConcerts);
    return records;
  });
  const result = await run();
  assert.equal(result.baseline, 2);
  assert.equal(result.additions, 3);
  assert.equal(result.replayTotal, 5);
  assert.equal(result.duplicatesOnRepeat, 0);
  assert.equal(result.separateWackinger, 2);
  assert.deepEqual(result.withoutCohortInThisCheck, ['Theta']);
  assert.deepEqual(result.detailLinkYears, ['2026']);
  assert.equal(result.profileExample.url, `${wackenUrls.bands}#/bandfilter/gamma#artistdetail`);

  assert.equal(readWackenAnnouncement(wackenNews('2 New Bands for Wacken Open Air 2026!', '2026-11-17', '<p>Here are a few highlights:</p><p><strong>Gamma:</strong> Details.</p><p><strong>Also joining the line-up:</strong> Delta.</p>')), null);
  assert.equal(readWackenAnnouncement(wackenNews('2 New Bands for Wacken Open Air 2027!', '2026-11-17', '<p>Here are a few highlights:</p><p><strong>Gamma:</strong> Details.</p><p><strong>Also joining the line-up:</strong> Delta und Epsilon.</p>')), null);
  records[0].festival.uid = 12;
  await assert.rejects(run, /más de una edición/);
  records[0].festival.uid = 11;
  records.pop();
  records.pop();
  await assert.rejects(run, /no corrobora la ficha de «Eta»/);
});

test('el monitor diario de Wacken protege a los clientes v1 y solo publica altas corroboradas de la misma edición', async t => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'agenda-wacken-test-'));
  t.after(() => fs.rm(tmp, { recursive: true, force: true }));
  const file = path.join(tmp, 'catalog.json');
  const pages = wackenFixturePages();
  const records = wackenFixtureRecords();
  const download = async url => {
    if (url === wackenConcerts) return { ...page(JSON.stringify(records)), contentType: 'application/json' };
    if (!pages.has(url)) throw new Error('Temporalmente fuera de servicio');
    if (pages.get(url) === null) return { ...page('Not Found'), statusCode: 404 };
    return page(pages.get(url).html());
  };
  const run = (today, inputs = []) => refreshCatalog({ file, inputs, download, today });
  const read = async () => JSON.parse(await fs.readFile(file, 'utf8'));
  assert.throws(() => sourceProfile(wackenUrls.wackinger), /las entradas de 2027/);
  assert.equal((await run('2026-12-10', [wackenUrls.tickets])).lineups[0].additions, 0);
  const state = await read();
  assert.deepEqual(state.editions, []);
  assert.equal(state.wacken2027.startDate, '2027-07-28');
  assert.deepEqual(state.wacken2027.lineupWatch.updates, []);
  assert.equal(state.wacken2027.lineupWatch.artists.filter(artist => artist.area).length, 2);
  assert.ok(state.wacken2027.lineupWatch.artists.every(artist => !Object.hasOwn(artist, 'stage') && !artist.url.includes('/2026/')));

  Object.assign(records[0], {
    thumbnail: '/fileadmin/_processed_/a/b/alpha.jpg', spotifyartist: '1234567890123456789012',
    externalMediaSource: 'https://youtu.be/abcd1234ABC?t=9',
    networkuri: [
      { socialnetwork: { title: 'Instagram' }, uri: 'https://www.instagram.com/alpha/' },
      { socialnetwork: { title: 'Facebook' }, uri: 'https://example.test/alpha' },
    ],
  });
  records[0].artist.country = [{ shortNameEn: 'Finland' }];
  const enriched = await run('2026-12-10');
  assert.equal(enriched.changed, true);
  assert.equal(enriched.lineups[0].additions, 0);
  const saved = await read();
  const image = 'https://www.wacken.com/fileadmin/_processed_/a/b/alpha.jpg';
  assert.deepEqual(saved.wacken2027.lineupWatch.artists.find(artist => artist.name === 'Alpha').profile, {
    country: 'Finlandia', imageUrl: image, thumbnailUrl: image, spotifyUrl: 'https://open.spotify.com/artist/1234567890123456789012',
    youtubeUrl: 'https://www.youtube.com/watch?v=abcd1234ABC', instagramUrl: 'https://instagram.com/alpha',
  });
  records[0].thumbnail = 'https://other.example/fileadmin/_processed_/alpha.jpg';
  records.push(wackenFixtureRecord('Iota', 8));
  assert.equal((await run('2026-12-11')).lineups[0].pending, 1);
  assert.deepEqual(await read(), saved);
  pages.set(wackenUrls.tickets, wackenFixtureTickets(['Alpha', 'Delta', 'Eta', 'Theta', 'Iota']));
  assert.equal((await run('2026-12-11')).lineups[0].additions, 1);
  assert.equal((await run('2026-12-12')).changed, false);

test('normaliza al incorporar un perfil sin modificar la observación ni los datos ya publicados', () => {
  const { mergeLineup } = require('../catalog-lineup');
  const { mergeObservedArtistProfiles } = require('../catalog-artist-profiles');
  const input = { name: 'Alpha', url: 'https://festival.example/alpha',
    profile: { country: 'FRANCE', genre: 'BLACK-METAL / Black metal, THRASH METAL' } };
  const {registry} = mergeLineup(undefined, [input], '2026-12-29');
  assert.deepEqual(registry.artists[0].profile, { country: 'Francia', genre: 'Black metal, Thrash metal' });
  assert.equal(input.profile.country, 'FRANCE');
  const prior = { artists: [{ ...input, profile: { country: 'Bélgica' } }] };
  const merged = mergeObservedArtistProfiles(prior, [input]);
  assert.deepEqual(merged.registry.artists[0].profile, { country: 'Bélgica', genre: 'Black metal, Thrash metal' });
});
  const extraVillage = '/en/news-infos/news-details/more-wackinger/';
  pages.set(wackenNewsUrl, load(`<section class="card-body"><a href="${extraVillage}"><h3>2 New Acts: Wackinger Village 2027</h3></a></section>`));
  pages.set(new URL(extraVillage, wackenUrls.tickets).href, wackenNews('2 New Acts: Wackinger Village 2027', '2026-12-13', '<p>2 new acts for the Wackinger Village at W:O:A 2027.</p><p><strong>Iota, Kappa</strong></p>'));
  records.push(wackenFixtureRecord('Kappa', 9));
  const news = (await run('2026-12-13')).lineups[0];
  assert.equal(news.additions, 1);
  assert.equal(news.wackinger, 4);
  const latest = await read();
  assert.deepEqual(latest.wacken2027.lineupWatch.updates.map(item => item.detectedOn), ['2026-12-13', '2026-12-11']);
  assert.equal((await run('2026-12-14')).changed, false);


  const baselinePage = pages.get(wackenUrls.baseline);
  pages.set(wackenUrls.baseline, null);
  const failedAnchor = (await run('2026-12-14')).failures[0];
  assert.ok(failedAnchor.message.includes(wackenUrls.baseline));
  assert.match(failedAnchor.message, /HTTP 404/);
  assert.deepEqual(await read(), latest);
  pages.set(wackenUrls.baseline, baselinePage);

  records.forEach(artist => { artist.festival.uid = 12; });
  assert.match((await run('2026-12-14')).failures[0].message, /edición interna/);
  assert.deepEqual(await read(), latest);
  pages.set(wackenUrls.tickets, wackenFixtureTickets(undefined, 2028));
  assert.match((await run('2026-12-14')).failures[0].message, /no confirma julio de 2027/);
  assert.deepEqual(await read(), latest);
});

const copenhellArticle = (title, date, html) => load(`<main><article class="h-entry"><header><h1>${title}</h1><time datetime="${date}T08:00:00Z"></time></header>${html}</article></main>`);
const copenhellArtists = [['alfa', 'ALFA'], ['d-a-d', 'D-A-D'], ['gamma', 'GAMMA'], ['wyatt-e', 'WYATT E.']];
const copenhellHome = (year = 2027) => load(`<title>Copenhell metal festival in Copenhagen</title><section id="hero"><h1>See you</h1><div>REFSHALEØEN 23.-24-.25.-26. JUNE ${year}</div><a href="http://Copenhell.dk/program">Program</a></section>`);
const copenhellProgram = (artists = copenhellArtists) => load(`<main><div class="sort-lineup">${artists.map(([slug, name]) => `<a href="/artist/${slug}/"><span>Ons</span><h3>${name}</h3></a>`).join('')}<a href="https://example.test/artist/winter/"><h3>WINTER</h3></a></div><a href="/artist/special-event/"><h3>WINTER EVENT</h3></a></main>`);
const copenhellPages = () => new Map([
    [copenhellUrls.home, copenhellHome()],
    [copenhellUrls.program, copenhellProgram()],
    [copenhellUrls.baseline, copenhellArticle('Tickets', '2026-10-09', '<h2>COPENHELL 2027. These bands have been announced:</h2><p>ALFA – D-A-D</p>')],
    [copenhellUrls.additions, copenhellArticle('2 new bands ready for COPENHELL 2027', '2026-11-10', '<p>Today, COPENHELL can announce 2 new bands for the 2027 festival poster:</p><p>GAMMA and WYATT E.</p><h3>Full poster</h3><p>ALFA – GAMMA – D-A-D – WYATT E.</p>')],
    [copenhellUrls.winter, copenhellArticle('WHEN COPENHELL FREEZES OVER 2027 – TICKETS', '2026-11-27', '<h2>COPENHELL 2027. These bands have been announced:</h2><p>WINTER – COLD</p>')],
  ]);

test('el piloto de Copenhell reutiliza la comparación de carteles sin mezclar la noticia de invierno', async () => {
  const pages = copenhellPages();
  const run = () => replayCopenhell(async url => pages.get(url));
  const report = await run();
  assert.equal(report.baseline, 2);
  assert.equal(report.additions, 2);
  assert.equal(report.total, 4);
  assert.equal(report.duplicatesOnRepeat, 0);
  assert.equal(report.otherProgramEntries, 0);
  assert.equal(report.winterAccepted, false);

  pages.get(copenhellUrls.program)('a[href="/artist/wyatt-e/"]').remove();
  await assert.rejects(run, /WYATT E\./);
  assert.equal(readCopenhellAnnouncement(copenhellArticle('2 new bands ready for COPENHELL 2027', '2026-11-10',
    '<p>Today, COPENHELL can announce 2 new bands for the 2027 festival poster:</p><p>GAMMA.</p>')), null);
});

test('el catálogo da de alta Copenhell solo con un programa corroborado y distingue la primera carga de las novedades', async t => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'agenda-copenhell-test-'));
  t.after(() => fs.rm(tmp, { recursive: true, force: true }));
  const file = path.join(tmp, 'catalog.json');
  const pages = copenhellPages();
  const requested = new Set();
  const download = async url => {
    requested.add(url);
    if (!pages.has(url)) throw new Error('Temporalmente fuera de servicio');
    return page(pages.get(url).html());
  };
  const check = (day, inputs = []) => refreshCatalog({ file, inputs, download, today: day });
  const state = async () => JSON.parse(await fs.readFile(file, 'utf8')).editions[0];
  assert.throws(() => sourceProfile(copenhellUrls.winter), /evento paralelo/);
  assert.equal(sourceProfile('https://copenhell.dk/en/').source, copenhellUrls.home);

  pages.set(copenhellUrls.program, copenhellProgram(copenhellArtists.slice(0, 3)));
  const invalid = await check(today, [copenhellUrls.home]);
  assert.equal(invalid.count, 0);
  assert.equal(invalid.changed, false);

  pages.set(copenhellUrls.program, copenhellProgram());
  const first = await check(today, [copenhellUrls.home]);
  assert.deepEqual(first.lineups, [{ edition: 'copenhell-2027', artists: 4, additions: 0 }]);
  const baseline = await state();
  assert.equal(baseline.startDate, '2027-06-23');
  assert.equal(baseline.endDate, '2027-06-26');
  assert.equal(baseline.venue, 'Refshaleøen');
  assert.equal(baseline.country, 'DK');
  assert.equal(baseline.timezone, 'Europe/Copenhagen');
  assert.deepEqual(baseline.lineupWatch.updates, []);
  assert.deepEqual(baseline.lineupWatch.artists.map(artist => artist.name), ['ALFA', 'D-A-D', 'GAMMA', 'WYATT E.']);
  assert.equal(requested.has(copenhellUrls.winter), false);

  const program = pages.get(copenhellUrls.program);
  program('a[href="/artist/alfa/"]').prepend('<img src="/wp-content/uploads/2026/11/alfa.jpg" srcset="https://other.example/alfa.jpg 250w, /wp-content/uploads/2026/11/alfa-300.jpg 300w, /wp-content/uploads/2026/11/alfa-768.jpg 768w">');
  const enriched = await check(today);
  assert.equal(enriched.lineups[0].additions, 0);
  assert.deepEqual((await state()).lineupWatch.artists[0].profile, {
    imageUrl: 'https://copenhell.dk/wp-content/uploads/2026/11/alfa-768.jpg',
    thumbnailUrl: 'https://copenhell.dk/wp-content/uploads/2026/11/alfa-300.jpg',
  });
  assert.equal((await check(today)).changed, false);

  requested.clear();
  const next = [...copenhellArtists, ['delta', 'DELTA']];
  pages.set(copenhellUrls.program, copenhellProgram(next));
  assert.deepEqual((await check('2026-12-10')).lineups, [{ edition: 'copenhell-2027', artists: 5, additions: 1 }]);
  assert.deepEqual([...requested], [copenhellUrls.home, copenhellUrls.program]);
  assert.equal((await check('2026-12-11')).changed, false);
  const saved = await state();
  assert.deepEqual(saved.lineupWatch.updates, [{ detectedOn: '2026-12-10', urls: ['https://copenhell.dk/artist/delta'] }]);

  pages.set(copenhellUrls.program, copenhellProgram(next.slice(0, 2)));
  assert.ok((await check('2026-12-12')).failures.length);
  assert.deepEqual(await state(), saved);
  pages.set(copenhellUrls.home, copenhellHome(2028));
  assert.ok((await check('2026-12-12')).failures.length);
  assert.deepEqual(await state(), saved);
});

test('el Resu publica solo cambios inequívocos, los guarda y conserva el cartel si falla la fuente', async t => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'agenda-resu-test-'));
  t.after(() => fs.rm(tmp, { recursive: true, force: true }));
  const file = path.join(tmp, 'catalog.json');
  const official = 'https://www.resurrectionfest.es';
  const article = (title, body, date = '2026-12-09') => page(`<meta property="article:published_time" content="${date}T08:30:00Z"><main><h2 class="section__title">${title}</h2><div class="content__wrapper">${body}</div></main>`);
  const item = (slug, title) => `<a class="section__news-item" href="/${slug}/"><span class="news-item-title">${title}</span></a>`;
  const archive = (...items) => page(`<main>${items.join('')}</main>`);
  const title = 'Resurrection Fest EG 2027: 2 nuevas bandas';
  const seen = new Set();
  const pages = new Map([
    [resuNews, archive(item('alta', title), item('imagen', title),
      item('anterior', 'Resurrection Fest EG 2026: 2 nuevas bandas'),
      item('gira', 'Route Resurrection Fest EG 2027: 2 nuevas bandas'))],
    [resuSeed.source, article('Resurrection Fest EG 2027: primeros artistas', resuSeed.artists.map(name => `<p>${name}</p>`).join(''), '2026-11-05')],
    [official + '/alta/', article(title, '<ul><li>Evanescence</li><li>Prueba Ámbar</li></ul>')],
    [official + '/imagen/', article(title, '<img alt="Cartel 2027">')],
  ]);
  const options = { file, watchResurrection: true, today: '2026-12-10', download: async url => {
    seen.add(url);
    if (!pages.has(url)) throw new Error('Temporalmente fuera de servicio');
    return pages.get(url);
  } };
  const read = async () => JSON.parse(await fs.readFile(file, 'utf8')).resurrectionLineup;
  assert.equal((await refreshCatalog(options)).changed, true);
  const first = await read();
  assert.deepEqual(first.changes, [{ kind: 'addition', artist: 'Prueba Ámbar', source: official + '/alta/', publishedOn: '2026-12-09', detectedOn: '2026-12-10' }]);
  assert.equal(first.pending[0].source, official + '/imagen/');
  assert.equal(seen.has(official + '/anterior/'), false);
  assert.equal(seen.has(official + '/gira/'), false);
  assert.equal((await refreshCatalog(options)).changed, false);
  pages.delete(resuNews);
  assert.ok((await refreshCatalog(options)).failures.some(f => f.source === resuNews));
  assert.deepEqual(await read(), first);

  const cancellation = 'Resurrection Fest EG 2027: Prueba Ámbar cancela su actuación';
  const vague = 'Resurrection Fest EG 2027: Evanescence no estará solo';
  pages.set(resuNews, archive(item('baja', cancellation), item('vago', vague)));
  pages.set(official + '/baja/', article(cancellation, '<p><strong>Prueba Ámbar</strong> cancela su actuación.</p>', '2026-12-10'));
  assert.equal((await refreshCatalog(options)).changed, true);
  assert.equal((await read()).changes.at(-1).kind, 'cancellation');
  assert.equal((await refreshCatalog(options)).changed, false);
});

test('elige el cartel oficial más reciente del Resu aunque la imagen móvil esté atrasada', async () => {
  const poster = (revision, year = 27) => '/wp-content/uploads/2026/12/RF' + year + '-Cartel-Logos-v' + revision + '-promo.jpg';
  const lineup = (wide, mobile) => load('<section id="lineup">' +
    '<img alt="Lineup" class="d-lg-none" data-lazy-src="' + mobile + '" src="placeholder.svg">' +
    '<img alt="Lineup" src="' + wide + '">' +
    '<img alt="Lineup" src="https://elsewhere.test' + poster(99) + '"></section>');
  const first = await refreshPosters([], [], today, async () => lineup(poster(7), poster(2)));
  assert.equal(first.posters.length, 1);
  assert.equal(first.posters[0].editionId, 'resurrection-fest-2027');
  assert.ok(first.posters[0].image.endsWith(poster(7)));
  const unchanged = await refreshPosters([], first.posters, '2026-12-10', async () => lineup(poster(6), poster(12, 26)));
  assert.deepEqual(unchanged.posters, first.posters);
  const updated = await refreshPosters([], unchanged.posters, '2026-12-10', async () => lineup(poster(8), poster(7)));
  assert.ok(updated.posters[0].image.endsWith(poster(8)));
  const broken = await refreshPosters([], updated.posters, '2026-12-11',
    async () => lineup(poster(9), poster(7)), async () => false);
  assert.deepEqual(broken.posters, updated.posters);
  const unavailable = await refreshPosters([], updated.posters, '2026-12-11', async () => { throw new Error('Temporalmente fuera de servicio'); });
  assert.deepEqual(unavailable.posters, updated.posters);
});

test('filtra imágenes no oficiales, ediciones incorrectas y carteles ambiguos', () => {
  const hell = { id: 'hellfest-2027', festivalId: 'hellfest' };
  const url = 'https://hellfest-bucket.fra1.digitaloceanspaces.com/medium_FULL_LINE_UP_ABSOLUTE_EDITION_2027_abc.jpg';
  const poster = src => '<img class="content__home-img" src="' + src + '">';
  const hellPage = (title, images) => load('<title>Hellfest ' + title + '</title>' + images.map(poster).join(''));
  assert.equal(readPoster(hellPage(2027, [url.replace('FULL_', 'CARROUSEL_FULL_'), url]), hell).image, url);
  assert.equal(readPoster(hellPage(2028, [url]), hell), null);
  assert.equal(readPoster(hellPage(2027, [url, url.replace('abc', 'xyz')]), hell), null);
  const gmm = { id: 'graspop-metal-meeting-2027', festivalId: 'graspop-metal-meeting' };
  const graspopPage = year => load('<title>Graspop 2026</title><meta property="og:title" content="' + year + '">' +
    '<div class="act-poster"><img src="/media/cache/default_history/upload/media/example.webp"></div>');
  assert.match(readPoster(graspopPage(2027), gmm).image, /^https:\/\/www.graspop.be\//);
  assert.equal(readPoster(graspopPage(2026), gmm), null);
});

test('comprueba la firma de la imagen aunque el servidor no declare su tipo', () => {
  const body = Buffer.from('524946465665050057454250', 'hex');
  assert.equal(isPosterResponse({ statusCode: 200, body }), true);
  assert.equal(isPosterResponse({ statusCode: 404, body }), false);
  assert.equal(isPosterResponse({ statusCode: 200, contentType: 'text/html', body }), false);
  assert.equal(isPosterResponse({ statusCode: 200, contentType: 'image/webp', body: Buffer.from('<html>no encontrado</html>') }), false);
});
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

test('El alta de Studio consulta Spotify tras validar el cartel, sin modificar la edición ni impedir el alta si falla', async () => {
  const download = async url => {
    if (url === hellfest) return hellfestPage();
    if (url === hellfestLineup) return hellfestRoster();
    throw new Error('Artist metadata unavailable');
  };
  const original = await discoverFestival(hellfest, { download });
  const options = { download, today, photoReview: async candidate => {
    assert.equal(candidate.lineupWatch.artists.length, exampleArtists.length);
    return { total: candidate.lineupWatch.artists.length, counts: { spotify: 1 } };
  } };
  const reviewed = await previewFestivalIntake(hellfest, options);
  assert.deepEqual(reviewed.edition, original);
  assert.deepEqual(reviewed.spotifyPhotoReview, { total: exampleArtists.length, counts: { spotify: 1 } });
  const failed = await previewFestivalIntake(hellfest, { ...options, photoReview: async () => { throw Error('unavailable'); } });
  assert.deepEqual(failed, { edition: original, spotifyPhotoReview: { unavailable: true } });
  const normal = await previewFestivalIntake(hellfest, { download, today });
  assert.deepEqual(normal, { edition: original });
  const complete = await previewFestivalIntake(hellfest, { download: async url => url === hellfest + 'news'
    ? page([1, 2, 3].map(n => `<a class="article-card" href="/news/story-${n}"><h2 class="article-card-title">News ${n}</h2></a>`).join('')) : download(url),
    today, checkCompleteness: true, identityReview: async candidate => ({ total: candidate.lineupWatch.artists.length, counts: { review: 1 } }),
    qualityReview: async (candidate, identities) => {
      assert.equal(candidate.lineupWatch.artists.length, exampleArtists.length);
      assert.equal(identities.total, exampleArtists.length);
      return {total: identities.total, counts: {pending: identities.total}};
    } });
  assert.deepEqual(complete.edition, original);
  assert.equal(complete.intakeReview.roster, exampleArtists.length);
  assert.equal(complete.intakeReview.news.status, 'complete');
  assert.equal(complete.intakeReview.news.items.length, 3);
  assert.equal(complete.intakeReview.festival.logo, 'pending');
  assert.equal(complete.intakeReview.coverage.country.count, 0);
  assert.equal(complete.intakeReview.photos, null);
  assert.equal(complete.identities.total, exampleArtists.length);
  assert.equal(complete.quality.counts.pending, exampleArtists.length);
  const qualityFailed = await previewFestivalIntake(hellfest, {download, today, qualityReview: async () => { throw Error('unavailable'); }});
  assert.deepEqual(qualityFailed, {edition: original, quality: {unavailable: true}});
  const independent = await previewFestivalIntake(hellfest, { ...options, checkCompleteness: true });
  assert.equal(independent.intakeReview.news.status, 'unavailable');
  assert.equal(independent.spotifyPhotoReview.total, exampleArtists.length);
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
  const loadPage = async url => url === hellfestLineup ? hellfestRoster() : hellfestPage();
  const initialLineup = { edition: 'hellfest-2027', artists: 4, additions: 0 };
  assert.deepEqual(await refresh(loadPage, [hellfest]), { changed: true, failures: [], count: 1, lineups: [initialLineup] });
  const original = await fs.readFile(file, 'utf8');
  assert.deepEqual(await refresh(loadPage, [hellfest]), { changed: false, failures: [], count: 1, lineups: [initialLineup] });
  const unavailable = await refresh(async () => { throw new Error('Temporalmente fuera de servicio'); });
  assert.equal(unavailable.failures[0].needsReview, false);
  const inconsistent = await refresh(async () => hellfestPage(18));
  assert.equal(inconsistent.failures[0].needsReview, true);
  assert.equal(await fs.readFile(file, 'utf8'), original);
  assert.deepEqual(await refresh(async url => url === hellfestLineup ? hellfestRoster(exampleArtists, 2028) : hellfestPage(17, 2028)),
    { changed: true, failures: [], count: 2, lineups: [{ ...initialLineup, edition: 'hellfest-2028' }] });
  assert.equal((await refresh(loadPage)).changed, false);
  assert.equal(JSON.parse(await fs.readFile(file, 'utf8')).editions[1].id, 'hellfest-2028');
});

test('Hellfest reconoce nombres de las imágenes y elimina enlaces duplicados o ajenos', async () => {
  const edition = { lineup: hellfestLineup, startDate: '2027-06-17', festivalId: 'hellfest' };
  const extra = '<a class="lineup__stage-artist-img" href="/artiste/headliner"><img alt="Headliner"></a>' +
    '<a class="lineup__stage-artist-name" href="/artiste/alpha/?tracking=1">Alpha</a>' +
    '<a class="lineup__stage-artist-name" href="https://elsewhere.example/artiste/false">No es oficial</a>';
  const artists = await readLineup(edition, async (url, maxBytes) => {
    assert.equal(url, hellfestLineup);
    assert.ok(maxBytes > 2 * 1024 * 1024);
    return fixturePage(hellfestRoster(exampleArtists, 2027, extra));
  });
  assert.equal(artists.length, 5);
  assert.ok(artists.some(artist => artist.name === 'Headliner' && artist.url === hellfest + 'artiste/headliner'));
  await assert.rejects(readLineup(edition, async () => fixturePage(hellfestRoster(exampleArtists, 2026))), /no confirma el año/);
});

test('Hellfest vincula las fotos del cartel a la ficha exacta y conserva el registro anterior', async t => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'agenda-hellfest-media-'));
  t.after(() => fs.rm(tmp, { recursive: true, force: true }));
  const file = path.join(tmp, 'catalog.json');
  const photo = 'https://assets.fragolabs.com/signed-token/rs:fit:1000:0:0/plain/upload/362d8ede-7c2a-49e8-b16c-53e3058c26ab.jpg@jpg';
  const logo = 'https://hellfest-bucket.fra1.digitaloceanspaces.com/small_alpha_123.png';
  const table = [
    ['ShallowReactive', 1], { data: 2 }, ['ShallowReactive', 3], { 'page-lineup-fr--': 4 },
    { subtitle: 5, artist_days: 6 }, 'hellfest 2027', [7], { artists: 8 }, [9, 10, 11],
    { slug: 12, title: 13, fragolabs_raw: 14, logo: 15 },
    { slug: 16, title: 17, fragolabs_raw: 14 },
    { slug: 18, title: 19, fragolabs_raw: 20 },
    'alpha', 'Alpha', { image: 21 }, { formats: 22 },
    'beta', 'Un homónimo incorrecto', 'gamma', 'Gamma', { image: 24 },
    photo, { small: 23 }, { url: 25 }, photo.replace('assets.fragolabs.com', 'other.example'), logo,
  ];
  let lineup = hellfestRoster();
  const run = (inputs = []) => refreshCatalog({ file, inputs, today,
    download: async url => url === hellfestLineup ? lineup : hellfestPage() });
  const read = async () => JSON.parse(await fs.readFile(file, 'utf8')).editions[0].lineupWatch;
  assert.equal((await run([hellfest])).lineups[0].additions, 0);
  const fixture = () => hellfestRoster(exampleArtists, 2027, '<script id="__NUXT_DATA__" type="application/json" data-ssr="true">' +
    JSON.stringify(table) + '</script>');
  table[5] = 'hellfest 2026';
  lineup = fixture();
  assert.equal((await run()).changed, false);
  table[5] = 'hellfest 2027';
  lineup = fixture();
  const update = await run();
  assert.equal(update.lineups[0].additions, 0);
  assert.equal(update.changed, true);
  const saved = await read();
  assert.deepEqual(saved.updates, []);
  assert.deepEqual(saved.artists[0].profile, { imageUrl: photo, thumbnailUrl: photo, logoUrl: logo });
  assert.ok(saved.artists.slice(1).every(artist => !artist.profile));
  assert.equal((await run()).changed, false);
  lineup = hellfestRoster();
  assert.equal((await run()).changed, false);
  assert.deepEqual(await read(), saved);
});

test('Graspop comprueba el año del cartel y el cruce entre la portada y el listado', async () => {
  const edition = { lineup: graspopLineup, source: graspop, startDate: '2027-06-17', festivalId: 'graspop-metal-meeting' };
  const official = async url => url === graspopPoster
    ? fixturePage(page('<meta property="og:title" content="2027">')) : fixturePage(gmmRoster());
  const artists = await readLineup(edition, official);
  assert.deepEqual(artists.map(artist => artist.name), ['Alpha', 'Béta', 'Delta', 'Gamma']);
  await assert.rejects(readLineup(edition, async url => url === graspop
    ? fixturePage(gmmRoster([['different', 'Cartel distinto']])) : official(url)), /no coincide/);
  await assert.rejects(readLineup(edition, async url => url === graspopPoster
    ? fixturePage(page('<meta property="og:title" content="2026">')) : official(url)), /no confirma el año/);
});

test('un artista nuevo se registra una sola vez; una lectura parcial no borra el historial', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agendafest-catalog-lineup-'));
  const file = path.join(directory, 'catalog.json');
  t.after(async () => { await fs.unlink(file); await fs.rmdir(directory); });
  const refresh = (artists, date, inputs = []) => refreshCatalog({
    file, inputs, today: date,
    download: async url => url === hellfestLineup ? hellfestRoster(artists) : hellfestPage(),
  });
  const saved = async () => JSON.parse(await fs.readFile(file, 'utf8')).editions[0].lineupWatch;
  assert.equal((await refresh(exampleArtists, today, [hellfest])).lineups[0].additions, 0);
  assert.deepEqual((await saved()).updates, []);
  const updated = [...exampleArtists.filter(([id]) => id !== 'delta' && id !== 'beta'), ['beta-renamed', 'BETA'], ['epsilon', 'Épsilon']];
  assert.equal((await refresh(updated, '2026-12-09')).lineups[0].additions, 1);
  const after = await saved();
  assert.equal(after.artists.length, 5);
  assert.deepEqual(after.updates, [{ detectedOn: '2026-12-09', urls: [hellfest + 'artiste/epsilon'] }]);
  assert.equal((await refresh([...exampleArtists, ['epsilon', 'Épsilon']], '2026-12-10')).changed, false);
  assert.equal((await refresh([['fake', 'No confirmar en una página parcial']], '2026-12-11')).failures.length, 1);
  assert.deepEqual(await saved(), after);
  const second = [...exampleArtists, ['epsilon', 'Épsilon'], ['zeta', 'Zeta']];
  assert.equal((await refresh(second, '2026-12-12')).lineups[0].additions, 1);
  assert.deepEqual((await saved()).updates.map(batch => batch.detectedOn), ['2026-12-12', '2026-12-09']);
});

test('no sustituye la fuente registrada ni añade un alta de una edición antigua', async () => {
  const entry = await discoverFestival(hellfest, { download: async () => hellfestPage() });
  const current = { version: 1, editions: [entry] };
  assert.throws(() => mergeEdition(current, { ...entry, source: sampleSource }, today), /contradice/);
  assert.throws(() => mergeEdition({ version: 1, editions: [] }, entry, '2027-06-21'), /finalizada/);
});

const hellfestArtist = (name, links = '') => '<div class="artist__head"><h1 class="artist__title">' + name +
  '</h1><div class="artist__cat">Mathcore</div><div class="artist__country">USA</div></div>' +
  '<header><a href="https://www.facebook.com/hellfest">Festival</a></header><div class="artist__socials">' + links + '</div>';

test('solo toma datos de la ficha exacta y excluye redes globales, enlaces ambiguos y contenido editorial', () => {
  const artist = { name: 'Alpha', url: hellfest + 'artiste/alpha' };
  const build = (name, extras = '') => load(hellfestArtist(name,
    '<a href="https://www.instagram.com/alpha/">Instagram</a><a href="https://www.facebook.com/alpha/">Facebook</a>' +
    '<a href="https://www.facebook.com/another-band">Facebook 2</a><a href="https://instagram.com.other.example/alpha">Falso</a>') +
    '<div class="artist__video"><iframe src="https://www.youtube.com/embed/abcdefghijk"></iframe></div>' +
    '<article><p>Texto editorial que no se copia.</p><img src="https://example.test/alpha.jpg"></article>' + extras);
  const edition = { festivalId: 'hellfest' };
  assert.deepEqual(readArtistProfile(edition, artist, build('ALPHA')), {
    genre: 'Mathcore', country: 'USA', instagramUrl: 'https://instagram.com/alpha', youtubeUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
  });
  assert.equal(readArtistProfile(edition, artist, build('Alpha Cover Band')), undefined);
  assert.equal(readArtistProfile(edition, artist, build('ALPHA', '<link rel="canonical" href="https://hellfest.fr/artiste/beta">')), undefined);
  assert.equal(readArtistProfile(edition, { ...artist, url: 'https://example.test/artiste/alpha' }, build('ALPHA')), undefined);
});

test('Graspop extrae los datos de la banda, no los de la actuación, y normaliza Spotify sin consultarlo', () => {
  const artist = { name: 'Alpha', url: graspop + '/bands/alpha' };
  const $ = load('<div class="artist-head__content"><h1>Alpha</h1></div><dl class="artist-head__info">' +
    '<dt>Genre</dt><dd>Metal</dd><dt>Country</dt><dd>United Kingdom</dd><dt>Stage</dt><dd>Marquee</dd></dl>' +
    '<div class="artist-head__socials"><a title="website" href="https://alpha.example/">Web</a>' +
    '<a href="https://open.spotify.com/artist/1234567890123456789012?autoplay_ok=1">Spotify</a></div>');
  assert.deepEqual(readArtistProfile({ festivalId: 'graspop-metal-meeting' }, artist, $), {
    genre: 'Metal', country: 'United Kingdom', officialWebsite: 'https://alpha.example/',
    spotifyUrl: 'https://open.spotify.com/artist/1234567890123456789012',
  });
});

test('limita el lote, reanuda en otro artista y mantiene los enlaces si luego cambian', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'agendafest-catalog-profiles-'));
  const file = path.join(directory, 'catalog.json');
  t.after(async () => { await fs.unlink(file); await fs.rmdir(directory); });
  const checked = [];
  const run = (date, instagram = 'alpha', limit = 1, year = 2027) => refreshCatalog({
    file, inputs: [hellfest], profileBudget: limit, today: date,
    download: async (url, maxSize, redirects, origin) => {
      assert.equal(origin, 'https://hellfest.fr');
      if (url === hellfest) return hellfestPage(17, year);
      if (url === hellfestLineup) return hellfestRoster(year === 2027 ? exampleArtists : [['new', 'New band']], year);
      checked.push(url);
      if (url.endsWith('/alpha')) return page(hellfestArtist('ALPHA', '<a href="https://instagram.com/' + instagram + '">IG</a>'));
      throw new Error('Temporalmente fuera de servicio');
    },
  });
  const first = await run(today);
  assert.deepEqual(first.lineups[0].profiles, { checked: 1, enriched: 1, pending: 0, conflicts: 0 });
  assert.deepEqual(checked, [hellfest + 'artiste/alpha']);
  assert.equal((await run(today, 'fake', 20)).lineups[0].profiles.pending, 3);
  assert.equal((await run('2026-12-09')).lineups[0].profiles.checked, 0);
  const later = await run('2027-01-30', 'anotherband', 20);
  assert.equal(later.lineups[0].profiles.conflicts, 1);
  const saved = JSON.parse(await fs.readFile(file, 'utf8')).editions[0].lineupWatch;
  assert.equal(saved.artists[0].profile.instagramUrl, 'https://instagram.com/alpha');
  assert.equal(saved.artists[1].profile, undefined);
  assert.deepEqual(saved.updates, []);
  const newEdition = await run('2027-07-01', 'differentband', 20, 2028);
  assert.equal(newEdition.lineups[0].edition, 'hellfest-2028');
  const state = JSON.parse(await fs.readFile(file, 'utf8'));
  assert.deepEqual(state.editions.find(entry => entry.id === 'hellfest-2027').lineupWatch, saved);
  assert.deepEqual(state.editions.find(entry => entry.id === 'hellfest-2028').lineupWatch.artists.map(artist => artist.name), ['New band']);
});

test('el resumen distingue consulta parcial de éxito y muestra la última consulta guardada', () => {
  const report = {
    count: 4, failures: [{ source: 'https://www.wacken.com/en/tickets-shop/tickets-2027/',
      message: 'No se pudo leer la página', needsReview: false }],
    lineups: [{ edition: 'hellfest-2027', artists: 307, additions: 0 }],
    resurrection: { changes: 0, pending: [] },
    news: [{ edition: 'wacken-open-air-2027', checkedAt: '2026-12-19T14:17:08Z', count: 3 }],
  };
  const partial = formatConsultationSummary(report);
  assert.match(partial, /Consulta parcial/);
  assert.match(partial, /www.wacken.com/);
  assert.match(partial, /Próxima consulta/);
  assert.match(partial, /hellfest-2027 \| 307 \| 0/);
  assert.match(partial, /último registro válido/);
  assert.match(partial, /2026-12-19T14:17:08Z/);
  assert.match(formatConsultationSummary({ ...report, failures: [] }), /Sin fallos registrados/);
  const review = formatConsultationSummary({ ...report, failures: [{ source: 'a|b', message: '<html>\nfallo', needsReview: true }] });
  assert.match(review, /Revisión requerida/);
  assert.match(review, /a&#124;b/);
  assert.match(review, /&lt;html&gt; fallo/);
  assert.doesNotMatch(review, /<html>/);
});

test('Hellfest conserva día y escenario por columna oficial, sin inventar horas ni aceptar encabezados incoherentes', async () => {
  const edition = { lineup: hellfestLineup, startDate: '2027-06-17', endDate: '2027-06-18', festivalId: 'hellfest' };
  const link = (slug, name) => `<a class="lineup__stage-artist-name" href="/artiste/${slug}">${name}</a>`;
  const row = (stage, html) => `<div class="lineup__stage-day"><div class="lineup__stage-title"><span>${stage}</span></div>${html}</div>`;
  const fixture = (first = 'jeudi 17 juin', second = 'vendredi 18 juin', year = 2027, conflict = false) => load(
    `<div class="device-content"><div class="subtitle">hellfest ${year}</div></div>
    <div class="lineup__stages-container"><div class="lineup__stages_days"><div>${first}</div><div>${second}</div></div>
    <div class="lineup__stage">${row('MAINSTAGE 1', link('alpha', 'Alpha'))}${row('MAINSTAGE 1', link('beta', 'Béta'))}</div>
    <div class="lineup__stage">${row('VALLEY', link('gamma', 'Gamma'))}${row('VALLEY', conflict ? link('alpha', 'Alpha') : '')}</div></div>`);
  const result = await readLineup(edition, async () => fixture());
  assert.deepEqual(result.map(a => [a.name, a.programme]), [
    ['Alpha', { date: '2027-06-17', stage: 'MAINSTAGE 1' }],
    ['Béta', { date: '2027-06-18', stage: 'MAINSTAGE 1' }],
    ['Gamma', { date: '2027-06-17', stage: 'VALLEY' }],
  ]);
  assert.equal((await readLineup(edition, async () => fixture('vendredi 18 juin', 'jeudi 17 juin'))).some(a => a.programme), false);
  assert.equal((await readLineup(edition, async () => fixture(undefined, undefined, 2027, true)))[0].programme, undefined);
  await assert.rejects(readLineup(edition, async () => fixture(undefined, undefined, 2026)), /no confirma el año/);
});

test('Graspop usa día y escenario de la ficha exacta y permite un día sin escenario', async () => {
  const edition = { lineup: graspopLineup, source: graspop, startDate: '2027-06-17', endDate: '2027-06-20', festivalId: 'graspop-metal-meeting' };
  const roster = (timings) => load(exampleArtists.map(([id, name], i) =>
    `<a class="artist__link" href="/en/bands/${id}"><h2 class="artist__name">${name}</h2><span class="artist__timing">${timings[i]}</span></a>`).join(''));
  const list = roster(['Thursday • Metal Dome', 'Sunday', 'Monday • Marquee', 'Friday • <span>North Stage</span>']);
  const pages = async url => url === graspopPoster ? load('<meta property="og:title" content="2027">') : list;
  const result = await readLineup(edition, pages);
  assert.deepEqual(result.map(a => a.programme), [
    { date: '2027-06-17', stage: 'Metal Dome' }, { date: '2027-06-20' },
    { date: '2027-06-18', stage: 'North Stage' }, undefined,
  ]);
  const { mergeLineup } = require('../catalog-lineup');
  const first = mergeLineup(undefined, result, '2026-12-20');
  const existing = { ...first.registry, artists: first.registry.artists.map(a => ({ ...a, profile: { country: 'Belgium' } })) };
  const repeated = mergeLineup(existing, result, '2026-12-21');
  assert.equal(repeated.registry, existing);
  assert.equal(repeated.additions, 0);
  const missing = result.map(({ programme, ...artist }) => artist);
  assert.equal(mergeLineup(existing, missing, '2026-12-22').registry, existing);
  const changed = result.map((a, i) => i === 0 ? { ...a, programme: { date: '2027-06-18', stage: 'Marquee' } } : a);
  const updated = mergeLineup(existing, changed, '2026-12-22');
  assert.equal(updated.additions, 0);
  assert.deepEqual(updated.registry.updates, []);
  assert.deepEqual(updated.registry.artists[0].programme, { date: '2027-06-18', stage: 'Marquee', updatedOn: '2026-12-22' });
  assert.equal(updated.registry.artists[0].profile.country, 'Belgium');
  assert.equal(mergeLineup(updated.registry, result, '2026-12-21').registry, updated.registry);
});

test('Una actualización parcial de la programación conserva escenario del mismo día, pero no lo arrastra a otro día', () => {
  const { mergeProgramme } = require('../catalog-programme');
  const previous = { date: '2027-06-17', stage: 'Marquee', updatedOn: '2026-12-20' };
  assert.equal(mergeProgramme(previous, { date: previous.date }, '2026-12-21'), previous);
  assert.deepEqual(mergeProgramme(previous, { date: '2027-06-19' }, '2026-12-21'),
    { date: '2027-06-19', updatedOn: '2026-12-21' });
});

test('El resumen distingue la cobertura observada de los días conservados en la programación parcial', () => {
  const summary = formatConsultationSummary({ failures: [], count: 1, lineups: [
    { edition: 'hellfest-2027', artists: 307, additions: 0, programme: { observed: 298, retained: 307 } },
  ] });
  assert.match(summary, /Programación parcial: día confirmado \(sin horarios\)/);
  assert.match(summary, /hellfest-2027 \| 298 \| 307/);
});

test('Spanish reviewed posters register 90 assignments once, then retain the whole snapshot on a changed image', async () => {
  const { profiles, inputs } = require('../catalog-spanish');
  const { createHash } = require('node:crypto');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'af-spanish-'));
  const file = path.join(dir, 'catalog.json');
  const z = profiles['zliverock.com'], l = profiles['leyendasdelrockfestival.com'];
  const originalHashes = [z.hash, l.hash];
  const fixture = Buffer.from('89504e470d0a1a0a00000000', 'hex');
  z.hash = l.hash = createHash('sha256').update(fixture).digest('hex');
  let changed = false;
  const zNames = z.groups.flatMap(group => group[2].split('|'));
  const pages = new Map([
    [z.source, page(`<title>Z! Live 2027</title><img src="${z.image}">`)],
    [z.lineup, page('<title>Artistas Z! live 2027</title>' + zNames.map((name, i) =>
      `<a rel="bookmark" title="Más info ${name}" href="https://zliverock.com/artistas/probe-${i}/">Más info</a>`).join(''))],
    [l.source, page('<title>Leyendas del Rock 2027</title>')],
    [l.lineup, page(`<title>Line up 2027</title><img src="${l.image}">`)],
  ]);
  let requests = 0;
  const download = async url => {
    requests++;
    if (pages.has(url)) return pages.get(url);
    if (url === z.image || url === l.image) return { statusCode: 200, contentType: 'image/png',
      body: changed && url === l.image ? Buffer.concat([fixture, Buffer.from('changed')]) : fixture };
    throw new Error('Unplanned source: ' + url);
  };
  try {
    const first = await refreshCatalog({ file, inputs, download, today: '2026-12-20' });
    assert.equal(first.count, 2);
    assert.deepEqual(first.failures, []);
    assert.deepEqual(first.lineups.map(item => item.artists), [30, 60]);
    assert.equal(requests, 6);
    const saved = await fs.readFile(file, 'utf8');
    const entries = JSON.parse(saved).editions;
    const zEdition = entries.find(e => e.id === 'z-live-2027');
    const lEdition = entries.find(e => e.id === 'leyendas-del-rock-2027');
    assert.equal(zEdition.lineupWatch.artists.find(a => a.name === 'Amon Amarth').programme.stage, 'Silver Stage');
    assert.equal(lEdition.posterLineup.artists.filter(a => a.programme.stage === 'New Rock Stage').length, 28);
    assert.equal(lEdition.posterLineup.artists.filter(a => a.programme.date === '2027-08-14').length, 15);
    assert.equal(lEdition.posterLineup.artists.find(a => a.name === 'Saxon').programme.stage, undefined);
    const again = await refreshCatalog({ file, inputs, download, today: '2026-12-21' });
    assert.equal(again.changed, false);
    changed = true;
    const altered = await refreshCatalog({ file, inputs, download, today: '2026-12-22' });
    assert.equal(altered.failures.length, 1);
    assert.equal(altered.failures[0].needsReview, true);
    assert.equal(await fs.readFile(file, 'utf8'), saved);
  } finally {
    [z.hash, l.hash] = originalHashes;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('Fuentes oficiales de Studio: procedencia, lectura pública y acceso restringido', async () => {
  const { officialSource, readOfficialSource } = require('../official-source');
  const source = officialSource('https://www.instagram.com/p/ABC/?igsh=abc#more');
  assert.equal(source.url, 'https://www.instagram.com/p/ABC/');
  assert.equal(source.kind, 'social');
  assert.equal(officialSource('https://m.facebook.com/permalink.php?story_fbid=123&id=4&fbclid=5').url, 'https://m.facebook.com/permalink.php?story_fbid=123&id=4');
  assert.equal(officialSource('https://instagram.com.example.org/fest').kind, 'web');
  for (const bad of ['https://instagram.com/', 'http://x.com/fest', 'file:///test', 'https://user:pass@facebook.com/fest']) assert.throws(() => officialSource(bad));
  assert.throws(() => officialSource(source.url, 'a'.repeat(12001)));
  const transaction = { source, resourceUploads: [] };
  const page = description => async (url, max, redirects, origin) => {
    assert.equal(origin, 'https://www.instagram.com');
    return { statusCode: 200, contentType: 'text/html; charset=UTF-8', body: Buffer.from('<meta property="og:description" content="' + description + '">') };
  };
  const data = await readOfficialSource(transaction, page('Festival 2027, Avilés'));
  assert.match(data.pages[0].text, /Avilés/);
  assert.equal(data.url, source.url);
  await assert.rejects(readOfficialSource(transaction, page('Inicia sesión 2027')), /pega el anuncio/);
  await assert.rejects(readOfficialSource(transaction, async () => { throw Error('403'); }), /cartel/);
});

test('El anuncio y el cartel se leen sin visitar la red y sin crear horarios de ejemplo', async () => {
  const { officialSource, readOfficialSource } = require('../official-source');
  const { extractLineupWithAi } = require('../gemini');
  const url = 'https://facebook.com/events/123';
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'af-source-'));
  const tempPath = path.join(folder, 'cartel.png');
  try {
    await fs.writeFile(tempPath, png);
    const poster = { type: 'cartel', tempPath, originalName: 'cartel.png', mimeType: 'image/png' };
    const manual = await readOfficialSource({ source: officialSource(url, 'Anuncio oficial'), resourceUploads: [poster] }, () => assert.fail());
    assert.equal(manual.pages[0].text, 'Anuncio oficial');
    assert.equal(manual.images[0].data, png.toString('base64'));
    assert.equal(poster.type, 'cartel');
    const old = process.env.AI_PROVIDER;
    try {
      process.env.AI_PROVIDER = 'mock';
      await assert.rejects(extractLineupWithAi(manual), /Gemini configurado/);
    } finally { if (old === undefined) delete process.env.AI_PROVIDER; else process.env.AI_PROVIDER = old; }
    const image = await readOfficialSource({ source: officialSource('https://example.org/cartel.png'), resourceUploads: [] }, async () => ({ statusCode: 200, contentType: 'image/png', body: png }));
    assert.equal(image.images[0].mimeType, 'image/png');
    await assert.rejects(readOfficialSource({ source: officialSource('https://example.org/cartel.pdf'), resourceUploads: [] }, async () => ({ statusCode: 200, contentType: 'application/pdf', body: png })), /anuncio/);
  } finally { await fs.unlink(tempPath); await fs.rmdir(folder); }
});

test('Ventanas locales D-30, D-5 y fin, incluida la medianoche de Oslo',()=>{
  const {due}=require('../watch-window');
  const e={id:'karm-ygeddon-metal-festival-2027'};
  const check=(date,mode='hourly')=>due(e,mode,new Date(date+'Z'));
  assert.equal(check('2027-03-29T21:59','half'),false);
  assert.equal(check('2027-03-29T22:00','half'),true);
  assert.equal(check('2027-04-23T21:59'),false);
  assert.equal(check('2027-04-23T22:00'),true);
  assert.equal(check('2027-05-01T21:59'),true);
  assert.equal(check('2027-05-01T22:00'),false);
});

test('Copenhell conserva el histórico y distingue bajas y ausencias',()=>{
  const {reconcileLineup}=require('../lineup-changes');
  const [event]=require('../../src/data/reviewedLineupChanges.json');
  const artists=[event,...Array.from({length:60},(_,i)=>({name:'Band '+i,url:'https://copenhell.dk/artist/'+i}))];
  const entry={id:event.editionId,name:'Copenhell',startDate:'2027-06-16',lineupWatch:{artists}};
  const warnings=[];
  reconcileLineup(entry,artists.slice(1),null,warnings);
  assert.deepEqual(entry.lineupWatch.changes,[event]);
  assert.equal(warnings.length,0);
  reconcileLineup(entry,artists.slice(2),null,warnings);
  assert.equal(warnings.length,1);
  assert.equal(entry.lineupWatch.artists.length,61);
  assert.deepEqual(entry.lineupWatch.changes,[event]);
});

test('Parrilla completa, cambio horario y lectura parcial',()=>{
  const {readProgramme}=require('../karmoy-programme');
  const {load}=require('../html-reader');
  const names=Object.keys(require('../karmoy-acts.json'));
  const lines=['29TH OF APRIL TO 1ST OF MAY 2027','THURSDAY 29 APRIL','Ovenpaa – Small Stage',
    ...names.map((name,i)=>'12.'+String(i).padStart(2,'0')+' - 12.'+String(i+1).padStart(2,'0')+' - '+name)];
  const read=()=>readProgramme(load('<body><p>'+lines.join('</p><p>')+'</p></body>'));
  const before=read();
  assert.equal(before.length,41);
  lines[43]='13.00 - 13.45 - '+names[40];
  assert.deepEqual(read().map(r=>r.id),before.map(r=>r.id));
  lines.pop();
  assert.throws(read,/incompleta/);
});
