import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { resolveAnnouncedBandProfile } from '../services/announcedBandProfiles';
import type { Language } from '../utils/translations';
import { BandDetailExternalLink, BandDetailFrame } from './BandDetailFrame';
import { BandProfile } from './BandProfile';
import { ArtistArtwork } from './ArtistArtwork';
import type { BandProfileData } from './BandProfile';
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

export function AnnouncedBandDetail({ band, festival, language, onClose }: {
  band: AnnouncedBand; festival: string; language: Language; onClose: () => void;
}) {
  const labels = copy[language];
  const [profile, setProfile] = useState<BandProfileData & { fallbackImageUrl?: string }>();
  const { name, source: { url, type }, profile: officialProfile } = band;
  const photo = getOfficialFestivalPhoto(name, url)?.image;
  useEffect(() => {
    let active = true;
    void resolveAnnouncedBandProfile(name, url, officialProfile, photo).then(result => {
      if (active) setProfile(result ?? {});
    }).catch(() => { if (active) setProfile({}); });
    return () => { active = false; };
  }, [name, url, officialProfile, photo]);
  const artwork = profile && <ArtistArtwork mode="detail" photos={[profile.imageUrl, profile.fallbackImageUrl]} logo={profile.logoUrl} />;
  return (
    <BandDetailFrame name={profile?.displayName || name} festival={festival} language={language} onClose={onClose} artwork={artwork}>
      <BandProfile profile={profile} language={language} />
      <p className="af-band-detail-note">{labels.schedule}</p>
      <BandDetailExternalLink href={url}>
        {labels[type]} <ArrowUpRight size={16} aria-hidden="true" />
      </BandDetailExternalLink>
    </BandDetailFrame>
  );
}

export function AnnouncedBandList({ artists, festival, language }: {
  artists: readonly AnnouncedBand[]; festival: string; language: Language;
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
      {selected && <AnnouncedBandDetail band={selected} festival={festival} language={language} onClose={() => setSelected(null)} />}
    </>
  );
}
