// Studio only. Use short original text from explicitly stated facts, not copied
// promotional prose. No search-engine scraping or inferred dates.
const { spotifySearchKey } = require('./catalog-spotify-photos');

function readBiographyFacts($, name, today) {
  const key = spotifySearchKey(name);
  if (!key || !$('h1, h2').toArray().some(node => spotifySearchKey($(node).text().trim()) === key)) return;
  const years = new Set();
  const maxYear = Number(today.slice(0, 4));
  const addYear = value => {
    const year = Number(/^(\d{4})(?:$|-)/.exec(String(value ?? ''))?.[1]);
    if (year >= 1900 && year <= maxYear) years.add(year);
  };
  $('script[type="application/ld+json"]').each((_, node) => {
    try {
      const data = JSON.parse($(node).text());
      const entries = Array.isArray(data) ? data : [data, ...(Array.isArray(data?.['@graph']) ? data['@graph'] : [])];
      for (const entry of entries) if ([entry?.['@type']].flat().includes('MusicGroup') && spotifySearchKey(entry.name) === key) addYear(entry.foundingDate);
    } catch { /* malformed structured data */ }
  });
  // Only accept statements whose grammatical subject is the named artist or
  // an immediately following band/group clause in an artist paragraph.
  $('main p, article p, .entry-content p, .elementor-widget-text-editor p').each((_, node) => {
    const text = $(node).text().replace(/\s+/gu, ' ').trim();
    const clause = text.split(/[.!?](?:\s|$)/u)[0];
    const match = /^(.*?)\s+(?:(?:was|were|fue|se)\s+)?(?:formed|founded|established|fundad[ao]s?|formad[ao]s?|naci[oó]|surgi[oó]|form[oó])\s+(?:in|en)\s+(\d{4})\b/iu.exec(clause) ||
      /^(.*?)\s+(?:is|are|es|son)\s+(?:a|an|una?|the)\s+[^,;.!?]{0,80}\b(?:band|group|banda|grupo|formación)\s+(?:formed|founded|formad[ao]|fundad[ao])\s+(?:in|en)\s+(\d{4})\b/iu.exec(clause);
    if (!match) return;
    const subject = match[1].trim();
    if (spotifySearchKey(subject) !== key) return;
    addYear(match[2]);
  });
  if (years.size === 1) return { formed: [...years][0] };
}

async function reviewBiographies(roster, getPage, today, { limit = 40, concurrency = 4, deadlineMs = 30000 } = {}) {
  const queue = roster.filter(a => !a.profile?.description && (a.biographySource || a.url)).slice(0, limit);
  const replacements = new Map(), deadline = Date.now() + deadlineMs;
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length && Date.now() < deadline) {
      const artist = queue.shift(), url = artist.biographySource || artist.url;
      try {
        const facts = readBiographyFacts(await getPage(url), artist.name, today);
        if (!facts) continue;
        const genre = artist.profile?.genre;
        const description = `${artist.name.toUpperCase()} inició su trayectoria en ${facts.formed}.${genre ? ` Su propuesta musical se encuadra en ${genre}.` : ''}`;
        replacements.set(artist, { ...artist, profile: { ...artist.profile, description }, biographyEvidence: url });
      } catch { /* Missing or inaccessible source is not a biography. */ }
    }
  }));
  return roster.map(artist => replacements.get(artist) ?? artist);
}

module.exports = { readBiographyFacts, reviewBiographies };
