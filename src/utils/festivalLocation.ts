import type { Language } from './translations';

const localNames: Record<string, Partial<Record<Language, string>>> = {
  Copenhagen: { es: 'Copenhague', fr: 'Copenhague' },
  Netherlands: { es: 'Países Bajos', en: 'Netherlands', fr: 'Pays-Bas' },
};

export function formatPlaceParts(parts: readonly (string | undefined)[], language?: Language, separator = ', '): string {
  const seen = new Set<string>();
  return parts.flatMap(part => {
    const value = part?.trim();
    if (!value) return [];
    const localized = language && Object.hasOwn(localNames, value) ? localNames[value][language] ?? value : value;
    const key = localized.normalize('NFKC').toLowerCase();
    if (seen.has(key)) return [];
    seen.add(key);
    return [localized];
  }).join(separator);
}

export const formatFestivalLocation = (location: string, language: Language) =>
  formatPlaceParts(location.split(','), language);
