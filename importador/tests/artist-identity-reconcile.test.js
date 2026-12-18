const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { reviewArtistIdentities } = require('../artist-identity-review');
const { summarizeContrast } = require('../artist-source-contrast');
const { planReconciliation, validateDirectory, applyPlan, undoPlan } = require('../artist-identity-reconcile');
const { readSnapshot, hash } = require('../artist-directory-storage');
const { getArtist, saveArtist } = require('../artist-directory');

const id1 = 'af-11111111111111111111', id2 = 'af-22222222222222222222', id3 = 'af-33333333333333333333';
const legacyId = 'af-44444444444444444444';
const social = { instagramUrl: 'https://instagram.com/alphaofficial', facebookUrl: 'https://facebook.com/alphaofficial' };
const a = { edition: 'one-2027', name: 'Alpha', url: 'https://one.example/band/alpha', profile: social };
const b = { edition: 'two-2027', name: 'ALPHA', url: 'https://two.example/band/alpha', profile: social };
const c = { edition: 'three-2027', name: 'Alpha', url: 'https://three.example/band/alpha', profile: social };
const ref = ({ edition, name, url }) => JSON.stringify([edition, name, url]);
const record = (id, artist, fields = {}, locked = []) => ({ id, name: artist.name, sources: [{ name: artist.name, url: artist.url }], scheduled: [], fields, locked });
const directory = artists => ({ version: 1, artists });
const live = rows => new Map(rows.map(row => [ref(row), { state: 'read', profile: row.profile, conflicts: [] }]));
async function report(rows, data, fresh = live(rows)) {
  const baseline = await reviewArtistIdentities(rows, data.artists);
  const { enriched } = summarizeContrast(rows, baseline, fresh);
  const result = await reviewArtistIdentities(enriched, data.artists);
  result.contrast = { checks: summarizeContrast(rows, result, fresh).checks };
  return result;
}
const plan = async (rows, data, fresh, legacy) => planReconciliation(data, await report(rows, data, fresh), legacy);

test('links an unassigned appearance, preserves every locked field and leaves other records untouched', async () => {
  const keep = record(id1, a, { ...social, description: 'Protected', youtubeUrl: null }, ['description', 'youtubeUrl']);
  const other = record(id2, { ...c, name: 'Unrelated' }, { country: 'France' });
  const data = directory([keep, other]);
  const result = await plan([a, b], data);
  assert.equal(result.summary.applied, 1);
  assert.equal(result.summary.retired, 0);
  assert.deepEqual(result.next.artists[0].fields, { ...keep.fields, displayName: 'Alpha' });
  assert.deepEqual(result.next.artists[0].locked, keep.locked);
  assert.deepEqual(result.next.artists[0].sources, [keep.sources[0], { name: b.name, url: b.url }]);
  assert.deepEqual(result.next.artists[1], other);
  assert.deepEqual(data, directory([keep, other]));
});

test('retains the richest existing ficha, fills only missing fields and redirects all old IDs without losing sources', async () => {
  const keep = record(id1, a, { ...social, country: 'United States', genre: 'Heavy Metal', officialWebsite: 'https://alpha.example/' });
  const retire = record(id2, b, { ...social, country: 'USA', genre: 'HEAVY METAL', youtubeUrl: 'https://www.youtube.com/watch?v=abcdefghijk' });
  const data = directory([keep, retire]);
  const result = await plan([a, b, c], data, undefined, { [legacyId]: id2 });
  assert.equal(result.actions[0].keptId, id1);
  assert.deepEqual(result.next.redirects, { [id2]: id1 });
  assert.deepEqual(result.next.artists[0].fields, { ...keep.fields, youtubeUrl: retire.fields.youtubeUrl, displayName: 'Alpha' });
  assert.equal(result.next.artists[0].sources.length, 3);
  assert.deepEqual(result.next.artists[0].sources.slice(0, 2), [keep.sources[0], retire.sources[0]]);
  await validateDirectory(result.next, { [legacyId]: id2 });
  const again = await plan([a, b, c], result.next, undefined, { [legacyId]: id2 });
  assert.equal(again.actions.length, 0);
  assert.deepEqual(again.next, result.next);
});

test('does not retire protected/historical records or compromise contradictory fields', async () => {
  const keep = record(id1, a, { ...social, description: 'Longer', country: 'Sweden' }, ['description']);
  const retire = record(id2, b, { country: 'Finland', youtubeUrl: null }, ['youtubeUrl']);
  retire.scheduled.push('previous-act');
  const data = directory([keep, retire]);
  const result = await plan([a, b], data);
  assert.equal(result.actions.length, 0);
  assert.deepEqual(result.next, data);
  assert.ok(result.manual.some(row => row.reasons.includes('ficha-a-retirar-protegida-o-historica')));
  assert.ok(result.manual.some(row => row.reasons.includes('campos-diferentes:country')));
});

test('requires two current accounts on every source, not a stale snapshot or one appearance of an identity', async () => {
  const keep = record(id1, a, social);
  keep.sources.push({ name: c.name, url: c.url });
  const data = directory([keep]);
  const fresh = live([a, b, c]);
  fresh.set(ref(c), { state: 'read', profile: { instagramUrl: social.instagramUrl } });
  const result = await plan([a, b, c], data, fresh);
  assert.equal(result.actions.length, 0);
  assert.deepEqual(result.next, data);
  assert.equal(result.summary.retry, 1);
  assert.equal(result.summary.requiresReview, 0);
  fresh.set(ref(c), { state: 'unavailable' });
  assert.equal((await plan([a, b, c], data, fresh)).actions.length, 0);
});

test('vetoes homonyms, account reuse on an old ficha, unobserved aliases and two performances in one edition', async () => {
  const keep = record(id1, a);
  const reuse = record(id3, { ...c, name: 'Another project' }, { instagramUrl: social.instagramUrl });
  const data = directory([keep, reuse]);
  assert.equal((await plan([a, b], data)).actions.length, 0);
  const alias = { ...keep, sources: [...keep.sources, { name: 'Alpha old project', url: 'https://old.example/alpha' }] };
  assert.equal((await plan([a, b], directory([alias]))).actions.length, 0);
  const extra = { ...c, edition: a.edition };
  const multiple = await plan([a, b, extra], directory([keep]));
  assert.equal(multiple.actions.length, 0);
  assert.ok(multiple.manual.some(row => row.reasons.includes('varias-apariciones-en-una-edicion')));
  const homonym = { ...b, profile: { instagramUrl: 'https://instagram.com/otheralpha', facebookUrl: 'https://facebook.com/otheralpha' } };
  assert.equal((await plan([a, homonym], directory([keep]))).actions.length, 0);
});

test('checks unlocked existing identifiers against official evidence and never replaces an explicit suppression', async () => {
  const contradiction = record(id1, a, { instagramUrl: 'https://instagram.com/wrongalpha' });
  const suppressed = record(id1, a, { instagramUrl: null });
  for (const keep of [contradiction, suppressed]) {
    const result = await plan([a, b], directory([keep]));
    assert.equal(result.actions.length, 0);
    assert.deepEqual(result.next.artists[0], keep);
  }
});

test('writes the directory and redirects together with an exact recoverable copy; a stale plan/undo never overwrites later Studio edits', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'af-identity-batch-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const file = path.join(root, 'directory.json'), backups = path.join(root, 'backups');
  const data = directory([record(id1, a, social), record(id2, b)]);
  const original = JSON.stringify(data);
  await fs.writeFile(file, original);
  const snapshot = readSnapshot(file), approved = await plan([a, b], data), legacyRevision = hash('{}');
  const journal = applyPlan(file, snapshot, approved, backups, legacyRevision);
  assert.ok(journal);
  assert.deepEqual(readSnapshot(file).data, approved.next);
  assert.equal(JSON.parse(await fs.readFile(journal, 'utf8')).before, original);
  assert.throws(() => applyPlan(file, snapshot, approved, backups, legacyRevision), { status: 409 });
  assert.equal(await undoPlan(file, journal, {}, legacyRevision), true);
  assert.equal(await fs.readFile(file, 'utf8'), original);
  assert.equal(await undoPlan(file, journal, {}, legacyRevision), false);
  // Apply once more, then make an administrator edit. This must not be lost.
  const recent = applyPlan(file, readSnapshot(file), approved, backups, legacyRevision);
  const current = await getArtist(id1, file);
  await saveArtist(id1, { revision: current.revision, patch: { description: 'New Studio edit' }, locked: ['description'] }, file);
  await assert.rejects(undoPlan(file, recent, {}, legacyRevision), /cambios posteriores/);
  assert.equal((await getArtist(id1, file)).artist.fields.description, 'New Studio edit');
  assert.deepEqual(readSnapshot(file).data.redirects, { [id2]: id1 });
  await fs.writeFile(file + '.lock', '');
  const locked = await getArtist(id1, file);
  await assert.rejects(saveArtist(id1, { revision: locked.revision, patch: {}, locked: [] }, file), { status: 409 });
});

test('rejects duplicate source ownership and invalid redirect graphs before any plan', async () => {
  await assert.rejects(validateDirectory(directory([record(id1, a), record(id2, a)])), /duplicada/);
  await assert.rejects(validateDirectory({ ...directory([record(id1, a)]), redirects: { [id2]: id3, [id3]: id2 } }), /circular/);
  await assert.rejects(validateDirectory({ ...directory([record(id1, a)]), redirects: { [id2]: id3 } }), /sin ficha/);
});
