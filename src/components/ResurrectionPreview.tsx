import { useState } from 'react';
import { resurrection2027 } from '../data/resurrection2027';
import lineup from '../data/resurrection2027Lineup.json';
import wordmark from '../assets/resu-wordmark.png';
import poster from '../assets/resu-2027-hero-poster.jpg';
import video from '../assets/resu-2027-hero.mp4';
import type { FestivalEdition } from '../data/festivalData';
import type { Language } from '../utils/translations';
import { FestivalPreviewLayout } from './FestivalPreviewLayout';
import { editionLabels } from './FestivalPreviewLayout';
import { AnnouncedBandList } from './AnnouncedBandDetail';
import type { AnnouncedBand } from './AnnouncedBandDetail';
import { getResurrectionArtists } from '../services/resurrectionLineup';
import type { ResurrectionLineupWatch } from '../services/resurrectionLineup';
import { artistSearchKey } from '../utils/artistLabels';

const copy = {
  es: ['Artistas anunciados', 'Primer anuncio del cartel', 'Ver el anuncio oficial', 'Novedades del cartel', 'Incorporación', 'Baja'],
  en: ['Announced artists', 'First line-up announcement', 'Read the official announcement', 'Lineup updates', 'Addition', 'Cancellation'],
  fr: ['Artistes annoncés', 'Première annonce de la programmation', 'Voir l’annonce officielle', 'Nouveautés de la programmation', 'Ajout', 'Annulation'],
};
const labels = {
  es: { organizer: 'Archivo oficial de noticias', search: 'Buscar banda', noMatch: 'No hay bandas con ese nombre.', guide: 'Guía de abonos 2027' },
  en: { organizer: 'Official news archive', search: 'Find an artist', noMatch: 'No artists match your search.', guide: '2027 pass guide' },
  fr: { organizer: 'Archives des actualités officielles', search: 'Rechercher un groupe', noMatch: 'Aucun groupe ne correspond à la recherche.', guide: 'Guide des pass 2027' },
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
  const [artists, announcement, official, updates, addition, cancellation] = copy[language];
  const text = labels[language];
  const [query, setQuery] = useState('');
  const country = new Intl.DisplayNames(language, { type: 'region' }).of('ES') ?? 'ES';
  const announcedBands: AnnouncedBand[] = getResurrectionArtists(watch).map(({ name, source }) => ({
    name, source: { type: 'announcement', url: source },
  }));
  const search = artistSearchKey(query);
  const filteredBands = search ? announcedBands.filter(({ name }) => artistSearchKey(name).includes(search)) : announcedBands;
  const latest = (watch?.changes ?? []).slice(-12).reverse();
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' });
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
      posterExtra={<p className="af-edition-subtitle">{editionLabels[language].pending}</p>}
      panels={{
        bandas: <section aria-labelledby="resurrection-announced-artists">
          <h2 id="resurrection-announced-artists">{announcedBands.length} {artists.toLowerCase()}</h2>
          <p>{announcement} · <a href={lineup.source} target="_blank" rel="noopener noreferrer">{official}</a></p>
          <p className="af-catalog-search"><input type="search" aria-label={text.search}
            placeholder={text.search} value={query} onChange={event => setQuery(event.target.value)} /></p>
          {filteredBands.length === 0 ? <p>{text.noMatch}</p> : <AnnouncedBandList artists={filteredBands}
            festival={`${config.visibleName} · ${config.year}`} editionId={config.edicionId} language={language} />}
        </section>,
        agenda: open => <section aria-labelledby="resurrection-agenda">
          <h2 id="resurrection-agenda">{editionLabels[language].pending}</h2>
          <button type="button" className="af-text-button" onClick={() => open('bandas')}>{artists}</button>
        </section>,
        novedades: <section aria-labelledby="resurrection-updates">
          <h2 id="resurrection-updates">{updates}</h2>
          <ul>{latest.map(({ artist, kind, source, publishedOn }) => (
            <li key={`${source}:${kind}:${artist}`}>
              <a href={source} target="_blank" rel="noopener noreferrer">{kind === 'addition' ? addition : cancellation}: {artist}</a>
              {' · '}<time dateTime={publishedOn}>{date.format(new Date(publishedOn))}</time>
            </li>
          ))}
            <li><a href={festivalWebsite + 'guia-de-compra-abonos-resurrection-fest-eg-2027/'} target="_blank" rel="noopener noreferrer">{text.guide}</a></li>
            <li><a href={lineup.source} target="_blank" rel="noopener noreferrer">{announcement}</a></li>
          </ul>
          <a href={festivalWebsite + 'category/resurrection-fest/'} target="_blank" rel="noopener noreferrer">{text.organizer}</a>
        </section>,
      }}
    />
  );
}
