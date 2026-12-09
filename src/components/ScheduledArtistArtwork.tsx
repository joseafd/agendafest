import type { Act } from '../data/festivalData';
import { applyArtistProfile } from '../services/artistDirectory';
import type { ArtistRecord } from '../services/artistDirectory';
import { ArtistArtwork } from './ArtistArtwork';
import { useScheduledArtistDirectory } from '../hooks/useScheduledArtistDirectory';
import { scheduledPhotos } from '../utils/artistArtwork';

export function ScheduledArtistArtwork({ act, record, compact = false }: { act: Act; record: ArtistRecord | undefined; compact?: boolean }) {
  const profile = record ? applyArtistProfile(act.bio ?? {}, record) : act.bio;
  return <ArtistArtwork photos={scheduledPhotos(act, record, profile?.imageUrl)}
    logo={record?.fields.logoUrl ?? undefined} alt={compact ? '' : act.band}
    mode={compact ? 'compact' : 'tile'} />;
}

export function ScheduledArtworkForAct({ act, editionId }: { act: Act; editionId: string }) {
  const directory = useScheduledArtistDirectory();
  return <ScheduledArtistArtwork compact act={act} record={directory?.findScheduled(act.band, act.bio?.spotifyUrl, editionId, act.id)} />;
}
