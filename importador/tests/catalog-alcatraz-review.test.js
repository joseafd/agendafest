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
  const { load } = require('../html-reader');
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

test('reads the observed live Alcatraz markup without treating hidden placeholders as hours', () => {
  const { load } = require('../html-reader');
  const { readAlcatrazReviewProfile } = require('../catalog-alcatraz-review');
  const splitDogs = { name: 'SPLIT DOGS', url: 'https://www.alcatraz.be/en/bands/split-dogs', date: '2027-08-06', stage: 'helldorado' };
  const programme = '<span class="badge badge-primary mr-1">FIRST TIME</span> Friday August 6 <span class="yellow d-none">00:00-00:00</span> <span class="orange">helldorado</span>';
  const html = '<h1>Split Dogs</h1><h5>genre</h5><p>PUNK &#39;N ROLL</p><h5>country</h5><p>UK</p>' +
    '<h5>ALCATRAZ 2027</h5><p>' + programme + '</p><img src="/img/bands/split-dogs.jpg">' +
    '<iframe src="https://www.youtube.com/embed/8qznAoLlSfc?showinfo=0&amp;autohide=1"></iframe>';
  const profile = readAlcatrazReviewProfile(splitDogs, load(html));
  assert.deepEqual(profile, { country: 'UK', genre: "PUNK 'N ROLL", imageUrl: 'https://www.alcatraz.be/img/bands/split-dogs.jpg',
    youtubeUrl: 'https://www.youtube.com/watch?v=8qznAoLlSfc' });
  assert.equal(readAlcatrazReviewProfile(splitDogs, load(html.replace('Friday August 6', 'Saturday August 6'))), undefined);
  assert.equal(readAlcatrazReviewProfile(splitDogs, load(html.replace('00:00-00:00', '18:00-19:00'))), undefined);
  assert.equal(readAlcatrazReviewProfile(splitDogs, load(html.replace('d-none', 'visible'))), undefined);
  assert.equal(readAlcatrazReviewProfile(splitDogs, load(html.replace('FIRST TIME', 'UNEXPECTED'))), undefined);
});
