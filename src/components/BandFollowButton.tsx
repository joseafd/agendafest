import { Heart } from 'lucide-react';
import type { ArtistDirectory } from '../services/artistDirectory';
import { matchesFollowedBand, toggleFollowedBand, useFollowedBands } from '../services/bandFollowing';
import type { BandReference, FollowedBand } from '../services/bandFollowing';
import type { Language } from '../utils/translations';

const copy = {
  es: ['Seguir banda', 'Banda seguida'],
  en: ['Follow artist', 'Following artist'],
  fr: ['Suivre le groupe', 'Groupe suivi'],
};

interface FollowProps {
  reference: BandReference; directory: ArtistDirectory; artistId?: string; language: Language; name?: string; compact?: boolean;
}

export function BandFollowButton(props: FollowProps) {
  const saved = useFollowedBands();
  return <BandFollowToggle {...props} saved={saved} />;
}

export function BandFollowToggle({ reference, directory, artistId, language, name, compact, saved }: FollowProps & { saved: readonly FollowedBand[] }) {
  const following = saved.some(entry => matchesFollowedBand(entry, reference, directory, artistId));
  const label = name ? `${copy[language][0]}: ${name}` : copy[language][0];
  return <button type="button" className={compact ? 'af-band-quick-follow' : 'af-band-follow-button'}
    aria-label={label} title={compact ? copy[language][following ? 1 : 0] : undefined} aria-pressed={following}
    onClick={() => toggleFollowedBand(reference, directory, artistId)}>
    <Heart size={20} fill={following ? 'currentColor' : 'none'} aria-hidden="true" />
    {!compact && copy[language][following ? 1 : 0]}
  </button>;
}
