import { hasEnded } from '../utils/editionDates';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Heart } from 'lucide-react';
import type { EdicionConfig } from '../data/festivalData';
import { formatDatesByLang, type Language } from '../utils/translations';
import './FestivalEditionHero.css';
import { festivalToday } from '../services/festivalFollowing';

const copy = {
  es: { edition: 'Edición', tickets: 'Entradas', follow: 'Seguir festival', timer: 'Cuenta atrás hasta el primer día del festival', units: ['Días', 'Horas', 'Minutos', 'Segundos'] },
  en: { edition: 'Edition', tickets: 'Tickets', follow: 'Follow festival', timer: 'Countdown to the first day of the festival', units: ['Days', 'Hours', 'Minutes', 'Seconds'] },
  fr: { edition: 'Édition', tickets: 'Billets', follow: 'Suivre le festival', timer: 'Compte à rebours avant le premier jour du festival', units: ['Jours', 'Heures', 'Minutes', 'Secondes'] },
};

interface HeroProps {
  config: EdicionConfig;
  country?: string;
  place?: string;
  language: Language;
  startsAt?: string;
  logo?: string;
  video?: string;
  tickets?: string;
  followed: boolean;
  onFollow: () => void;
}

type DataConnection = EventTarget & { saveData?: boolean; effectiveType?: string };

function HeroVideo({ src }: { src: string }) {
  const [allowed, setAllowed] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [playing, setPlaying] = useState(false);
  const surface = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (stopped || typeof window.matchMedia !== 'function') return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & { connection?: DataConnection }).connection;
    let visible = typeof IntersectionObserver === 'undefined';
    const update = () => {
      const active = visible && !document.hidden && !motion.matches && navigator.onLine !== false &&
        !connection?.saveData && !['2g', 'slow-2g'].includes(connection?.effectiveType ?? '');
      if (!active) setPlaying(false);
      setAllowed(active);
    };
    const observer = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      update();
    }, { threshold: 0.1 }) : undefined;
    if (surface.current) observer?.observe(surface.current);
    motion.addEventListener?.('change', update);
    connection?.addEventListener?.('change', update);
    document.addEventListener('visibilitychange', update);
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('[aria-modal="true"]')) setStopped(true);
    };
    document.addEventListener('keydown', escape);
    window.addEventListener('offline', update);
    window.addEventListener('online', update);
    update();
    return () => {
      observer?.disconnect();
      motion.removeEventListener?.('change', update);
      connection?.removeEventListener?.('change', update);
      document.removeEventListener('visibilitychange', update);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('offline', update);
      window.removeEventListener('online', update);
    };
  }, [stopped]);

  return <div ref={surface} className="af-edition-video" aria-hidden="true">
    {allowed && !stopped && <video src={src} muted autoPlay loop playsInline preload="none" disablePictureInPicture
      data-playing={playing} onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onError={() => setStopped(true)} />}
  </div>;
}

function EditionCountdown({ startsAt, language }: { startsAt: string; language: Language }) {
  const start = Date.parse(startsAt);
  const [now, setNow] = useState(Date.now);
  const remaining = Math.ceil((start - now) / 1000);
  const running = Number.isFinite(remaining) && remaining > 0;
  useEffect(() => {
    if (!running) return;
    const ticker = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(ticker);
  }, [running]);
  if (!running) return null;
  const values = [Math.floor(remaining / 86400), Math.floor(remaining / 3600) % 24, Math.floor(remaining / 60) % 60, remaining % 60];
  return <div className="af-edition-countdown" role="timer" aria-label={copy[language].timer}>
    {values.map((value, index) => <span key={index}><b>{String(value).padStart(2, '0')}</b><small>{copy[language].units[index]}</small></span>)}
  </div>;
}

export function FestivalEditionHero({ config, country, place, language, startsAt, logo, video, tickets, followed, onFollow }: HeroProps) {
  const labels = copy[language];
  const archived = hasEnded(config, festivalToday());
  const archiveLabel = { es: 'Guardar edición histórica', en: 'Save past edition', fr: 'Enregistrer l’édition passée' }[language];
  const [failedLogo, setFailedLogo] = useState<string>();
  const date = !config.startDate ? formatDatesByLang(language, '', '') : new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', timeZone: 'UTC' }).formatRange(
    new Date(config.startDate + 'T00:00:00Z'), new Date(config.endDate + 'T00:00:00Z'));
  return <header className="af-edition-hero">
    {video && <HeroVideo key={video} src={video} />}
    <div className="af-edition-hero-heading">
      <p className="af-edition-hero-year">{labels.edition} {config.year}</p>
      <h1>{logo && failedLogo !== logo ? <img src={logo} alt={config.festivalName} width={392} height={115}
        onError={() => setFailedLogo(logo)} /> : config.visibleName}</h1>
      <p className="af-edition-hero-dates">{date}</p>
      <p className="af-edition-hero-place">{[place ?? config.location, country].filter(Boolean).join(' · ')}</p>
    </div>
    {startsAt && <EditionCountdown startsAt={startsAt} language={language} />}
    <div className="af-edition-hero-actions">
      <button type="button" className="af-edition-follow" aria-label={archived ? archiveLabel : labels.follow} aria-pressed={followed} onClick={onFollow}>
        <Heart size={22} fill={followed ? 'currentColor' : 'none'} aria-hidden="true" />
      </button>
      {tickets && !archived && <a className="af-edition-tickets" href={tickets} target="_blank" rel="noopener noreferrer">
        {labels.tickets}<ArrowUpRight size={15} aria-hidden="true" />
      </a>}
    </div>
  </header>;
}
