// Proposal-only adapter. No network, writes or automatic monitor integration.
const { load } = require('./html-reader');
const { readProfile } = require('./artist-source-contrast');
const { readNarrative, shortBiography } = require('./copenhell-narrative');
const { allowedText } = require('./catalog-artist-profiles');

const fieldsByLabel = new Map([['genre', 'genre'], ['country', 'country'], ['country of origin', 'country'], ['land', 'country']]);
const clean = value => String(value ?? '').replace(/\s+/gu, ' ').trim();

async function readCopenhellProfile(appearance, html) {
  if (appearance?.edition !== 'copenhell-2027' || typeof html !== 'string' ||
      Buffer.byteLength(html) > 2 * 1024 * 1024) return { state: 'unsupported' };
  const $ = load(html);
  const article = $('main > article');
  if (article.length !== 1 || article.find('article').length) return { state: 'unconfirmed' };
  const evidence = await readProfile(appearance, $);
  if (evidence.state !== 'read') return evidence;
  const values = new Map();
  article.find('dl dt').each((_, node) => {
    const term = $(node), definition = term.next('dd');
    if (term.closest('nav, aside, footer').length || definition.length !== 1 || definition.find('a, dl').length) return;
    const field = fieldsByLabel.get(clean(term.text()).toLowerCase());
    const value = clean(definition.text());
    if (!field || !allowedText(value) || value === '124' ||
        /^(?:unknown|n\/a|tba|tbc|desconocido|ukendt|[-–])$/i.test(value)) return;
    if (field === 'genre' && value.split(/[,;|]|\s+\/\s+/).filter(part => part.trim()).length > 2) return;
    if (!values.has(field)) values.set(field, new Set());
    values.get(field).add(value);
  });
  const conflicts = new Set(evidence.conflicts);
  const profile = { ...evidence.profile };
  for (const [field, candidates] of values) {
    if (candidates.size !== 1) conflicts.add(field);
    else profile[field] = [...candidates][0];
  }
  const narrative = readNarrative(appearance, article, $);
  for (const field of narrative.conflicts) conflicts.add(field);
  const narrativeFacts = { ...narrative.facts };
  for (const field of ['country', 'genre']) {
    const fact = narrativeFacts[field];
    if (!fact) continue;
    if (conflicts.has(field) || (profile[field] && profile[field].toLowerCase() !== fact.value.toLowerCase())) {
      conflicts.add(field);
      delete narrativeFacts[field];
    }
  }
  for (const field of conflicts) delete narrativeFacts[field];
  const description = shortBiography(appearance.name, narrativeFacts);
  return { state: 'read', profile, conflicts: [...conflicts].sort(),
    ...(Object.keys(narrativeFacts).length && { narrative: { facts: narrativeFacts, ...(description && { description }) } }) };
}

module.exports = { readCopenhellProfile };
