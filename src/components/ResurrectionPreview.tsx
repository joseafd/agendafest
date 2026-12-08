import { resurrection2027 } from '../data/resurrection2027';
import lineup from '../data/resurrection2027Lineup.json';
import type { Language } from '../utils/translations';
import { FestivalPreviewLayout } from './FestivalPreviewLayout';
import { AnnouncedBandList } from './AnnouncedBandDetail';
import type { AnnouncedBand } from './AnnouncedBandDetail';

const copy = {
  es: ['Artistas anunciados', 'Primer anuncio del cartel', 'Ver el anuncio oficial'],
  en: ['Announced artists', 'First line-up announcement', 'Read the official announcement'],
  fr: ['Artistes annoncés', 'Première annonce de la programmation', 'Voir l’annonce officielle'],
};

const announcedBands: AnnouncedBand[] = lineup.artists.map(name => ({
  name, source: { type: 'announcement', url: lineup.source },
}));

export function ResurrectionPreview({ language, onBack }: { language: Language; onBack: () => void }) {
  const [artists, announcement, official] = copy[language];
  return (
    <FestivalPreviewLayout
      config={resurrection2027.config}
      language={language}
      onBack={onBack}
      website="https://www.resurrectionfest.es/artistas/"
    >
      <section aria-labelledby="resurrection-announced-artists">
        <h2 id="resurrection-announced-artists">{lineup.artists.length} {artists.toLowerCase()}</h2>
        <p>{announcement} · <a href={lineup.source} target="_blank" rel="noopener noreferrer">{official}</a></p>
        <AnnouncedBandList artists={announcedBands} festival={`${resurrection2027.config.visibleName} · ${resurrection2027.config.year}`} language={language} />
      </section>
    </FestivalPreviewLayout>
  );
}
