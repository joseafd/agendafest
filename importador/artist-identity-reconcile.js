const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { canonicalSocial, collectAppearances, readLiveFeeds, buildContrastReview } = require('./artist-identity-review');
const { hash, readSnapshot, writeExclusive, replaceDirectory } = require('./artist-directory-storage');
const identity = import('../src/data/artistIdentity.mjs');
const directoryFile = path.resolve(__dirname, '../src/data/artistProfiles.json');
const legacyFile = path.resolve(__dirname, '../src/data/artistRedirects.json');
const journalDir = path.resolve(__dirname, 'backups/artist-identities');
const socials = ['instagramUrl', 'facebookUrl', 'tiktokUrl', 'xUrl', 'bandcampUrl'];
const identityFields = [...socials, 'spotifyUrl'];
const sourceRef = ({ edition, name, url }) => JSON.stringify([edition, name, url]);
const expectedRecordFields = new Set(['id', 'name', 'sources', 'scheduled', 'fields', 'locked', 'verifiedSpotify']);
const own = (obj, key) => Object.hasOwn(obj, key);

const plainLabel = value => String(value).normalize('NFKD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase().replace(/\s+/gu, ' ');
const countries = new Map([['usa', 'US'], ['eeuu', 'US'], ['uk', 'GB'], ['royaume-uni', 'GB']]);
for (const language of ['en', 'fr', 'es']) {
  const display = new Intl.DisplayNames(language, { type: 'region' });
  for (const code of 'AR AT AU BA BE BG BR CA CH CL CN CO CZ DE DK ES FI FO FR GB GR HR HU ID IE IL IN IS IT JP KR LT LU LV MX NL NO NZ PE PL PT RO RS RU SE SI SK TR UA US ZA'.split(' ')) {
    countries.set(plainLabel(display.of(code)), code);
    countries.set(code.toLowerCase(), code);
  }
}

function identityValue(field, value, spotifyArtistId) {
  if (field !== 'spotifyUrl') return canonicalSocial(field, value);
  const id = spotifyArtistId(value);
  return id ? 'https://open.spotify.com/artist/' + id : '';
}

function equivalent(field, a, b, spotifyArtistId) {
  if (a === b) return true;
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (identityFields.includes(field)) {
    const first = identityValue(field, a, spotifyArtistId);
    return !!first && first === identityValue(field, b, spotifyArtistId);
  }
  if (field === 'country') {
    const first = plainLabel(a), second = plainLabel(b);
    return first === second || (!!countries.get(first) && countries.get(first) === countries.get(second));
  }
  if (field === 'genre') return plainLabel(a) === plainLabel(b);
  return false;
}

async function validateDirectory(directory, legacyRedirects = {}) {
  const { announcedArtistKey } = await identity;
  if (directory.version !== 1 || !Array.isArray(directory.artists) ||
      (directory.redirects !== undefined && (!directory.redirects || typeof directory.redirects !== 'object' || Array.isArray(directory.redirects)))) {
    throw new Error('Directorio o redirecciones no válidos.');
  }
  const ids = new Map(), sources = new Map(), scheduled = new Map(), spotify = new Map();
  const register = (map, key, record) => {
    if (!key || map.has(key)) throw new Error('Referencia de identidad duplicada o no válida: ' + record.id);
    map.set(key, record);
  };
  for (const record of directory.artists) {
    register(ids, record.id, record);
    for (const source of record.sources) register(sources, announcedArtistKey(source.name, source.url), record);
    for (const ref of record.scheduled) register(scheduled, ref, record);
    if (record.verifiedSpotify) register(spotify, record.verifiedSpotify, record);
  }
  for (const key of Object.keys(directory.redirects ?? {})) {
    if (own(legacyRedirects, key)) throw new Error('Una redirección del lote coincide con una histórica: ' + key);
  }
  const redirects = { ...legacyRedirects, ...directory.redirects };
  for (const start of Object.keys(redirects)) {
    if (ids.has(start)) throw new Error('Una redirección apunta desde una ficha todavía activa: ' + start);
    const seen = new Set();
    let target = start;
    while (own(redirects, target)) {
      if (seen.has(target) || typeof redirects[target] !== 'string') throw new Error('Redirección circular o no válida: ' + start);
      seen.add(target);
      target = redirects[target];
    }
    if (!ids.has(target)) throw new Error('Redirección sin ficha de destino: ' + start);
  }
  return { ids, sources };
}

// Only a report built from the current public feeds and live official artist
// pages is passed by the CLI. This pure planner never writes or mutates input.
async function planReconciliation(directory, report, legacyRedirects = {}) {
  const { announcedArtistKey, canonicalArtistSource, artistFields, spotifyArtistId } = await identity;
  const { ids, sources } = await validateDirectory(directory, legacyRedirects);
  const next = structuredClone(directory);
  const actions = [], manual = report.pending.map(row => ({ key: row.key, status: row.status,
    disposition: row.status === 'conflict' ? 'review' : 'awaiting-evidence', reasons: row.conflicts ?? [],
    sharedProfiles: row.sharedProfiles, identities: row.identities }));
  const checks = new Map((report.contrast?.checks ?? []).map(check => [check.key, check]));
  const counts = new Map();
  for (const row of report.proposals) for (const group of row.identities) if (group.id) counts.set(group.id, (counts.get(group.id) ?? 0) + 1);
  const owners = new Map();
  for (const record of directory.artists) for (const field of identityFields) {
    const value = identityValue(field, record.fields[field], spotifyArtistId);
    if (value) {
      if (!owners.has(value)) owners.set(value, new Set());
      owners.get(value).add(record.id);
    }
  }
  for (const row of report.proposals) {
    const reasons = new Set();
    const check = checks.get(row.key);
    const appearances = row.identities.flatMap(group => group.appearances);
    const recordIds = new Set(row.identities.map(group => group.id).filter(Boolean));
    const records = [...recordIds].map(id => ids.get(id));
    const keep = ids.get(row.recommended?.id);
    const reject = reason => reasons.add(reason);
    const witness = new Map((check?.witnesses ?? []).map(source => [sourceRef(source), source]));
    const shared = new Map();
    if (row.status !== 'strong' || row.conflicts?.length || check?.status !== 'confirmed' || check?.conflicts?.length) reject('contraste-incompleto-o-contradictorio');
    for (const url of check?.matched ?? []) {
      const field = socials.find(field => canonicalSocial(field, url) === url);
      if (field && row.sharedProfiles.includes(url) && appearances.every(a => witness.get(sourceRef(a))?.state === 'read' && witness.get(sourceRef(a)).urls.includes(url))) {
        if (shared.has(field) && shared.get(field) !== url) reject('dos-cuentas-en-la-misma-red');
        shared.set(field, url);
      }
    }
    if (shared.size < 2) reject('menos-de-dos-redes-en-todas-las-fuentes');
    if (new Set(appearances.map(a => a.edition)).size !== appearances.length) reject('varias-apariciones-en-una-edicion');
    if (!keep || !recordIds.has(keep.id) || records.some(record => !record)) reject('sin-ficha-base-valida');
    if ([...recordIds].some(id => counts.get(id) !== 1)) reject('ficha-en-varias-propuestas');

    const exact = new Map();
    for (const a of appearances) {
      const key = announcedArtistKey(a.name, a.url);
      if (!key || exact.has(key)) { reject('referencia-repetida-o-invalida'); continue; }
      exact.set(key, a);
      const group = row.identities.find(group => group.appearances.includes(a));
      const owner = sources.get(key);
      if (!group || (owner && owner.id !== group.id)) reject('fuente-asignada-a-otra-ficha');
      // Do not turn a Spotify-only inference into a retirement of an existing ID.
      if (group?.id && !owner) reject('ficha-sin-referencia-exacta');
    }
    for (const record of records.filter(Boolean)) {
      if (Object.keys(record).some(field => !expectedRecordFields.has(field))) reject('metadatos-de-ficha-no-reconocidos');
      if (record.sources.some(s => !exact.has(announcedArtistKey(s.name, s.url)))) reject('fuentes-adicionales-sin-contrastar');
      if (record.id !== keep?.id && (record.locked.length || record.scheduled.length || record.verifiedSpotify)) reject('ficha-a-retirar-protegida-o-historica');
      for (const field of identityFields) {
        const stored = record.fields[field];
        const values = new Set(appearances.flatMap(a => witness.get(sourceRef(a))?.urls ?? []).filter(url => identityValue(field, url, spotifyArtistId) === url));
        if (values.size > 1) reject('cuentas-contradictorias:' + field);
        if (values.size && (stored === null || (record.locked.includes(field) && !stored))) reject('campo-suprimido:' + field);
        if (stored && values.size && !values.has(identityValue(field, stored, spotifyArtistId))) reject('dato-guardado-contradictorio:' + field);
      }
    }
    // Accounts already stored on another identity (even an unlocked or old
    // record that did not figure in the active cartels) are a veto, not proof.
    const witnessedUrls = new Set([...witness.values()].flatMap(source => source.urls));
    for (const url of witnessedUrls) if ([...(owners.get(url) ?? [])].some(id => !recordIds.has(id))) reject('cuenta-en-otra-ficha:' + url);

    const merged = keep && structuredClone(keep);
    if (merged) {
      for (const record of records.filter(record => record && record.id !== keep.id)) {
        for (const [field, value] of Object.entries(record.fields)) {
          if (!own(artistFields, field)) { reject('campo-no-reconocido:' + field); continue; }
          if (own(merged.fields, field)) {
            if (!equivalent(field, merged.fields[field], value, spotifyArtistId)) reject('campos-diferentes:' + field);
          } else if (merged.locked.includes(field)) reject('campo-bloqueado:' + field);
          else merged.fields[field] = value;
        }
      }
      for (const [field, value] of shared) {
        if (own(merged.fields, field)) {
          if (!equivalent(field, merged.fields[field], value, spotifyArtistId)) reject('dato-guardado-contradictorio:' + field);
        } else if (merged.locked.includes(field)) reject('campo-bloqueado:' + field);
        else merged.fields[field] = value;
      }
      if (!own(merged.fields, 'displayName') && !merged.locked.includes('displayName')) merged.fields.displayName = merged.name;
    }
    if (reasons.size) {
      const onlyIncomplete = check?.status === 'incomplete' && [...reasons].every(reason =>
        ['contraste-incompleto-o-contradictorio', 'menos-de-dos-redes-en-todas-las-fuentes'].includes(reason));
      manual.push({ key: row.key, status: 'manual', disposition: onlyIncomplete ? 'retry' : 'review', reasons: [...reasons].sort(),
        ids: [...recordIds], appearances, witnesses: check?.witnesses ?? [] });
      continue;
    }
    const added = [];
    const known = new Set(keep.sources.map(s => announcedArtistKey(s.name, s.url)));
    for (const [key, a] of exact) if (!known.has(key)) {
      const source = sources.get(key)?.sources.find(s => announcedArtistKey(s.name, s.url) === key) ?? { name: a.name, url: canonicalArtistSource(a.url) };
      merged.sources.push(structuredClone(source));
      added.push({ edition: a.edition, ...source });
    }
    const retired = [...recordIds].filter(id => id !== keep.id);
    if (!added.length && !retired.length) continue;
    next.artists = next.artists.filter(record => !retired.includes(record.id)).map(record => record.id === keep.id ? merged : record);
    if (retired.length) {
      next.redirects ??= {};
      for (const id of retired) next.redirects[id] = keep.id;
    }
    actions.push({ key: row.key, name: merged.fields.displayName ?? merged.name, keptId: keep.id, retiredIds: retired,
      addedSources: added, addedFields: Object.keys(merged.fields).filter(field => !own(keep.fields, field)), evidence: [...shared.values()],
      witnesses: check.witnesses });
  }
  await validateDirectory(next, legacyRedirects);
  return { next, actions, manual, summary: { applied: actions.length, retired: actions.reduce((sum, a) => sum + a.retiredIds.length, 0),
    linked: actions.reduce((sum, a) => sum + a.addedSources.length, 0), pending: manual.length,
    requiresReview: manual.filter(row => row.disposition === 'review').length,
    awaitingEvidence: manual.filter(row => row.disposition === 'awaiting-evidence').length,
    retry: manual.filter(row => row.disposition === 'retry').length } };
}

function applyPlan(file, snapshot, plan, backupDir, legacyRevision, checkLegacy = () => {}) {
  if (!plan.actions.length) return null;
  const text = JSON.stringify(plan.next, null, 2) + '\n';
  let journal;
  replaceDirectory(file, snapshot.revision, text, current => {
    checkLegacy();
    fs.mkdirSync(backupDir, { recursive: true });
    journal = path.join(backupDir, new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomUUID() + '.json');
    writeExclusive(journal, JSON.stringify({ version: 1, before: current.text, beforeHash: current.revision,
      afterHash: hash(text), legacyRevision, summary: plan.summary, actions: plan.actions, manual: plan.manual }, null, 2) + '\n');
  });
  return journal;
}

async function undoPlan(file, journalFile, legacyRedirects, legacyRevision) {
  const journal = JSON.parse(fs.readFileSync(journalFile, 'utf8'));
  if (journal.version !== 1 || typeof journal.before !== 'string' || hash(journal.before) !== journal.beforeHash || journal.legacyRevision !== legacyRevision) {
    throw new Error('La copia de recuperación no es válida o las redirecciones históricas han cambiado.');
  }
  await validateDirectory(JSON.parse(journal.before), legacyRedirects);
  const current = readSnapshot(file);
  if (current.revision === journal.beforeHash) return false;
  if (current.revision !== journal.afterHash) throw new Error('Hay cambios posteriores al lote; no se deshacen automáticamente.');
  return replaceDirectory(file, current.revision, journal.before);
}

async function run(args) {
  const legacyText = fs.readFileSync(legacyFile, 'utf8');
  const legacy = JSON.parse(legacyText), legacyRevision = hash(legacyText);
  if (args[0] === '--undo' && args.length === 2) {
    const journal = path.resolve(args[1]);
    if (path.dirname(journal) !== journalDir || path.extname(journal) !== '.json') throw new Error('Usa una copia de recuperación de importador/backups/artist-identities.');
    console.log(JSON.stringify({ undone: await undoPlan(directoryFile, journal, legacy, legacyRevision) }));
    return;
  }
  if (args.length && (args.length !== 1 || args[0] !== '--apply')) throw new Error('Uso: npm --prefix importador run reconcile:artists [-- --apply | --undo RUTA]');
  const snapshot = readSnapshot(directoryFile);
  const today = new Date().toISOString().slice(0, 10);
  const [catalog, roadburn] = await readLiveFeeds();
  const appearances = await collectAppearances(catalog, roadburn, today);
  const { report } = await buildContrastReview(appearances, snapshot.data.artists, { catalog, today });
  const plan = await planReconciliation(snapshot.data, report, legacy);
  const result = { mode: args.length ? 'apply-local' : 'preview', directoryRevision: snapshot.revision,
    sourceSummary: report.summary, checkCoverage: report.contrast.coverage, ...plan.summary, actions: plan.actions, manual: plan.manual };
  if (args.length) {
    result.journal = applyPlan(directoryFile, snapshot, plan, journalDir, legacyRevision, () => {
      if (hash(fs.readFileSync(legacyFile, 'utf8')) !== legacyRevision) throw new Error('Las redirecciones históricas han cambiado.');
    });
  }
  console.log(JSON.stringify(result, null, 2));
}

if (require.main === module) run(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { planReconciliation, validateDirectory, applyPlan, undoPlan };
