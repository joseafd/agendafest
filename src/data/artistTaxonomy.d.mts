import type { Language } from '../utils/translations';
export function bandFilterKey(value: string): string;
export function displayArtistLabel(label: string, language: Language): string;
export function genreLabels(value?: string): string[];
export function profileGenreLabels(value?: string): string[];
export function artistCountries(value?: string): {label: string; code?: string; key: string}[];
export function artistCountryLabel(label: string, code: string | undefined, language: Language): string;
export function artistOriginLabel(value: string | undefined, language: Language): string;
