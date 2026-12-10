import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { announcedProfile } from '../services/announcedBandProfiles';
import { loadArtistDirectory } from '../services/artistDirectory';
import type { ArtistDirectory } from '../services/artistDirectory';
import { readCatalogArtistProfile } from '../services/festivalCatalog';
import type { Language } from '../utils/translations';
import { BandDetailExternalLink, BandDetailFrame } from './BandDetailFrame';
import { BandProfile } from './BandProfile';
import { ArtistArtwork } from './ArtistArtwork';
import { BandFollowButton } from './BandFollowButton';
import type { CatalogArtistProfile } from '../services/festivalCatalog';
import { getOfficialFestivalPhoto } from '../data/officialFestivalPhotos';
import { LineupThumbnail } from './LineupThumbnail';
import './LineupThumbnail.css';

export interface AnnouncedBand {
  name: string;
  source: { type: 'artist' | 'announcement'; url: string };
  profile?: CatalogArtistProfile;
}

const copy = {
  es: { schedule: 'Horario y escenario aún no disponibles en AgendaFest.', artist: 'Perfil oficial en el festival', announcement: 'Anuncio oficial del cartel' },
  en: { schedule: 'Set time and stage are not yet available in AgendaFest.', artist: 'Official festival profile', announcement: 'Official lineup announcement' },
  fr: { schedule: 'Horaire et scène pas encore disponibles dans AgendaFest.', artist: 'Fiche officielle du festival', announcement: 'Annonce officielle de la programmation' },
};

export function AnnouncedBandDetail({ band, festival, editionId, language, onClose }: {
  band: AnnouncedBand; festival: string; editionId?: string; language: Language; onClose: () => void;
}) {
  const labels = copy[language];
  const [directory, setDirectory] = useState<ArtistDirectory>();
  const { name, source: { url, type }, profile: officialProfile } = band;
  const photo = getOfficialFestivalPhoto(name, url)?.image;
  useEffect(() => {
    let active = true;
    void loadArtistDirectory().then(result => { if (active) setDirectory(result); }).catch(() => {});
    return () => { active = false; };
  }, []);
  const official = readCatalogArtistProfile(officialProfile, url);
  const artist = directory?.findAnnounced(name, url, official.spotifyUrl);
  const profile = directory && announcedProfile(official, artist, photo);
  const artwork = directory && <ArtistArtwork mode="detail" photos={[profile?.imageUrl, profile?.fallbackImageUrl]} logo={profile?.logoUrl} />;
  return (
    <BandDetailFrame name={profile?.displayName || name} festival={festival} language={language} onClose={onClose} artwork={artwork}>
      {editionId && directory && <BandFollowButton reference={{ kind: 'announced', editionId, name, url }}
        directory={directory} artistId={artist?.id} language={language} />}
      <BandProfile profile={profile} language={language} />
      <p className="af-band-detail-note">{labels.schedule}</p>
      <BandDetailExternalLink href={url}>
        {labels[type]} <ArrowUpRight size={16} aria-hidden="true" />
      </BandDetailExternalLink>
    </BandDetailFrame>
  );
}

export function AnnouncedBandList({ artists, festival, editionId, language }: {
  artists: readonly AnnouncedBand[]; festival: string; editionId?: string; language: Language;
}) {
  const [selected, setSelected] = useState<AnnouncedBand | null>(null);
  return (
    <>
      <ul className="af-announced-artists af-artist-mosaic" role="list">
        {artists.map(artist => {
          const src = getOfficialFestivalPhoto(artist.name, artist.source.url)?.image;
          return <li key={JSON.stringify([artist.name, artist.source.url])} className="af-announced-card-with-photo">
            <button type="button" className="af-announced-band-button" aria-haspopup="dialog" onClick={() => setSelected(artist)}>
              <LineupThumbnail name={artist.name} officialUrl={artist.source.url} profile={artist.profile} src={src} />
              <span className="af-announced-card-name">{artist.name}<ArrowRight size={16} aria-hidden="true" /></span>
            </button>
          </li>;
        })}
      </ul>
      {selected && <AnnouncedBandDetail band={selected} festival={festival} editionId={editionId} language={language} onClose={() => setSelected(null)} />}
    </>
  );
}
