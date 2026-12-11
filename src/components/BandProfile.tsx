import { useState } from 'react';
import { Play } from 'lucide-react';
import type { ArtistSocialLinks } from '../data/artistSocialLinks';
import type { BandBio } from '../data/festivalData';
import type { Language } from '../utils/translations';
import { BandDetailExternalLink } from './BandDetailFrame';
import { BandProfileIcon } from './BandProfileIcon';
import type { BandProfileIconName } from './BandProfileIcon';
import { artistOriginLabel, genreLabels } from '../utils/artistLabels';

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
const youtubeCopy = { es: ['Reproducir vídeo', 'Abrir en YouTube'], en: ['Play video', 'Open on YouTube'], fr: ['Lire la vidéo', 'Ouvrir sur YouTube'] };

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
  const videoId = getYouTubeVideo(profile?.youtubeUrl);
  const country = artistOriginLabel(profile?.country, language);
  const genre = genreLabels(profile?.genre).join(' · ');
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
  const hasDetails = country || genre || profile?.title || profile?.imageUrl || profile?.logoUrl || videoId || hasLinks;
  return (
    <div className="af-band-profile">
      <section>
        <h3>{labels.info}</h3>
        {(country || genre) && <dl className="af-band-profile-facts">
          {country && <div><dt>{labels.country}</dt><dd>{country}</dd></div>}
          {genre && <div><dt>{labels.genre}</dt><dd>{genre}</dd></div>}
        </dl>}
        {profile?.title && <h4>{profile.title}</h4>}
        {profile?.description && <p className="af-band-detail-note af-band-profile-bio">{profile.description}</p>}
        {!profile?.description && <p className="af-band-detail-note">{hasDetails ? biographyPending[language] : labels.pending}</p>}
      </section>
      {hasLinks && <div className="af-band-profile-links" role="group" aria-label={labels.links}>
        {links.map(([icon, label, href]) => external(href) &&
          <BandDetailExternalLink href={href} iconLabel={label} key={icon}><BandProfileIcon name={icon} /></BandDetailExternalLink>)}
      </div>}
      {videoId && <BandVideo key={videoId} videoId={videoId} title={labels.film} language={language} />}
    </div>
  );
}

function BandVideo({ videoId, title, language }: { videoId: string; title: string; language: Language }) {
  const [playing, setPlaying] = useState(false);
  const [missingImage, setMissingImage] = useState(false);
  const [play, externalLabel] = youtubeCopy[language];
  if (playing) return <>
    <iframe className="af-band-profile-video" title={title}
      src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
    <BandDetailExternalLink href={`https://www.youtube.com/watch?v=${videoId}`}>{externalLabel}</BandDetailExternalLink>
  </>;
  return <button type="button" className="af-band-video-preview" aria-label={play} onClick={() => setPlaying(true)}>
    {!missingImage && <img src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`} alt="" loading="lazy"
      decoding="async" referrerPolicy="no-referrer" onError={() => setMissingImage(true)} />}
    <span><Play size={23} fill="currentColor" aria-hidden="true" /></span>
  </button>;
}
