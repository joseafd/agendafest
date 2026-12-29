// Studio-only local quality checks. A text heuristic is not identity evidence.
const identity = require('../src/data/artistIdentity.mjs');
const { createHash } = require('node:crypto');
// Fingerprints of rejected texts from the documented 25/12 audit; no old
// biography is reproduced, and the fingerprint is scoped to the artist alias.
const knownErrors = require('./artist-quality-known-errors.json');
const essential = ['description', 'country', 'genre', 'imageUrl', 'spotifyUrl'];
const links = ['imageUrl', 'logoUrl', 'officialWebsite', 'spotifyUrl', 'youtubeUrl', 'instagramUrl', 'facebookUrl', 'tiktokUrl', 'xUrl', 'bandcampUrl'];
const clean = value => typeof value === 'string' ? value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase() : '';
const aliases = row => [row.name, row.fields?.displayName, ...(row.sources ?? []).map(s => s.name)].filter(Boolean);

// These patterns describe the subject of the entry, not mere mentions in a
// legitimate artist bio (e.g. "publicó con Art Gates Records").
const unrelated = [
  /^art gates records (?:es|is) (?:un sello|an? (?:independent )?record label)\b/i,
  /^coca-cola zero\b.{0,150}\b(?:bebida|soft drink)\b/i,
  /^los portland trail blazers\b/i,
  /^(?:la )?brit school\b.{0,220}\b(?:colegio|school)\b/i,
  /^los discos ilustrados\b.{0,100}\b(?:discos|fonográficos)\b/i,
];

// A festival or label may repeat its own accounts across artist pages.
function sharedAccounts(roster) {
  const { account, socials } = require('./import-report');
  const owners = new Map();
  for (const row of roster) for (const field of socials) {
    const id = account(field, row.profile?.[field]);
    if (!id) continue;
    const key = field + ':' + id;
    if (!owners.has(key)) owners.set(key, new Set());
    owners.get(key).add(clean(row.name));
  }
  return row => socials.filter(field => owners.get(field + ':' + account(field, row.profile?.[field]))?.size > 1);
}

function spotifyCover(value) {
  try {
    const url = new URL(value);
    return /(^|\.)(scdn\.co|spotifycdn\.com|spotify\.com)$/i.test(url.hostname) &&
      /\/ab67616d/i.test(decodeURIComponent(url.pathname));
  } catch { return false; }
}

function validLink(value, field, spotifyArtistId) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
    if (field === 'spotifyUrl') return !!spotifyArtistId(value);
    if (['imageUrl','thumbnailUrl','logoUrl'].includes(field) && spotifyCover(value)) return false;
    if (['instagramUrl','facebookUrl','xUrl','tiktokUrl'].includes(field) &&
        /^\/(?:$|(?:tr|login|sharer(?:\.php)?|share|intent|dialog|plugins|p|reels?|stories|events|groups|explore|watch|hashtag)(?:\/|$))/i.test(decodeURIComponent(url.pathname))) return false;
    const host = url.hostname.replace(/^(www\.|m\.)/, '').toLowerCase();
    const expected = { instagramUrl: ['instagram.com'], facebookUrl: ['facebook.com', 'fb.com'], tiktokUrl: ['tiktok.com'],
      xUrl: ['x.com', 'twitter.com'], youtubeUrl: ['youtube.com', 'youtu.be', 'youtube-nocookie.com'] };
    if (field === 'youtubeUrl' && /^\/channel\//.test(url.pathname) && !/^\/channel\/UC[\w-]{22}\/?$/.test(url.pathname)) return false;
    if (Object.hasOwn(expected, field)) return expected[field].includes(host);
    if (field === 'bandcampUrl') return /^[a-z0-9-]+\.bandcamp\.com$/.test(host);
    return true;
  } catch { return false; }
}

async function createQualityChecker(directory) {
  const { artistSearchKey, spotifyArtistId } = await identity;
  const names = new Map(), biographies = new Map(), spotify = new Map(), images = new Map();
  const register = (map, key, row) => {
    if (!key) return;
    const group = map.get(key) ?? new Set();
    group.add(row); map.set(key, group);
  };
  for (const row of directory) {
    for (const name of aliases(row)) register(names, artistSearchKey(name), row);
    register(biographies, clean(row.fields?.description), row);
    register(spotify, spotifyArtistId(row.fields?.spotifyUrl), row);
    register(spotify, row.verifiedSpotify, row);
    register(images, clean(row.fields?.imageUrl) === '124' ? '' : row.fields?.imageUrl, row);
  }
  return ({ name, fields = {}, artistId, locked = [], matchByName = false }) => {
    const issues = [];
    const add = (field, severity, code, message, related = []) =>
      issues.push({ field, severity, code, message, protected: locked.includes(field) || fields[field] === null,
        ...(related.length && { related: related.map(row => ({ id: row.id, name: row.name })) }) });
    const record = directory.find(row => row.id === artistId);
    const ownNames = new Set([name, ...(record ? aliases(record) : [])].map(artistSearchKey));
    const others = (map, key) => [...(map.get(key) ?? [])].filter(row => row.id !== artistId &&
      !(matchByName && !artistId && aliases(row).some(alias => ownNames.has(artistSearchKey(alias)))));
    for (const key of [...essential, ...links.filter(field => !essential.includes(field))]) {
      const value = fields[key];
      if (value === '124') add(key, 'error', 'placeholder', 'Valor heredado 124: no es un dato válido.');
      else if (value != null && typeof value !== 'string') add(key, 'error', 'invalid-value', 'El dato no es texto válido.');
      else if (['imageUrl','logoUrl'].includes(key) && spotifyCover(value)) {
        add(key, 'error', 'spotify-cover', 'Spotify identifica una portada de disco. Se necesita una fotografía del artista.');
      } else if (clean(value) && links.includes(key) && !validLink(value, key, spotifyArtistId)) {
        // Localised Spotify links are URLs, but the current identity parser cannot use them.
        add(key, 'error', 'invalid-link', 'Enlace no reconocido por AgendaFest; revisa su formato y destino.');
      } else if (!clean(value) && essential.includes(key)) {
        add(key, 'pending', 'missing', locked.includes(key) || value === null ? 'Ausencia protegida en Studio.' : 'Dato pendiente; no se debe inventar.');
      }
    }
    const {account,socials} = require('./import-report');
    for (const field of socials) {
      const id = account(field,fields[field]);
      if (!id) continue;
      const related = directory.filter(other=>other.id!==artistId && !(matchByName && !artistId && aliases(other).some(alias=>ownNames.has(artistSearchKey(alias)))) && account(field,other.fields?.[field])===id);
      if (related.length) add(field,'review','shared-social','Enlace compartido con otra ficha. Comprueba la atribución.',related);
      if (field==='youtubeUrl' && ['d_k8S-L81_A','hZsgcolHOcc','channel/UC-K-7Lp7E78-q7L-LzWqVjg'].includes(id))
        add(field,'error','quarantined-social','Enlace retirado por atribución dudosa. Aporta otro enlace acreditado.');
    }
    const bio = clean(fields.description);
    if (bio && bio !== '124') {
      if (/\b(?:is an? estadounidense|are a scottish .{0,30}band de|band formed in)\b/i.test(bio))
        add('description','error','mixed-biography','Idioma mezclado en la biografía. Revisa la traducción.');
      if (/^(?:d\. |muchos de sus sencillos|la agrupación fue de las primeras)/i.test(bio))
        add('description','review','fragment','Comprueba si falta el principio de la biografía.');
      const fingerprint = createHash('sha256').update(bio).digest('hex');
      if ([...ownNames].some(key => knownErrors[key] === fingerprint)) {
        add('description', 'error', 'known-rejected-biography', 'Esta biografía ya se descartó en la auditoría acreditada del 25/12/2026.');
      }
      if (unrelated.some(pattern => pattern.test(bio))) add('description', 'error', 'unrelated-subject', 'La biografía comienza describiendo una entidad ajena al artista.');
      if (/(?:…|\.\.\.)$/u.test(bio)) add('description', 'review', 'possible-truncation', 'Biografía posiblemente truncada.');
      const subject = /^(.{2,100}?)\s+(?:es|fue|son|is|was|are)\s+(?:una?|an?|the)\s+(?:banda|grupo|formación|agrupación|band|group)\b/iu.exec(bio)?.[1];
      const subjectKey = artistSearchKey(subject);
      if (subjectKey && !ownNames.has(subjectKey)) {
        const related = others(names, subjectKey);
        if (related.length) add('description', 'review', 'other-artist-subject', 'El sujeto inicial coincide con otra banda; contrasta la fuente.', related);
      }
      const repeated = others(biographies, bio);
      if (bio.length >= 50 && repeated.length) add('description', 'review', 'duplicate-biography', 'Texto idéntico al de otra ficha; comprueba que no sea una copia incorrecta.', repeated);
    }
    const spotifyId = spotifyArtistId(fields.spotifyUrl);
    if (spotifyId) {
      const shared = others(spotify, spotifyId);
      if (shared.length) add('spotifyUrl', 'error', 'shared-spotify', 'El ID de Spotify está asociado a otra ficha. No acredita que sean el mismo artista.', shared);
    }
    if (validLink(fields.imageUrl, 'imageUrl', spotifyArtistId)) {
      const shared = others(images, fields.imageUrl);
      if (shared.length) add('imageUrl', 'review', 'shared-image', 'La imagen se comparte con otra ficha; revisa si corresponde al artista.', shared);
    }
    return issues;
  };
}

async function reviewIntakeQuality(edition, directory, identities, photos) {
  const checker = await createQualityChecker(directory);
  const { announcedArtistKey, spotifyArtistId } = await identity;
  const roster = edition.lineupWatch?.artists ?? edition.posterLineup?.artists ?? [];
  const records = new Map(directory.map(row => [row.id, row]));
  const shared = sharedAccounts(roster);
  const matches = new Map((identities?.results ?? []).map(row => [announcedArtistKey(row.name, row.url), row]));
  const photoRows = new Map((photos?.results ?? []).map(row => [announcedArtistKey(row.name, row.url), row]));
  const results = roster.map(appearance => {
    const url = appearance.url ?? edition.posterLineup?.source;
    const match = matches.get(announcedArtistKey(appearance.name, url));
    // Review both the raw source and the actual linked record, never borrow
    // fields from a nominal candidate or alter either object.
    const record = ['linked', 'verified-spotify','verified-social'].includes(match?.status) ? records.get(match.artistId) : undefined;
    const source = appearance.profile ?? {};
    const sourceIssues = checker({ name: appearance.name, fields: source, artistId: record?.id, matchByName: true });
    for (const field of shared(appearance)) sourceIssues.push({ field, severity: 'review', code: 'shared-social-in-lineup',
      message: 'Varias bandas del cartel enlazan la misma cuenta. Revisa a quién pertenece antes de incorporarla.' });
    const ownIssues = record ? checker({ name: appearance.name, fields: record.fields, artistId: record.id, locked: record.locked }) : [];
    const issues = [
      ...sourceIssues.filter(i => i.severity !== 'pending').map(i => ({ ...i, origin: 'fuente oficial' })),
      ...ownIssues.filter(i => i.severity !== 'pending' || i.protected).map(i => ({ ...i, origin: 'directorio' })),
      ...sourceIssues.filter(i => i.severity === 'pending' && !record?.fields[i.field] && !record?.locked?.includes(i.field) && record?.fields[i.field] !== null)
        .map(i => ({ ...i, origin: 'fuente/directorio' })),
    ];
    issues.push(...require('./artist-field-review').contrast(record,url,source));
    const status = ['error', 'review', 'pending'].find(level => issues.some(i => i.severity === level)) ?? 'clear';
    // Product priorities are distinct from the exhaustive quality checklist.
    // Never use a nominal photo or the fields of an unlinked candidate.
    const field = key => record?.locked?.includes(key) || record?.fields?.[key] === null ? record.fields[key] : record?.fields?.[key] || source[key];
    const valid = key => validLink(field(key), key, spotifyArtistId) && !issues.some(i => i.field === key && i.severity === 'error');
    const photo = photoRows.get(announcedArtistKey(appearance.name, url));
    const artwork = match?.status !== 'conflict' && photo?.category !== 'conflict' && (photo?.existing || photo?.category === 'accredited' || valid('logoUrl'));
    const genre = !!clean(field('genre')) && field('genre') !== '124' && !issues.some(i => i.field === 'genre' && i.severity === 'error');
    const music = match?.status !== 'conflict' && photo?.category !== 'conflict' && (valid('youtubeUrl') || valid('bandcampUrl') || (valid('spotifyUrl') && !!(record?.verifiedSpotify || spotifyArtistId(source.spotifyUrl) || (photo?.status === 'saved' && photo.savedSpotifyUrl === field('spotifyUrl')))) || (photo?.status === 'spotify' && !!photo.spotifyUrl));
    const description = field('description');
    const biography = clean(description) && description !== '124' && !issues.some(i => i.field === 'description' && ['error', 'review'].includes(i.severity))
      ? { text: description, source: record?.fields?.description === description ? 'Directorio de artistas' : appearance.biographyEvidence || url,
        ...(record?.fields?.description !== description && appearance.biographySourceType && { sourceType: appearance.biographySourceType }),
        ...(record?.fields?.description !== description && appearance.biographyInitial && { initial: true }) } : null;
    const minimum = { identity: !!record, artwork: !!artwork, genre, music: !!music };
    return { name: appearance.name, url, ...(record && { artistId: record.id }), status, issues, minimum, biography };
  });
  const counts = Object.fromEntries(['error', 'review', 'pending', 'clear'].map(level => [level, results.filter(row => row.status === level).length]));
  const minimum = Object.fromEntries(['identity', 'artwork', 'genre', 'music'].map(key => [key, results.filter(row => row.minimum[key]).length]));
  minimum.complete = results.filter(row => Object.values(row.minimum).every(Boolean)).length;
  return { total: results.length, counts, results, minimum, biographies: results.filter(row => row.biography && !row.biography.initial).length,
    initialBiographies: results.filter(row => row.biography?.initial).length };
}

// Legacy import wizard: examine proposed values before Excel comparison/save.
// Empty values remain proposals to preserve existing workbook data.
async function reviewLegacyQuality(lineup, directory) {
  const { normalizeArtistName, spotifyArtistId } = await identity;
  const checker = await createQualityChecker(directory);
  const ids = new Map(), texts = new Map();
  const shared = sharedAccounts(lineup.map(row => ({ name: row.artistName, profile: row })));
  for (const row of lineup) {
    const name = normalizeArtistName(row.artistName);
    for (const id of new Set([row.spotifyId, spotifyArtistId(row.spotifyUrl)].filter(Boolean))) {
      const artists = ids.get(id) ?? new Set();
      artists.add(name); ids.set(id, artists);
    }
    const bio = clean(row.bio);
    if (bio.length >= 50) {
      const artists = texts.get(bio) ?? new Set();
      artists.add(name); texts.set(bio, artists);
    }
  }
  return lineup.map((row, index) => {
    const fields = { ...row, description: row.bio, spotifyUrl: row.spotifyUrl || (row.spotifyId ? 'https://open.spotify.com/artist/' + row.spotifyId : '') };
    const issues = checker({name: row.artistName, fields, matchByName: true});
    const add = (field, severity, code, message) => issues.push({field, severity, code, message});
    for (const field of shared({ profile: row })) add(field, 'review', 'shared-social-in-lineup',
      'Varias bandas del cartel enlazan la misma cuenta. Revisa a quién pertenece antes de incorporarla.');
    if (row.spotifyId && !/^[A-Za-z0-9]{22}$/.test(row.spotifyId)) add('spotifyId', 'error', 'invalid-id', 'ID Spotify no válido.');
    if (row.spotifyId && row.spotifyUrl && spotifyArtistId(row.spotifyUrl) !== row.spotifyId) add('spotifyId', 'error', 'discordant-id', 'El ID y la URL de Spotify no corresponden.');
    if ([row.spotifyId, spotifyArtistId(row.spotifyUrl)].some(id => id && ids.get(id)?.size > 1)) add('spotifyId', 'error', 'shared-id-in-lineup', 'El ID de Spotify se repite en artistas con nombres distintos de este cartel.');
    if (texts.get(clean(row.bio))?.size > 1) add('description', 'review', 'duplicate-bio-in-lineup', 'Biografía idéntica en varios artistas de este cartel.');
    return { row: index + 1, name: row.artistName, issues };
  });
}

module.exports = { createQualityChecker, reviewIntakeQuality, reviewLegacyQuality, validLink, spotifyCover, sharedAccounts };
