import { Heart } from 'lucide-react';
import type { ArtistDirectory } from '../services/artistDirectory';
import { matchesFollowedBand, toggleFollowedBand, useFollowedBands } from '../services/bandFollowing';
import type { BandReference } from '../services/bandFollowing';
import type { Language } from '../utils/translations';

const copy = {
  es: ['Seguir banda', 'Banda seguida'],
  en: ['Follow artist', 'Following artist'],
  fr: ['Suivre le groupe', 'Groupe suivi'],
};

export function BandFollowButton({ reference, directory, artistId, language }: {
  reference: BandReference; directory: ArtistDirectory; artistId?: string; language: Language;
}) {
  const saved = useFollowedBands();
  const following = saved.some(entry => matchesFollowedBand(entry, reference, directory, artistId));
  return <button type="button" className="af-band-follow-button" aria-label={copy[language][0]} aria-pressed={following}
    onClick={() => toggleFollowedBand(reference, directory, artistId)}>
    <Heart size={20} fill={following ? 'currentColor' : 'none'} aria-hidden="true" />
    {copy[language][following ? 1 : 0]}
  </button>;
}
