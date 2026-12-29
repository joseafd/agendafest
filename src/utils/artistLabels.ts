import type { Language } from './translations';
import { artistSearchKey } from '../data/artistIdentity.mjs';
export { artistSearchKey } from '../data/artistIdentity.mjs';

export const bandFilterKey = (value: string) => value.normalize('NFKD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();
const splitLabels = (value?: string) => value?.split(/[,;|/]/).map(item => item.trim()).filter(Boolean) ?? [];
export const artistInitial = (name: string) => /^[a-z]/.exec(artistSearchKey(name))?.[0].toUpperCase() ?? '#';
export const displayArtistLabel = (label: string, language: Language) =>
  label.toLocaleLowerCase(language).replace(/\p{L}/u, initial => initial.toLocaleUpperCase(language));

const genres = new Map([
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

export const genreLabels = (value?: string) => [...new Set(splitLabels(value).map(raw => {
  const clean = raw.replace(/[–—‐]/gu, '-').replace(/\s+/gu, ' ').toLowerCase();
  return genres.get(bandFilterKey(clean)) ?? clean;
}))];

// Limit the public profile and its filters, not normalization of source metadata.
export const profileGenreLabels = (value?: string) => genreLabels(value).slice(0, 2);

const countryCodes = 'AR AT AU BA BE BG BR CA CH CL CN CO CZ DE DK ES FI FO FR GB GR HR HU ID IE IL IN IS IT JP KR LT LU LV MX NL NO NZ PE PL PT RO RS RU SE SI SK TN TR UA US ZA'.split(' ');
const translatedRegions = Object.fromEntries((['es', 'en', 'fr'] as const).map(language =>
  [language, new Intl.DisplayNames(language, { type: 'region' })])) as Record<Language, Intl.DisplayNames>;
const countryAliases = new Map<string, string>([
  ['eeuu', 'US'], ['ee. uu.', 'US'], ['usa', 'US'], ['uk', 'GB'], ['england', 'GB'],
  ['inglaterra', 'GB'], ['royaume-uni', 'GB'], ['gran bretana', 'GB'], ['republica checa', 'CZ'],
]);
for (const display of Object.values(translatedRegions)) for (const code of countryCodes) {
  countryAliases.set(bandFilterKey(display.of(code) ?? code), code);
  countryAliases.set(code.toLowerCase(), code);
}

export const artistCountries = (value?: string) => splitLabels(value)
  .map(label => label === 'Espa��a' ? 'España' : label)
  .filter(label => !label.includes('�')).map(label => {
  const normalized = bandFilterKey(label);
  const code = countryAliases.get(normalized);
  return { label, code, key: code ? `country:${code}` : normalized };
});

export const artistCountryLabel = (label: string, code: string | undefined, language: Language) =>
  (code && translatedRegions[language].of(code)) || displayArtistLabel(label, language);

export const artistOriginLabel = (value: string | undefined, language: Language) => [...new Set(artistCountries(value)
  .map(({ label, code }) => artistCountryLabel(label, code, language)))].join(' · ');
