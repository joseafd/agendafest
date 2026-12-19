import { resurrection2027 } from '../data/resurrection2027';
import lineup from '../data/resurrection2027Lineup.json';
import wordmark from '../assets/resu-wordmark.png';
import poster from '../assets/resu-2027-hero-poster.jpg';
import video from '../assets/resu-2027-hero.mp4';
import type { FestivalEdition } from '../data/festivalData';
import type { Language } from '../utils/translations';
import { FestivalPreviewLayout } from './FestivalPreviewLayout';
import type { AnnouncedBand } from './AnnouncedBandDetail';
import { getResurrectionArtists } from '../services/resurrectionLineup';
import type { ResurrectionLineupWatch } from '../services/resurrectionLineup';

const copy = {
  es: ['Primer anuncio del cartel', 'Incorporación', 'Baja'],
  en: ['First line-up announcement', 'Addition', 'Cancellation'],
  fr: ['Première annonce de la programmation', 'Ajout', 'Annulation'],
};
const labels = {
  es: { organizer: 'Archivo oficial de noticias', guide: 'Guía de abonos 2027' },
  en: { organizer: 'Official news archive', guide: '2027 pass guide' },
  fr: { organizer: 'Archives des actualités officielles', guide: 'Guide des pass 2027' },
};
const config = resurrection2027.config;
const festivalWebsite = 'https://www.resurrectionfest.es/';
const defaultEditions = [resurrection2027];

interface ResurrectionPreviewProps {
  language: Language;
  onBack: () => void;
  watch?: ResurrectionLineupWatch;
  editions?: readonly FestivalEdition[];
  onOpenEdition?: (id: string) => void;
}

export function ResurrectionPreview({ language, onBack, watch, editions = defaultEditions, onOpenEdition }: ResurrectionPreviewProps) {
  const [announcement, addition, cancellation] = copy[language];
  const text = labels[language];
  const country = new Intl.DisplayNames(language, { type: 'region' }).of('ES') ?? 'ES';
  const announcedBands: AnnouncedBand[] = getResurrectionArtists(watch).map(({ name, source }) => ({
    name, source: { type: 'announcement', url: source },
  }));
  const latest = (watch?.changes ?? []).slice(-12).reverse();
  const lineupItems = latest.map(({ artist, kind, source, publishedOn }) => ({ title: `${kind === 'addition' ? addition : cancellation}: ${artist}`, url: source, date: publishedOn }));
  return (
    <FestivalPreviewLayout
      config={config}
      language={language}
      onBack={onBack}
      editions={editions}
      onOpenEdition={onOpenEdition}
      website={festivalWebsite}
      country={country}
      venueInfo={festivalWebsite + 'info/'}
      logo={wordmark}
      heroImage={poster}
      video={video}
      tickets="https://tickets.resurrectionfest.es/es/resurrection-fest-2027"
      announcedLineup={{ artists: announcedBands }}
      news={{
        items: [...lineupItems,
          { title: text.guide, url: festivalWebsite + 'guia-de-compra-abonos-resurrection-fest-eg-2027/' },
          { title: announcement, url: lineup.source }],
        lineupItems,
        archive: { title: text.organizer, url: festivalWebsite + 'category/resurrection-fest/' },
      }}
    />
  );
}
