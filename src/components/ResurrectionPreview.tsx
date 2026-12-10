import { useEffect, useState } from 'react';
import { resurrection2027 } from '../data/resurrection2027';
import lineup from '../data/resurrection2027Lineup.json';
import wordmark from '../assets/resu-wordmark.png';
import poster from '../assets/resu-2027-hero-poster.jpg';
import video from '../assets/resu-2027-hero.mp4';
import type { FestivalEdition } from '../data/festivalData';
import type { Language } from '../utils/translations';
import { FestivalPreviewLayout } from './FestivalPreviewLayout';
import { FestivalEditionHero } from './FestivalEditionHero';
import { FestivalArtwork } from './FestivalArtwork';
import { AnnouncedBandList } from './AnnouncedBandDetail';
import type { AnnouncedBand } from './AnnouncedBandDetail';
import { getResurrectionArtists } from '../services/resurrectionLineup';
import type { ResurrectionLineupWatch } from '../services/resurrectionLineup';
import { readFollowedFestivals, toggleFollowedFestival } from '../services/festivalFollowing';
import { storage } from '../services/storage';
import { formatDatesByLang } from '../utils/translations';

const copy = {
  es: ['Artistas anunciados', 'Primer anuncio del cartel', 'Ver el anuncio oficial', 'Novedades del cartel', 'Incorporación', 'Baja'],
  en: ['Announced artists', 'First line-up announcement', 'Read the official announcement', 'Lineup updates', 'Addition', 'Cancellation'],
  fr: ['Artistes annoncés', 'Première annonce de la programmation', 'Voir l’annonce officielle', 'Nouveautés de la programmation', 'Ajout', 'Annulation'],
};
const sections = ['cartel', 'bandas', 'agenda', 'novedades', 'recinto', 'historico'] as const;
type Section = typeof sections[number];
const labels = {
  es: { sections: ['Cartel', 'Bandas', 'Agenda', 'Novedades', 'Recinto', 'Histórico'], nav: 'Apartados del festival', pending: 'Horarios pendientes de publicación', pendingMap: 'Plano de 2027 no disponible en AgendaFest', info: 'Información oficial del recinto', organizer: 'Archivo oficial de noticias', search: 'Buscar banda', noMatch: 'No hay bandas con ese nombre.', noArchive: 'No hay ediciones anteriores guardadas.', guide: 'Guía de abonos 2027' },
  en: { sections: ['Poster', 'Artists', 'Schedule', 'Updates', 'Venue', 'Archive'], nav: 'Festival sections', pending: 'Set times are pending', pendingMap: 'The 2027 map is not available in AgendaFest', info: 'Official venue information', organizer: 'Official news archive', search: 'Find an artist', noMatch: 'No artists match your search.', noArchive: 'No previous editions have been saved.', guide: '2027 pass guide' },
  fr: { sections: ['Affiche', 'Artistes', 'Horaires', 'Actualités', 'Site', 'Historique'], nav: 'Rubriques du festival', pending: 'Horaires en attente de publication', pendingMap: 'Le plan 2027 n’est pas disponible dans AgendaFest', info: 'Informations officielles sur le site', organizer: 'Archives des actualités officielles', search: 'Rechercher un groupe', noMatch: 'Aucun groupe ne correspond à la recherche.', noArchive: 'Aucune édition précédente enregistrée.', guide: 'Guide des pass 2027' },
};
const config = resurrection2027.config;
const festivalWebsite = 'https://www.resurrectionfest.es/';
const defaultEditions = [resurrection2027];
const bandSearchKey = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();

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
  const [section, setSection] = useState<Section>('cartel');
  const [query, setQuery] = useState('');
  const [followed, setFollowed] = useState(() => readFollowedFestivals(editions).includes(config.festivalId));
  const country = new Intl.DisplayNames(language, { type: 'region' }).of('ES') ?? 'ES';
  useEffect(() => {
    const destinations = { lineup: 'bandas', agenda_favs: 'agenda', news: 'novedades', map: 'recinto' } as const;
    for (const [destination, next] of Object.entries(destinations)) {
      const key = `af_${config.edicionId}_open_${destination}`;
      if (storage.getString(key) !== 'true') continue;
      storage.remove(key);
      setSection(next);
      break;
    }
  }, []);
  const announcedBands: AnnouncedBand[] = getResurrectionArtists(watch).map(({ name, source }) => ({
    name, source: { type: 'announcement', url: source },
  }));
  const search = bandSearchKey(query);
  const filteredBands = search ? announcedBands.filter(({ name }) => bandSearchKey(name).includes(search)) : announcedBands;
  const latest = (watch?.changes ?? []).slice(-12).reverse();
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' });
  const archive = editions.filter(edition => edition.config.festivalId === config.festivalId && edition.config.year < config.year)
    .sort((a, b) => b.config.year - a.config.year);
  return (
    <FestivalPreviewLayout
      config={config}
      language={language}
      onBack={onBack}
      website={festivalWebsite}
      editionHeader={<FestivalEditionHero config={config} country={country} language={language} logo={wordmark} poster={poster} video={video}
        startsAt="2027-06-30T00:00:00+02:00" tickets="https://tickets.resurrectionfest.es/es/resurrection-fest-2027" followed={followed}
        onFollow={() => setFollowed(toggleFollowedFestival(config.festivalId, editions).includes(config.festivalId))} />}
    >
      <nav className="af-edition-tabs" aria-label={text.nav}>
        {sections.map((key, index) => <button key={key} type="button" aria-pressed={section === key}
          aria-controls="resurrection-section" onClick={() => setSection(key)}>{text.sections[index]}</button>)}
      </nav>
      <div id="resurrection-section" className="af-edition-panel">
        {section === 'cartel' && <>
          <FestivalArtwork editionId={config.edicionId} name={config.visibleName} year={config.year} language={language} viewer />
          <p className="af-edition-subtitle">{text.pending}</p>
        </>}
        {section === 'bandas' && <section aria-labelledby="resurrection-announced-artists">
          <h2 id="resurrection-announced-artists">{announcedBands.length} {artists.toLowerCase()}</h2>
          <p>{announcement} · <a href={lineup.source} target="_blank" rel="noopener noreferrer">{official}</a></p>
          <p className="af-catalog-search"><input type="search" aria-label={text.search}
            placeholder={text.search} value={query} onChange={event => setQuery(event.target.value)} /></p>
          {filteredBands.length === 0 ? <p>{text.noMatch}</p> : <AnnouncedBandList artists={filteredBands}
            festival={`${config.visibleName} · ${config.year}`} editionId={config.edicionId} language={language} />}
        </section>}
        {section === 'agenda' && <section aria-labelledby="resurrection-agenda">
          <h2 id="resurrection-agenda">{text.pending}</h2>
          <button type="button" className="af-text-button" onClick={() => setSection('bandas')}>{artists}</button>
        </section>}
        {section === 'novedades' && <section aria-labelledby="resurrection-updates">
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
        </section>}
        {section === 'recinto' && <section aria-labelledby="resurrection-venue">
          <h2 id="resurrection-venue">{text.sections[4]}</h2>
          <p>{config.location} · {country}</p>
          <p>{text.pendingMap}</p>
          <a href={festivalWebsite + 'info/'} target="_blank" rel="noopener noreferrer">{text.info}</a>
        </section>}
        {section === 'historico' && <section aria-labelledby="resurrection-archive">
          <h2 id="resurrection-archive">{text.sections[5]}</h2>
          {onOpenEdition && archive.length ? <ul>
            {archive.map(({ config: past }) => <li key={past.edicionId}><button className="af-text-button" type="button"
              onClick={() => onOpenEdition(past.edicionId)}>{past.visibleName} · {formatDatesByLang(language, past.startDate, past.endDate)}</button></li>)}
          </ul> : <p>{text.noArchive}</p>}
        </section>}
      </div>
    </FestivalPreviewLayout>
  );
}
