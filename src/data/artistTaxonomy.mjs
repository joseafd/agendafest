export const bandFilterKey = (value) => value.normalize('NFKD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();
const splitLabels = (value) => value?.split(/[,;|/·]/).map(item => item.trim()).filter(Boolean) ?? [];
export const displayArtistLabel = (label, language) =>
  label.toLocaleLowerCase(language).replace(/\p{L}/u, initial => initial.toLocaleUpperCase(language));

const translatedGenres = new Map(Object.entries({
  'german metalcore': 'Metalcore alemán', 'french metal': 'Metal francés',
  'french death metal': 'Death metal francés', 'swedish death metal': 'Death metal sueco',
  'norwegian black metal': 'Black metal noruego', 'american metalcore': 'Metalcore estadounidense',
  'alternative metal': 'Metal alternativo', 'alternative rock': 'Rock alternativo',
  'melodic death metal': 'Death metal melódico', 'technical death metal': 'Death metal técnico',
  'progressive death metal': 'Death metal progresivo', 'symphonic metal': 'Metal sinfónico',
  'progressive metal': 'Metal progresivo', 'progressive rock': 'Rock progresivo',
  'modern rock': 'Rock moderno', 'industrial metal': 'Metal industrial', 'industrial rock': 'Rock industrial',
  'gothic metal': 'Metal gótico', 'gothic rock': 'Rock gótico', 'folk metal': 'Folk metal',
  'power metal': 'Power metal', 'heavy metal': 'Heavy metal', 'death metal': 'Death metal',
  'black metal': 'Black metal', 'thrash metal': 'Thrash metal', 'doom metal': 'Doom metal',
  'sludge metal': 'Sludge metal', 'nu metal': 'Nu metal', 'metalcore': 'Metalcore',
  'deathcore': 'Deathcore', 'hardcore': 'Hardcore', 'melodic hardcore': 'Hardcore melódico',
  'post-hardcore': 'Post-hardcore', 'punk rock': 'Punk rock', 'horror punk': 'Punk de horror',
  'rock': 'Rock', 'punk': 'Punk', 'metal': 'Metal'
}));

const genres = new Map([
  ['metal symphonique', 'metal sinfónico'], ['metal progressif', 'metal progresivo'],
  ['deathcore symphonique', 'deathcore sinfónico'], ['symphonic deathcore', 'deathcore sinfónico'],
  ['black metal symphonique', 'black metal sinfónico'], ['symphonic black metal', 'black metal sinfónico'],
  ['thrash metal industriel', 'thrash metal industrial'], ['industrial thrash metal', 'thrash metal industrial'],
  ['hardcore melodique', 'hardcore melódico'], ['hardcore melodico', 'hardcore melódico'],
  ['metal industriel', 'metal industrial'], ['nu metal indus', 'nu metal industrial'],
  ['death metal technique', 'death metal técnico'], ['folk oscuro', 'dark folk'],
  ['power-pop', 'power pop'], ['mathrock', 'math rock'], ['doom', 'doom metal'],
  ['sludge', 'sludge metal'],
  ['electronic', 'electrónica'], ['musica electronica', 'electrónica'],
  ['modern metal', 'metal moderno'], ['avant-garde metal', 'metal de vanguardia'],
  ['rock melodico', 'rock melódico'],
  ['post rock', 'post-rock'], ['post-rock', 'post-rock'], ['postrock', 'post-rock'],
  ['post metal', 'post-metal'], ['post-metal', 'post-metal'], ['postmetal', 'post-metal'],
  ['pop punk', 'pop punk'], ['pop-punk', 'pop punk'],
  ['metal core', 'metalcore'], ['metal-core', 'metalcore'],
  ['deathcore', 'deathcore'], ['death core', 'deathcore'], ['death-core', 'deathcore'],
  ['blackmetal', 'black metal'], ['black-metal', 'black metal'],
  ['deathmetal', 'death metal'], ['death-metal', 'death metal'],
  ['heavy-metal', 'heavy metal'], ['heavymetal', 'heavy metal'],
  ['hard-rock', 'hard rock'], ['hardrock', 'hard rock'], ['rock alternatif', 'rock alternativo'],
  ['alternative rock', 'rock alternativo'], ['rock alternativo', 'rock alternativo'],
  ['punkrock', 'punk rock'], ['nu-metal', 'nu metal'],
  ['post hardcore', 'post-hardcore'], ['post black metal', 'post-black metal'],
  ['alternative metal', 'metal alternativo'], ['metal alternatif', 'metal alternativo'],
  ['death metal melodique', 'death metal melódico'], ['melodic death metal', 'death metal melódico'],
  ['death metal melodico', 'death metal melódico'],
]);

export const genreLabels = (value) => [...new Set(splitLabels(value).map(raw => {
  const clean = raw.replace(/[–—‐]/gu, '-').replace(/\s+/gu, ' ').toLowerCase();
  return genres.get(bandFilterKey(clean)) ?? translatedGenres.get(clean)?.toLowerCase() ?? clean;
}))];

// Limit the public profile and its filters, not normalization of source metadata.
export const profileGenreLabels = (value) => genreLabels(value).slice(0, 2);

// Validate ISO regions explicitly. Intl also accepts invented two-letter codes.
const countryCodes = `AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ
BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ
CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ
DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR
GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU
ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ
LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ
NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA
RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ
TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW`.split(/\s+/);
const translatedRegions = Object.fromEntries(['es', 'en', 'fr'].map(language =>
  [language, new Intl.DisplayNames(language, { type: 'region' })]));
const countryAliases = new Map([
  ['united states of america', 'US'], ['u.s.a.', 'US'], ['u.k.', 'GB'], ['the netherlands', 'NL'],
  ['scotland', 'GB'], ['escocia', 'GB'], ['wales', 'GB'], ['gales', 'GB'], ['czech republic', 'CZ'],
  ['eeuu', 'US'], ['ee. uu.', 'US'], ['usa', 'US'], ['uk', 'GB'], ['england', 'GB'],
  ['inglaterra', 'GB'], ['royaume-uni', 'GB'], ['gran bretana', 'GB'], ['republica checa', 'CZ'],
]);
for (const display of Object.values(translatedRegions)) for (const code of countryCodes) {
  countryAliases.set(bandFilterKey(display.of(code) ?? code), code);
  countryAliases.set(code.toLowerCase(), code);
}

export const artistCountries = (value) => splitLabels(value)
  .map(label => label === 'Espa\uFFFD\uFFFDa' ? 'España' : label)
  .filter(label => !label.includes('\uFFFD')).map(label => {
  const normalized = bandFilterKey(label.replace(/\s+/gu, ' '));
  const code = countryAliases.get(normalized);
  return { label, code, key: code ? `country:${code}` : normalized };
});

export const artistCountryLabel = (label, code, language) =>
  (code && translatedRegions[language].of(code)) || displayArtistLabel(label, language);

export const artistOriginLabel = (value, language) => [...new Set(artistCountries(value)
  .map(({ label, code }) => artistCountryLabel(label, code, language)))].join(' · ');
