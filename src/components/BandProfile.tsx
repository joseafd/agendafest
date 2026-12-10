import { useState } from 'react';
import type { ArtistSocialLinks } from '../data/artistSocialLinks';
import type { BandBio } from '../data/festivalData';
import type { Language } from '../utils/translations';
import { BandDetailExternalLink } from './BandDetailFrame';
import { BandProfileIcon } from './BandProfileIcon';
import type { BandProfileIconName } from './BandProfileIcon';

export type BandProfileData = Partial<Omit<BandBio, 'name' | 'signingSession'>> & ArtistSocialLinks & {
  displayName?: string;
  bandcampUrl?: string;
  logoUrl?: string;
};

const copy = {
  es: { info: 'Información de la banda', country: 'Origen', genre: 'Género', links: 'Enlaces de la banda', website: 'Web oficial', spotify: 'Escuchar en Spotify', video: 'Ver vídeo', film: 'Vídeo de la banda', pending: 'Ficha de la banda pendiente de completar.' },
  en: { info: 'About the band', country: 'Origin', genre: 'Genre', links: 'Band links', website: 'Official website', spotify: 'Listen on Spotify', video: 'Play video', film: 'Band video', pending: 'More band information is not yet available.' },
  fr: { info: 'À propos du groupe', country: 'Origine', genre: 'Genre', links: 'Liens du groupe', website: 'Site officiel', spotify: 'Écouter sur Spotify', video: 'Voir la vidéo', film: 'Vidéo du groupe', pending: 'La fiche du groupe reste à compléter.' },
};
const biographyPending = {
  es: 'Biografía aún no disponible en AgendaFest.',
  en: 'Biography not yet available in AgendaFest.',
  fr: 'Biographie pas encore disponible dans AgendaFest.',
};

function external(value?: string): value is string {
  if (!value || !/^https?:\/\//i.test(value.trim())) return false;
  try {
    const url = new URL(value);
    return Boolean(url.hostname && !url.username && !url.password);
  } catch {
    return false;
  }
}

function getYouTubeVideo(url?: string) {
  if (!external(url)) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    const id = host === 'youtu.be' ? parsed.pathname.slice(1) :
      ['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host) ?
        parsed.searchParams.get('v') ?? /^\/embed\/([^/]+)$/.exec(parsed.pathname)?.[1] : null;
    return typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function BandProfile({ profile, language }: { profile?: BandProfileData; language: Language }) {
  const labels = copy[language];
  const [playingVideo, setPlayingVideo] = useState<string | null>(null);
  const videoId = getYouTubeVideo(profile?.youtubeUrl);
  const links: [BandProfileIconName, string, string | undefined][] = [
    ['website', labels.website, profile?.officialWebsite],
    ['instagram', 'Instagram', profile?.instagramUrl],
    ['facebook', 'Facebook', profile?.facebookUrl],
    ['tiktok', 'TikTok', profile?.tiktokUrl],
    ['x', 'X', profile?.xUrl],
    ['youtube', 'YouTube', videoId ? undefined : profile?.youtubeUrl],
    ['spotify', labels.spotify, profile?.spotifyUrl],
    ['bandcamp', 'Bandcamp', profile?.bandcampUrl],
  ];
  const hasLinks = links.some(([, , href]) => external(href));
  const hasDetails = profile?.country || profile?.genre || profile?.title || profile?.imageUrl || profile?.logoUrl || videoId || hasLinks;
  return (
    <div className="af-band-profile">
      <section>
        <h3>{labels.info}</h3>
        {(profile?.country || profile?.genre) && <dl className="af-band-profile-facts">
          {profile.country && <div><dt>{labels.country}</dt><dd>{profile.country}</dd></div>}
          {profile.genre && <div><dt>{labels.genre}</dt><dd>{profile.genre}</dd></div>}
        </dl>}
        {profile?.title && <h4>{profile.title}</h4>}
        {profile?.description && <p className="af-band-detail-note af-band-profile-bio">{profile.description}</p>}
        {!profile?.description && <p className="af-band-detail-note">{hasDetails ? biographyPending[language] : labels.pending}</p>}
      </section>
      {hasLinks && <div className="af-band-profile-links" role="group" aria-label={labels.links}>
        {links.map(([icon, label, href]) => external(href) &&
          <BandDetailExternalLink href={href} iconLabel={label} key={icon}><BandProfileIcon name={icon} /></BandDetailExternalLink>)}
      </div>}
      {videoId && (playingVideo === videoId ? <iframe className="af-band-profile-video" title={labels.film}
        src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
        : <button type="button" className="af-band-detail-link" onClick={() => setPlayingVideo(videoId)}>{labels.video}</button>)}
    </div>
  );
}
