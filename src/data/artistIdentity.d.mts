export function normalizeArtistName(name: unknown): string;
export function isArtistPlaceholder(name: unknown): boolean;
export function canonicalArtistSource(value: unknown): string;
export function announcedArtistKey(name: unknown, source: unknown): string;
export function spotifyArtistId(value: unknown): string;
export function scheduledArtistKey(name: unknown, spotifyUrl?: unknown, editionId?: string, actId?: string): string;
export const artistFields: Record<string, [string, number]>;
export function artistSearchKey(name: unknown): string;
