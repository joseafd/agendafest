const assert = require('node:assert/strict');
const { test } = require('node:test');
const { load } = require('../html-reader');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { findNewsArchive, readNewsArchive, refreshFestivalNews, reviewFestivalNews } = require('../catalog-news');
const { refreshCatalog } = require('../festival-catalog');

const today = '2026-12-18';
const checkedAt = '2026-12-18T10:00:00.000Z';
const edition = (festivalId, source) => ({ id: `${festivalId}-2027`, festivalId, endDate: '2027-07-01', source });

test('Rock Imperium reads official WordPress category cards without main, dates and 1x images', async () => {
  const source = edition('rock-imperium', 'https://www.rockimperiumfestival.es/es/');
  const archive = 'https://www.rockimperiumfestival.es/es/category/noticias/';
  assert.equal(await findNewsArchive(null, source), archive);
  const card = (slug, date, href = `/es/${slug}/`, image = `/wp-content/uploads/${slug}-625x352.jpg`) => `<article class="post type-post status-publish category-noticias">
    <div class="blog-media"><a href="${href}"><img srcset="${image} 1x, /wp-content/uploads/${slug}-1250x704.jpg 2x"></a></div>
    <div class="blog-content"><h2 class="entry-title"><a href="${href}" rel="bookmark">${slug}</a></h2>
    <div class="entry-meta"><a href="/es/2026/12/01/"><time class="entry-date" datetime="${date}">Fecha</time></a><a href="${archive}">Noticias</a></div></div></article>`;
  const html = [card('old', '2026-11-26T12:06:15+00:00'), card('new', '2026-12-17T19:00:32+00:00'), card('middle', '2026-12-01T20:16:53+00:00'),
    card('future', '2027-01-01'), card('undated', ''), card('external', '2026-12-18', 'https://foreign.example/es/external/'),
    card('archive-link', '2026-12-18', '/es/category/other/'), card('new', '2026-12-17'), card('older', '2026-11-13')].join('');
  const result = await reviewFestivalNews(source, null, today, async url => { assert.equal(url, archive); return load(html); });
  assert.equal(result.status, 'complete');
  assert.deepEqual(result.items.map(item => [item.title, item.date, item.image]), ['new', 'middle', 'old'].map((slug, index) => [slug, ['2026-12-17', '2026-12-01', '2026-11-26'][index], `https://www.rockimperiumfestival.es/wp-content/uploads/${slug}-625x352.jpg`]));
  const badPhoto = await readNewsArchive(load(card('bad-photo', '2026-12-17', '/es/bad-photo/', 'https://foreign.example/image.jpg')), source, archive, today);
  assert.equal(badPhoto[0].image, undefined);
});

test('Studio reports complete, partial, missing archive and network failure distinctly', async () => {
  const source = edition('auto-new', 'https://new.example/');
  const home = load('<nav><a href="/news/">News</a></nav>');
  const card = n => `<main><article><h2><a href="/story-${n}/">Story ${n}</a></h2><time datetime="2026-12-${String(n).padStart(2, '0')}"></time></article></main>`;
  const review = pages => reviewFestivalNews(source, home, today, async () => load(pages));
  assert.equal((await review([1, 2, 3, 4].map(card).join(''))).status, 'complete');
  assert.deepEqual((await review([1, 2, 3, 4].map(card).join(''))).items.map(item => item.title), ['Story 4', 'Story 3', 'Story 2']);
  assert.equal((await review(card(1))).status, 'partial');
  assert.equal((await reviewFestivalNews(source, load('<nav></nav>'), today, async () => assert.fail('No archive'))).status, 'no-archive');
  assert.equal((await reviewFestivalNews(source, home, today, async () => { throw Error('Offline'); })).status, 'unavailable');
});
const fixtures = [
  [edition('hellfest', 'https://hellfest.fr/'), 'https://hellfest.fr/news', n => `<a class="article-card" href="/news/story-${n}"><img class="article-card-img" src="https://hellfest-bucket.fra1.digitaloceanspaces.com/photo-${n}.jpg"><div class="article-card-title">Noticia ${n}</div><div class="article-card-date">${19-n} décembre 2026</div></a>`],
  [edition('graspop-metal-meeting', 'https://www.graspop.be/en'), 'https://www.graspop.be/en/news', n => `<a class="news__link" href="/en/news/story-${n}"><img class="news__image" src="/media/news-${n}.webp"><h3 class="news__title">Noticia ${n}</h3></a>`],
  [edition('copenhell', 'https://copenhell.dk/en/front-page/'), 'https://copenhell.dk/en/news/', n => `<article><a href="/en/story-${n}/"><img src="/wp-content/uploads/large-${n}.jpg" srcset="/wp-content/uploads/small-${n}.jpg 480w, /wp-content/uploads/large-${n}.jpg 1200w"><time datetime="2026-12-${19-n}T12:00:00Z"></time><h2 class="entry-title">Noticia ${n}</h2></a></article>`],
  [edition('wacken-open-air', 'https://www.wacken.com/en/tickets-shop/tickets-2027/'), 'https://www.wacken.com/en/news-infos/all-news/', n => `<div class="card"><img class="card-img-top" src="/fileadmin/story-${n}.jpg"><time itemprop="datePublished" datetime="2026-12-${19-n}"></time><div class="card-body"><a href="/en/news-infos/news-details/story-${n}/"><h4 itemprop="headline">Noticia ${n}</h4></a></div></div>`],
  [edition('roadburn', 'https://roadburn.com/'), 'https://roadburn.com/news/', n => `<div class="tmb"><div class="t-entry-visual"><img src="/wp-content/uploads/story-${n}.jpg"></div><h3 class="t-entry-title"><a href="/story-${n}/">Noticia ${n}</a></h3></div>`],
  [edition('resurrection-fest', 'https://www.resurrectionfest.es/'), 'https://www.resurrectionfest.es/category/resurrection-fest/', n => `<a class="section__news-item" href="/story-${n}/"><div class="news-item-image"><img src="data:image/svg+xml,test" data-lazy-src="/wp-content/uploads/story-${n}.jpg" data-lazy-srcset="/wp-content/uploads/thumb-${n}.jpg 480w, /wp-content/uploads/story-${n}.jpg 1024w"></div><div class="news-item-title"><h3>Noticia ${n}</h3></div></a>`],
];

test('reads the newest three exact titles and card photos from each official archive', async () => {
  for (const [source, archive, card] of fixtures) {
    assert.equal(await findNewsArchive(null, source), archive);
    const items = await readNewsArchive(load([1,1,2,3,4].map(card).join('')), source, archive, today);
    assert.deepEqual(items.map(item => item.title), ['Noticia 1', 'Noticia 2', 'Noticia 3']);
    assert.ok(items.every(item => new URL(item.url).origin === new URL(archive).origin && item.image));
    if (source.festivalId === 'resurrection-fest') assert.ok(items[0].image.endsWith('/thumb-1.jpg'));
    if (source.festivalId === 'copenhell') assert.ok(items[0].image.endsWith('/small-1.jpg'));
    if (source.festivalId === 'roadburn') assert.equal(items[0].date, undefined);
  }
});

test('a future festival discovers an explicit same-site news link and dated articles; a missing photo is not invented', async () => {
  const source = edition('auto-new', 'https://new.example/');
  const archive = 'https://new.example/news/';
  assert.equal(await findNewsArchive(load('<nav><a href="/newsletter/">Newsletter</a><a href="https://foreign.example/news">News</a><a href="/news/">News</a></nav>'), source), archive);
  assert.equal(await findNewsArchive(load('<nav><a href="/news/">News</a><a href="/updates/">News</a></nav>'), source), '');
  const items = await readNewsArchive(load(`<main>
    <article><h2><a href="/old/">Older</a></h2><time datetime="2026-12-12"></time></article>
    <article><h2><a href="/new/">Newest</a></h2><time datetime="2026-12-18"></time><img src="https://foreign.example/tracker.jpg"></article>
    <article><h2><a href="https://foreign.example/new/">Outside</a></h2><time datetime="2026-12-18"></time></article>
    <article><h2><a href="/undated/">Undated</a></h2></article>
    <article><h2><a href="/future/">Future</a></h2><time datetime="2027-01-01"></time></article>
    </main>`), source, archive, today);
  assert.deepEqual(items, [{ title: 'Newest', url: 'https://new.example/new/', date: '2026-12-18' }, { title: 'Older', url: 'https://new.example/old/', date: '2026-12-12' }]);
});

test('only successful consultation changes the timestamp; partial and failed archives preserve prior news', async () => {
  const [source, archive, card] = fixtures[0];
  const getPage = async url => { if (url === archive) return load([1,2,3].map(card).join('')); throw Error('Unavailable'); };
  const first = await refreshFestivalNews([source], [], today, getPage, { now: () => checkedAt });
  assert.equal(first.news.length, 1);
  assert.equal(first.news[0].checkedAt, checkedAt);
  const next = await refreshFestivalNews([source], first.news, today, async url => {
    if (url === archive) return load(card(1)); throw Error('Unavailable');
  }, { now: () => '2026-12-18T11:00:00.000Z' });
  assert.deepEqual(next.news, first.news);
  const failed = await refreshFestivalNews([source], first.news, today, async () => { throw Error('Offline'); });
  assert.deepEqual(failed.news, first.news);
  const update = await refreshFestivalNews([source], first.news, today, getPage, { now: () => '2026-12-18T11:00:00.000Z' });
  assert.equal(update.news[0].checkedAt, '2026-12-18T11:00:00.000Z');
});

test('only refreshes the latest active edition of a festival and preserves the exact historical copy', async () => {
  const [source, archive, card] = fixtures[0];
  const past = { ...source, id: 'hellfest-2026', endDate: '2026-06-20' };
  const items = await readNewsArchive(load([1,2,3].map(card).join('')), source, archive, today);
  const saved = { editionId: past.id, archive, checkedAt, items };
  const result = await refreshFestivalNews([past, source], [saved], today, async url => {
    if (url === archive) return load([1,2,3].map(card).join('')); throw Error('Unavailable');
  }, { now: () => '2026-12-18T11:00:00.000Z' });
  assert.deepEqual(result.news.find(n => n.editionId === past.id), saved);
  assert.equal(result.news.find(n => n.editionId === source.id).checkedAt, '2026-12-18T11:00:00.000Z');
});

test('the daily catalog persists news independently of a failing lineup and does not erase the last successful snapshot', async t => {
  const [source, archive, card] = fixtures[0];
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'af-news-'));
  const file = path.join(dir, 'catalog.json');
  t.after(async () => { await fs.unlink(file); await fs.rmdir(dir); });
  const initial = { version: 1, editions: [source] };
  await fs.writeFile(file, JSON.stringify(initial));
  const result = await refreshCatalog({ file, today, watchNews: true, download: async url => {
    if (url !== archive) throw Error('Unavailable');
    return { statusCode: 200, contentType: 'text/html', body: Buffer.from([1,2,3].map(card).join('')) };
  } });
  assert.equal(result.changed, true);
  const saved = await fs.readFile(file, 'utf8');
  const state = JSON.parse(saved);
  assert.deepEqual(state.editions, initial.editions);
  assert.equal(state.news[0].items.length, 3);
  assert.equal(state.news[0].editionId, source.id);
  const repeat = await refreshCatalog({ file, today, watchNews: true, download: async () => { throw Error('Unavailable'); } });
  assert.equal(repeat.changed, false);
  assert.equal(await fs.readFile(file, 'utf8'), saved);
});

test('Leyendas archive uses its official article cards, explicit Spanish dates and thumbnail, excluding undated, outside and future posts', async () => {
  const source = edition('leyendas-del-rock', 'https://www.leyendasdelrockfestival.com/');
  const archive = 'https://www.leyendasdelrockfestival.com/noticias/';
  assert.equal(await findNewsArchive(null, source), archive);
  const card = (slug, date, href = '/' + slug + '/') => `<article class="post_item standard_blog_item">
    <a href="${href}"><img class="wp-post-image" src="/wp-content/uploads/full.png" srcset="/wp-content/uploads/thumb.png 240w, /wp-content/uploads/full.png 819w"></a>
    <a href="${href}"><h2 class="lc_post_title">${slug}</h2></a>
    <span class="blog_meta_post_date">Posted at&nbsp;${date}</span></article>`;
  const html = [card('cartel', '1 de diciembre de 2026'), card('bus', '15 de diciembre de 2026'), card('sin-fecha', '15 de diciembre'),
    card('futuro', '1 de enero de 2027'), card('externo', '15 de diciembre de 2026', 'https://outside.example/externo/'),
    card('tour', '26 de noviembre de 2026')].join('');
  const items = await readNewsArchive(load(html), source, archive, today);
  assert.deepEqual(items.map(item => [item.title, item.date]), [['bus', '2026-12-15'], ['cartel', '2026-12-01'], ['tour', '2026-11-26']]);
  assert.ok(items.every(item => item.image.endsWith('/thumb.png')));
});
