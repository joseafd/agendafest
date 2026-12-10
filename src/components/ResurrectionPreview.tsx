import { resurrection2027 } from '../data/resurrection2027';
import lineup from '../data/resurrection2027Lineup.json';
import type { Language } from '../utils/translations';
import { FestivalPreviewLayout } from './FestivalPreviewLayout';
import { AnnouncedBandList } from './AnnouncedBandDetail';
import type { AnnouncedBand } from './AnnouncedBandDetail';
import { getResurrectionArtists } from '../services/resurrectionLineup';
import type { ResurrectionLineupWatch } from '../services/resurrectionLineup';

const copy = {
  es: ['Artistas anunciados', 'Primer anuncio del cartel', 'Ver el anuncio oficial', 'Novedades del cartel', 'Incorporación', 'Baja'],
  en: ['Announced artists', 'First line-up announcement', 'Read the official announcement', 'Lineup updates', 'Addition', 'Cancellation'],
  fr: ['Artistes annoncés', 'Première annonce de la programmation', 'Voir l’annonce officielle', 'Nouveautés de la programmation', 'Ajout', 'Annulation'],
};

export function ResurrectionPreview({ language, onBack, watch }: { language: Language; onBack: () => void; watch?: ResurrectionLineupWatch }) {
  const [artists, announcement, official, updates, addition, cancellation] = copy[language];
  const announcedBands: AnnouncedBand[] = getResurrectionArtists(watch).map(({ name, source }) => ({
    name, source: { type: 'announcement', url: source },
  }));
  const latest = (watch?.changes ?? []).slice(-12).reverse();
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' });
  return (
    <FestivalPreviewLayout
      config={resurrection2027.config}
      language={language}
      onBack={onBack}
      website="https://www.resurrectionfest.es/artistas/"
    >
      {latest.length > 0 && <section aria-labelledby="resurrection-updates">
        <h2 id="resurrection-updates">{updates}</h2>
        <ul>{latest.map(({ artist, kind, source, publishedOn }) => (
          <li key={`${source}:${kind}:${artist}`}>
            <a href={source} target="_blank" rel="noopener noreferrer">{kind === 'addition' ? addition : cancellation}: {artist}</a>
            {' · '}<time dateTime={publishedOn}>{date.format(new Date(publishedOn))}</time>
          </li>
        ))}</ul>
      </section>}
      <section aria-labelledby="resurrection-announced-artists">
        <h2 id="resurrection-announced-artists">{announcedBands.length} {artists.toLowerCase()}</h2>
        <p>{announcement} · <a href={lineup.source} target="_blank" rel="noopener noreferrer">{official}</a></p>
        <AnnouncedBandList artists={announcedBands} festival={`${resurrection2027.config.visibleName} · ${resurrection2027.config.year}`} language={language} />
      </section>
    </FestivalPreviewLayout>
  );
}
