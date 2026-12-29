import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Play } from 'lucide-react';
import type { ArtistSocialLinks } from '../data/artistSocialLinks';
import type { BandBio } from '../data/festivalData';
import type { Language } from '../utils/translations';
import { BandDetailExternalLink } from './BandDetailFrame';
import { BandProfileIcon } from './BandProfileIcon';
import type { BandProfileIconName } from './BandProfileIcon';
import { artistOriginLabel, displayArtistLabel, profileGenreLabels } from '../utils/artistLabels';

export type BandProfileData = Partial<Omit<BandBio, 'name' | 'signingSession'>> & ArtistSocialLinks & {
  displayName?: string;
  biographyId?: string;
  bandcampUrl?: string;
  logoUrl?: string;
};

const copy = {
  es: { country: 'Origen', genre: 'Género', links: 'Enlaces de la banda', website: 'Web oficial', spotify: 'Escuchar en Spotify', play: 'Reproducir vídeo', film: 'Vídeo de la banda', pending: 'Ficha de la banda pendiente de completar.' },
  en: { country: 'Origin', genre: 'Genre', links: 'Band links', website: 'Official website', spotify: 'Listen on Spotify', play: 'Play video', film: 'Band video', pending: 'More band information is not yet available.' },
  fr: { country: 'Origine', genre: 'Genre', links: 'Liens du groupe', website: 'Site officiel', spotify: 'Écouter sur Spotify', play: 'Lire la vidéo', film: 'Vidéo du groupe', pending: 'La fiche du groupe reste à compléter.' },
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

export function BandProfile({ profile, language, beforeBiography }: { profile?: BandProfileData; language: Language; beforeBiography?: ReactNode }) {
  const labels = copy[language];
  const id = profile?.biographyId;
  const [bios, setBios] = useState<Record<string, string>>();
  useEffect(() => {
    if (!id || bios) return;
    let active = true;
    void import('../data/artistProfiles.json?biographies')
      .then(module => { if (active) setBios(module.default); })
      .catch(() => { /* Keep the fallback if the detail file is unavailable offline. */ });
    return () => { active = false; };
  }, [id, bios]);
  const description = (id && bios?.[id]) || profile?.description;
  const videoId = getYouTubeVideo(profile?.youtubeUrl);
  const country = artistOriginLabel(profile?.country, language);
  const genre = profileGenreLabels(profile?.genre).map(label => displayArtistLabel(label, language)).join(' · ');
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
        {(country || genre) && <dl className="af-band-profile-facts">
          {country && <div><dt>{labels.country}</dt><dd>{country}</dd></div>}
          {genre && <div><dt>{labels.genre}</dt><dd>{genre}</dd></div>}
        </dl>}
        {beforeBiography}
        {profile?.title && <h4>{profile.title}</h4>}
        {description && <p className="af-band-detail-note af-band-profile-bio">{description}</p>}
        {!description && <p className="af-band-detail-note">{hasDetails ? biographyPending[language] : labels.pending}</p>}
      </section>
      {hasLinks && <div className="af-band-profile-links" role="group" aria-label={labels.links}>
        {links.map(([icon, label, href]) => external(href) &&
          <BandDetailExternalLink href={href} iconLabel={label} key={icon}><BandProfileIcon name={icon} /></BandDetailExternalLink>)}
      </div>}
      {videoId && <BandVideo key={videoId} videoId={videoId} title={labels.film} play={labels.play} />}
    </div>
  );
}

function BandVideo({ videoId, title, play }: { videoId: string; title: string; play: string }) {
  const [playing, setPlaying] = useState(false);
  const [missingImage, setMissingImage] = useState(false);
  if (playing) return <iframe className="af-band-profile-video" title={title}
    src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />;
  return <button type="button" className="af-band-video-preview" aria-label={play} onClick={() => setPlaying(true)}>
    {!missingImage && <img src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`} alt="" loading="lazy"
      decoding="async" referrerPolicy="no-referrer" onError={() => setMissingImage(true)} />}
    <span><Play size={23} fill="currentColor" aria-hidden="true" /></span>
  </button>;
}
