// Development-only identity overlay. No generated directory or locked field is changed.
import type { ArtistRecord } from '../services/artistDirectory';
import { announcedArtistKey } from './artistIdentity.mjs';
import reviewedProfiles from './testPilots2027Profiles.json';

export function withReviewIdentityLinks(artists: ArtistRecord[]): ArtistRecord[] {
  const occupied = new Map<string, Set<string>>();
  const claims = new Map<string, Set<string>>();
  const remember = (map: Map<string, Set<string>>, key: string, id: string) => {
    if (!key) return;
    const ids = map.get(key) ?? new Set<string>();
    ids.add(id);
    map.set(key, ids);
  };
  for (const artist of artists) for (const source of artist.sources)
    remember(occupied, announcedArtistKey(source.name, source.url), artist.id);
  for (const link of reviewedProfiles.identityLinks)
    remember(claims, announcedArtistKey(link.name, link.url), link.artistId);
  return artists.map(artist => {
    const additions = reviewedProfiles.identityLinks.filter(link => {
      const key = announcedArtistKey(link.name, link.url);
      return artist.id === link.artistId && key && claims.get(key)?.size === 1 &&
        !occupied.has(key) && link.evidence.length >= 2 && link.reason.trim();
    }).map(({ name, url }) => ({ name, url }));
    return additions.length ? { ...artist, sources: [...artist.sources, ...additions] } : artist;
  });
}
