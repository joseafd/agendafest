const assert = require('node:assert/strict');
const { test } = require('node:test');
const { previewFestivalIntake, discoverFestival } = require('../festival-catalog');
const { load } = require('../html-reader');
const { readSchedule } = require('../catalog-visible-review');

const root = 'https://festival.example/';
const header = '<h2>KOPERVIK 29TH OF APRIL TO 1ST OF MAY 2027</h2>';
const nav = '<nav><a href="/travelinfo">Travel info</a><a href="/schedule">Schedule</a></nav>';
const home = `<title>Example Metal Festival</title>${header}${nav}`;
const travel = `${header}<p>Example Metal Festival takes place in the heart of Kopervik, on the western coast of Norway.</p>`;
const schedule = `${header}<h2>Playing Schedule:</h2><h2>THURSDAY 29 APRIL</h2><p><strong>Gassco Stage – Main stage</strong></p><p>23.40 - 00.55 - ALPHA<br>20.35 - 21.35 - BETA</p><p>Ovenpaa – Small Stage</p><p>23.05 - 23.50 - GAMMA</p><p>12.00 - Doors open</p><h2>FRIDAY 30 APRIL</h2><p>Gassco Stage – Main stage</p><p>23.45 - 01.00 - DELTA</p><h2>SATURDAY 1 MAY</h2><p>Ovenpaa – Small Stage</p><p>12.10 - 12.50 - EPSILON</p>`;
const page = html => ({ body: Buffer.from(html), contentType: 'text/html; charset=utf-8', statusCode: 200 });
const download = (overrides = {}) => async url => {
  const pages = { [root]: home, [root+'travelinfo']: travel, [root+'schedule']: schedule, ...overrides };
  assert.ok(Object.hasOwn(pages, url), `unexpected download ${url}`);
  return page(pages[url]);
};

test('visible English edition with ordinal cross-month dates, practical page and overnight programme is review-only', async () => {
  const result = await previewFestivalIntake(root, { download: download(), today: '2026-12-27' });
  const e = result.edition;
  assert.equal(e.reviewOnly, true);
  assert.equal(e.name, 'Example Metal Festival');
  assert.equal(e.locality, 'Kopervik');
  assert.equal(e.country, 'NO');
  assert.equal(e.timezone, 'Europe/Oslo');
  assert.deepEqual([e.startDate, e.endDate], ['2027-04-29','2027-05-01']);
  assert.equal(e.venue, '');
  assert.equal(e.lineupWatch.artists.length, 5);
  assert.deepEqual(e.lineupWatch.artists[0].programme, { date:'2027-04-29', stage:'Gassco Stage', startTime:'23:40', endTime:'00:55' });
  assert.equal(e.lineupWatch.artists[2].programme.stage, 'Ovenpaa');
  assert.equal(e.lineupWatch.artists[4].programme.date, '2027-05-01');
  // The production discovery still demands its previous structured evidence.
  await assert.rejects(discoverFestival(root, { download: download() }), /datos estructurados/);
});

test('visible fallback does not bypass a cancelled schema event or inconsistent edition/location', async () => {
  const cancelled = `<script type="application/ld+json">{"@type":"Festival","name":"Example Metal Festival","eventStatus":"EventCancelled"}</script>`;
  await assert.rejects(previewFestivalIntake(root, { download: download({[root]: home + cancelled}) }), /datos estructurados/);
  await assert.rejects(previewFestivalIntake(root, { download: download({[root+'travelinfo']: travel.replace('Norway','an unknown country')}) }), /no ha podido interpretar/);
  await assert.rejects(previewFestivalIntake(root, { download: download({[root+'travelinfo']: travel.replace('2027','2026')}) }), /no ha podido interpretar/);
  await assert.rejects(previewFestivalIntake(root, { download: download({[root]: home.replace('/travelinfo','https://other.example/travelinfo')}) }), /no ha podido interpretar/);
});

test('invalid or incomplete timetable leaves the discovered festival available without invented performances', async () => {
  for (const changed of [schedule.replace('23.40','25.40'), schedule.replace('FRIDAY 30 APRIL','MONDAY 30 APRIL'), schedule.replace('SATURDAY 1 MAY',''), schedule.replace('2027','2026')]) {
    const { edition } = await previewFestivalIntake(root, { download: download({[root+'schedule']:changed}) });
    assert.ok(edition.intakeScheduleIssue);
    assert.equal(edition.lineupWatch, undefined);
  }
});
