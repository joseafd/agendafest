import { useState } from 'react';
import type { ArtistSocialLinks } from '../data/artistSocialLinks';
import type { BandBio } from '../data/festivalData';
import type { Language } from '../utils/translations';
import { BandDetailExternalLink, BandDetailSpotifyLink } from './BandDetailFrame';

export type BandProfileData = Partial<Omit<BandBio, 'name' | 'signingSession'>> & ArtistSocialLinks & {
  bandcampUrl?: string;
};

const copy = {
  es: { info: 'Información de la banda', country: 'Origen', genre: 'Género', website: 'Web oficial', video: 'Ver vídeo', film: 'Vídeo de la banda', pending: 'Ficha de la banda pendiente de completar.' },
  en: { info: 'About the band', country: 'Origin', genre: 'Genre', website: 'Official website', video: 'Play video', film: 'Band video', pending: 'More band information is not yet available.' },
  fr: { info: 'À propos du groupe', country: 'Origine', genre: 'Genre', website: 'Site officiel', video: 'Voir la vidéo', film: 'Vidéo du groupe', pending: 'La fiche du groupe reste à compléter.' },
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

export function ArtistProfileImage({ src }: { src: string }) {
  const [unavailable, setUnavailable] = useState(false);
  return unavailable ? null : <img alt="" src={src} decoding="async" onError={() => setUnavailable(true)} />;
}

export function BandProfile({ profile, language }: { profile?: BandProfileData; language: Language }) {
  const labels = copy[language];
  const [playingVideo, setPlayingVideo] = useState<string | null>(null);
  const videoId = getYouTubeVideo(profile?.youtubeUrl);
  const links = [
    [labels.website, profile?.officialWebsite],
    ['Bandcamp', profile?.bandcampUrl],
    ['Instagram', profile?.instagramUrl],
    ['Facebook', profile?.facebookUrl],
    ['TikTok', profile?.tiktokUrl],
    ['X', profile?.xUrl],
    ...(!videoId ? [['YouTube', profile?.youtubeUrl]] : []),
  ];
  return (
    <div className="af-band-profile">
      {external(profile?.spotifyUrl) && <BandDetailSpotifyLink href={profile.spotifyUrl} language={language} />}
      <section>
        <h3>{labels.info}</h3>
        {(profile?.country || profile?.genre) && <dl className="af-band-profile-facts">
          {profile.country && <div><dt>{labels.country}</dt><dd>{profile.country}</dd></div>}
          {profile.genre && <div><dt>{labels.genre}</dt><dd>{profile.genre}</dd></div>}
        </dl>}
        {profile?.title && <h4>{profile.title}</h4>}
        {profile?.description && <p className="af-band-detail-note af-band-profile-bio">{profile.description}</p>}
        {!profile?.description && <p className="af-band-detail-note">{labels.pending}</p>}
      </section>
      {links.some(([, href]) => external(href)) && <div className="af-band-profile-links">
        {links.map(([label, href]) => external(href) && <BandDetailExternalLink href={href} key={label!}>{label}</BandDetailExternalLink>)}
      </div>}
      {videoId && (playingVideo === videoId ? <iframe className="af-band-profile-video" title={labels.film}
        src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
        : <button type="button" className="af-band-detail-link" onClick={() => setPlayingVideo(videoId)}>{labels.video}</button>)}
    </div>
  );
}
