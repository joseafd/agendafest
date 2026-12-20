// Conservative, local extraction. Values are proposals for human review, never automatic updates.
const countries = {
  danske: 'Dinamarca', belgiske: 'Bélgica', svenske: 'Suecia', norske: 'Noruega', finske: 'Finlandia',
  tyske: 'Alemania', britiske: 'Reino Unido', amerikanske: 'Estados Unidos', franske: 'Francia',
  islandske: 'Islandia', polske: 'Polonia', hollandske: 'Países Bajos', nederlandske: 'Países Bajos',
  canadiske: 'Canadá', australske: 'Australia', spanske: 'España',
};
const genres = {
  'post-hardcore': 'Post-hardcore', 'post-metal': 'Post-metal', 'post-rock': 'Post-rock',
  'dødsmetal': 'Death metal', 'death metal': 'Death metal', 'hård rock': 'Hard rock',
  'hard rock': 'Hard rock', 'hardcore punk': 'Hardcore punk', 'hardcore': 'Hardcore',
  'heavy metal': 'Heavy metal', 'rock': 'Rock', 'metalcore': 'Metalcore',
  'doom metal': 'Doom metal', 'thrash metal': 'Thrash metal', 'black metal': 'Black metal',
  'progressiv metal': 'Metal progresivo', 'progressive metal': 'Metal progresivo',
  'stoner rock': 'Stoner rock', 'punk rock': 'Punk rock',
};
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const clean = value => String(value ?? '').replace(/\s+/gu, ' ').trim();

function readNarrative(appearance, article, $) {
  // Shape observed on the official Copenhell page; abstain if a second text block exists.
  const body = article.find('.wysiwyg');
  const facts = {}, conflicts = new Set();
  if (body.length !== 1 || body.closest('nav, aside, footer').length) return { facts, conflicts: [] };
  const observations = new Map();
  const add = (field, value, paragraph, rule) => {
    if (!observations.has(field)) observations.set(field, []);
    observations.get(field).push({ value, paragraph, rule });
  };
  const name = escape(clean(appearance.name));
  const nationality = new RegExp('(?:^|[.!?]\\s+)(?:Det |De )?(' + Object.keys(countries).join('|') + ')\\s+' + name + '(?=\\s|[,.!?])', 'giu');
  const formation = new RegExp('(?:^|[.!?]\\s+)(?:Bandet|Trioen|Kvartetten|Gruppen|' + name + ') blev (?:dannet|stiftet|grundlagt)(?: i [\\p{L}\\p{M} -]{1,50})? i (19[0-9]{2}|20[0-2][0-9])(?=[,.!?\\s]|$)', 'giu');
  const subject = new RegExp('(?:^|[.!?]\\s+)(?:Lyden|Bandet|Trioen|Kvartetten|(?:' + Object.keys(countries).join('|') + ')\\s+' + name + '|' + name + ') (?:blander|spiller|kombinerer) ([^.!?]{1,180})', 'giu');
  body.find('p').each((index, node) => {
    if ($(node).closest('nav, aside, footer, article article').length) return;
    const text = clean($(node).text());
    if (!text || text.length > 2000) return;
    for (const match of text.matchAll(nationality)) add('country', countries[match[1].toLowerCase()], index + 1, 'nationality-before-exact-name');
    for (const match of text.matchAll(formation)) {
      if (Number(match[1]) <= 2026) add('formedYear', match[1], index + 1, 'explicit-formation-year');
    }
    for (const match of text.matchAll(subject)) {
      // Only accept a complete, controlled list; descriptions of influences or mixed
      // prose must not be reduced to the first genre tokens that happen to match.
      const phrase = match[1].split(/\s+(?:med|i et|i en|som)\s+/iu)[0].trim();
      const names = phrase.split(/\s*(?:,\s*(?:og\s+)?|\s+og\s+)\s*/iu).map(v => genres[v.toLowerCase()]);
      if (!names.length || names.some(v => !v)) continue;
      const unique = [...new Set(names)];
      if (unique.length > 2) { conflicts.add('genre'); continue; }
      add('genre', unique.join(', '), index + 1, 'explicit-controlled-genre-list');
    }
  });
  for (const [field, values] of observations) {
    if (new Set(values.map(v => v.value)).size !== 1 || conflicts.has(field)) conflicts.add(field);
    else facts[field] = values[0];
  }
  return { facts, conflicts: [...conflicts].sort() };
}

function shortBiography(name, facts) {
  const { country, genre, formedYear } = facts;
  if ([country, genre, formedYear].filter(Boolean).length < 2) return undefined;
  const sentences = [];
  if (country) sentences.push(name + ' es una banda originaria de ' + country.value + '.');
  if (genre) sentences.push((country ? 'Su música' : 'La música de ' + name) + ' se encuadra en ' + genre.value + '.');
  if (formedYear) sentences.push((country || genre ? 'La formación' : name) + ' se constituyó en ' + formedYear.value + '.');
  return sentences.join(' ');
}
module.exports = { readNarrative, shortBiography };
