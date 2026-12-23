// Runs without network. Actual reviewed web observations are checked separately in UI tests.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeObservation } = require('../catalog-alcatraz-review');
const artist = { name: "MASTER'S HAMMER", url: "https://www.alcatraz.be/en/bands/master's-hammer", date: '2027-08-05', stage: 'morgue' };
const observation = { ...artist, country: 'Czech Republic', genre: 'BLACK METAL / PUNK / ROCK',
  imageUrl: 'https://www.alcatraz.be/img/bands/master%27s-hammer.jpg', youtubeUrl: 'https://www.youtube.com/embed/MWtenfraBWs?autoplay=1' };
test('review extraction verifies the source identity, day, stage and exact artwork slug', () => {
  assert.deepEqual(normalizeObservation(artist, observation), { country: 'Czech Republic', genre: 'BLACK METAL, PUNK',
    imageUrl: observation.imageUrl, youtubeUrl: 'https://www.youtube.com/watch?v=MWtenfraBWs' });
  assert.equal(normalizeObservation(artist, { ...observation, stage: 'prison' }), undefined);
  assert.equal(normalizeObservation(artist, { ...observation, name: 'Different artist' }), undefined);
  assert.equal(normalizeObservation(artist, { ...observation, url: 'https://example.com/master' }), undefined);
  assert.equal(normalizeObservation(artist, { ...observation, imageUrl: 'https://www.alcatraz.be/img/bands/europe.jpg' }).imageUrl, undefined);
});

test('batch reports inaccessible and invalid sources without creating profiles or writing state', async () => {
  const { reviewAlcatrazBatch } = require('../catalog-alcatraz-review');
  const calls = [];
  const invalid = { ...artist, url: 'https://example.com/other' };
  const results = await reviewAlcatrazBatch([artist, invalid], async url => {
    calls.push(url);
    throw new Error('network unavailable');
  });
  assert.deepEqual(calls, [artist.url]);
  assert.deepEqual(results.map(item => item.status), ['unavailable', 'invalid-source']);
  assert.ok(results.every(item => !item.profile));
});

test('reads labelled HTML with correct identity and rejects contradictory source facts', () => {
  const { load } = require('cheerio');
  const { readAlcatrazReviewProfile } = require('../catalog-alcatraz-review');
  const html = '<h1>Master&#39;s Hammer</h1><h5>genre</h5><p>BLACK METAL / PUNK</p>' +
    '<h5>country</h5><p>Czech Republic</p><h5>ALCATRAZ 2027</h5><p>Thursday August 5 morgue</p>' +
    '<img src="/img/bands/master%27s-hammer.jpg"><iframe src="https://www.youtube.com/embed/MWtenfraBWs"></iframe>';
  assert.deepEqual(readAlcatrazReviewProfile(artist, load(html)), { country: 'Czech Republic', genre: 'BLACK METAL, PUNK',
    imageUrl: observation.imageUrl, youtubeUrl: 'https://www.youtube.com/watch?v=MWtenfraBWs' });
  assert.equal(readAlcatrazReviewProfile(artist, load(html.replace('August 5 morgue', 'August 6 morgue'))), undefined);
  assert.equal(readAlcatrazReviewProfile(artist, load(html + '<h5>country</h5><p>Germany</p><h5>country</h5><p>Germany</p>')), undefined);
});

test('every reviewed Alcatraz observation matches the exact stored roster', () => {
  const roster = require('../../src/data/testPilots2027.json').alcatraz.artists;
  const reviewed = require('../../src/data/testPilots2027Profiles.json').alcatraz;
  assert.equal(reviewed.length, roster.length);
  for (const artist of roster) {
    const record = reviewed.find(row => row.name === artist.name && row.url === artist.url);
    assert.ok(record, artist.name);
    assert.deepEqual(normalizeObservation(artist, { ...artist, ...record.profile }), record.profile);
  }
});
