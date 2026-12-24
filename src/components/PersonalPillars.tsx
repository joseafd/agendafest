import { CalendarDays, CalendarMinus, ChevronRight, Users } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import type { Language } from '../utils/translations';
import { formatDatesByLang } from '../utils/translations';
import { storage } from '../services/storage';
import { useEffect, useMemo, useState } from 'react';
import { useAnnouncedAgenda, subscribeAgenda, readScheduledAgenda, removeScheduledAgenda, resolveAgendaSelections, refreshAgendaSnapshots } from '../services/agendaSelections';
import type { AgendaAppearance } from '../services/agendaSelections';
import { getCatalogArtists } from '../services/festivalCatalog';
import type { CatalogEntry } from '../services/festivalCatalog';
import { getResurrectionArtists } from '../services/resurrectionLineup';
import type { ResurrectionLineupWatch } from '../services/resurrectionLineup';
import { getCachedRoadburnFeed } from '../services/roadburnFeed';
import { AgendaStorageNotice, agendaLabels } from './AgendaAppearanceToggle';
import { findFavoriteConflicts } from '../services/scheduleConflicts';
import { validVenueAct } from '../services/agendaReconciliation';
import { AgendaSelectionList } from './AgendaSelectionList';

const copy = {
  es: { agenda: 'Mi agenda', upcoming: 'Próximamente', history: 'Histórico', empty: 'Todavía no tienes conciertos guardados.', emptyPast: 'No tienes agendas de ediciones finalizadas.', description: 'Selecciona actuaciones en el programa de cada festival. Aquí encontrarás todas tus actuaciones guardadas.', explore: 'Explorar festivales', saved: 'actuaciones guardadas', unresolved: 'selecciones sin datos disponibles', friends: 'Mis amigos', community: 'Comparte el festival', social: 'Aquí podrás consultar quién va, descubrir intereses en común y organizar encuentros.', unavailable: 'Mis amigos todavía no está disponible. Puedes seguir utilizando AgendaFest sin cuenta.' },
  en: { agenda: 'My schedule', upcoming: 'Upcoming', history: 'Past', empty: 'You haven’t saved any shows yet.', emptyPast: 'You have no schedules for past editions.', description: 'Select shows in each festival programme. All your saved shows will appear here.', explore: 'Explore festivals', saved: 'saved shows', unresolved: 'selections with no available data', friends: 'My friends', community: 'Share the festival', social: 'Find out who is going, discover shared interests and arrange meetups.', unavailable: 'My friends is not available yet. You can continue using AgendaFest without an account.' },
  fr: { agenda: 'Mon agenda', upcoming: 'À venir', history: 'Historique', empty: 'Vous n’avez pas encore enregistré de concerts.', emptyPast: 'Vous n’avez pas d’agendas pour les éditions terminées.', description: 'Sélectionnez des concerts dans le programme de chaque festival. Retrouvez ici tous vos concerts enregistrés.', explore: 'Explorer les festivals', saved: 'concerts enregistrés', unresolved: 'sélections sans données disponibles', friends: 'Mes amis', community: 'Partagez le festival', social: 'Découvrez qui y va, vos intérêts communs et organisez des rendez-vous.', unavailable: 'Mes amis n’est pas encore disponible. Vous pouvez continuer à utiliser AgendaFest sans compte.' },
};
const emptyCatalog: readonly CatalogEntry[] = [];
export function PersonalAgenda({ editions, language, today, onOpen, onExplore, active, catalog = emptyCatalog, resurrectionWatch }: {
  active: boolean; editions: FestivalEdition[]; language: Language; today: string;
  onOpen: (id: string) => void; onExplore: () => void; catalog?: readonly CatalogEntry[]; resurrectionWatch?: ResurrectionLineupWatch;
}) {
  const text = copy[language];
  const labels = agendaLabels[language];
  const [history, setHistory] = useState(false);
  const [, refresh] = useState(0);
  useEffect(() => active ? subscribeAgenda(() => refresh(value => value + 1)) : undefined, [active]);
  const selected = useAnnouncedAgenda();
  // Only inspect sources already loaded by the app. Roadburn comes from its existing cache.
  const roadburn = active && selected.some(item => item.editionId === 'roadburn-2027') ? getCachedRoadburnFeed() : null;
  const appearances = useMemo(() => {
    if (!active || !selected.length) return [];
    const selectedEditions = new Set(selected.map(item => item.editionId));
    const result: AgendaAppearance[] = [];
    for (const entry of catalog) if (selectedEditions.has(entry.id)) {
      for (const artist of getCatalogArtists(entry) ?? []) result.push({ editionId: entry.id, name: artist.name,
        url: artist.url, festival: entry.id, programme: artist.programme });
    }
    if (selectedEditions.has('resurrection-fest-2027')) for (const artist of getResurrectionArtists(resurrectionWatch)) {
      result.push({ editionId: 'resurrection-fest-2027', name: artist.name, url: artist.source, festival: 'Resurrection Fest EG · 2027' });
    }
    if (selectedEditions.has('roadburn-2027')) for (const artist of roadburn?.artists ?? []) {
      result.push({ editionId: 'roadburn-2027', name: artist.title, url: artist.url, festival: 'Roadburn Festival · 2027' });
    }
    return result;
  }, [active, selected, catalog, resurrectionWatch, roadburn?.checkedAt]);
  useEffect(() => { if (active) refreshAgendaSnapshots(appearances); }, [active, appearances]);
  const resolved = useMemo(() => resolveAgendaSelections(selected, appearances), [selected, appearances]);
  if (!active) return null;
  const dateFormatter = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const rows = editions.map(edition => {
    const ids = readScheduledAgenda(edition.config.edicionId);
    const idSet = new Set(ids);
    const shows = edition.days.flatMap(day => day.acts.filter(act => idSet.has(act.id) && validVenueAct(act, day.id, edition)).map(act => ({ day: day.id, act })))
      .sort((a, b) => a.day.localeCompare(b.day) || a.act.startMinutes - b.act.startMinutes);
    const editionSelections = resolved.filter(item => item.editionId === edition.config.edicionId);
    const linkedIds = new Set(editionSelections.flatMap(item => item.link ? [item.link.actId] : []));
    const announcements = editionSelections.filter(item => item.cancelled || !item.link ||
      !shows.some(({ act }) => act.id === item.link?.actId));
    const unresolved = ids.filter(id => !linkedIds.has(id) && !shows.some(({ act }) => act.id === id));
    const validIds = shows.map(({ act }) => act.id);
    const conflicts = findFavoriteConflicts(edition.days, validIds);
    return { edition, count: shows.length + unresolved.length + announcements.length, shows, unresolved, announcements, editionSelections, conflicts };
  }).filter(({ edition, count }) => count > 0 && (history ? edition.config.endDate < today : edition.config.endDate >= today))
    .sort((a, b) => (history ? -1 : 1) * a.edition.config.startDate.localeCompare(b.edition.config.startDate));
  const activeRows = rows.filter(row => row.shows.length || row.unresolved.length || row.announcements.some(item => !item.cancelled));
  const dateOverlaps = history ? [] : activeRows.flatMap((first, index) => activeRows.slice(index + 1).filter(second =>
    first.edition.config.festivalId !== second.edition.config.festivalId &&
    first.edition.config.startDate <= second.edition.config.endDate && second.edition.config.startDate <= first.edition.config.endDate)
    .map(second => [first.edition.config.visibleName, second.edition.config.visibleName]));
  const unknownEditions = resolved.filter(item => !editions.some(edition => edition.config.edicionId === item.editionId));
  const removeLegacy = (editionId: string, id: string) => { removeScheduledAgenda(editionId, id); refresh(value => value + 1); };
  const removeButton = (editionId: string, id: string, name: string) => <button type="button" className="af-agenda-remove"
    aria-label={`${labels.remove}: ${name}`} title={labels.remove} onClick={() => removeLegacy(editionId, id)}><CalendarMinus size={20} aria-hidden="true" /></button>;
  return <section aria-labelledby="af-personal-agenda-title">
    <h1 className="af-pillar-page-title" id="af-personal-agenda-title">{text.agenda}</h1>
    <div className="af-pillar-tabs"><button type="button" aria-pressed={!history} onClick={() => setHistory(false)}>{text.upcoming}</button><button type="button" aria-pressed={history} onClick={() => setHistory(true)}>{text.history}</button></div>
    <AgendaStorageNotice language={language} sessionOnly={editions.some(edition => storage.isSessionOnly(`af_${edition.config.edicionId}_favorites`))} />
    {dateOverlaps.length > 0 && <section className="af-agenda-conflicts" aria-label={language === 'es' ? 'Festivales con fechas coincidentes' : language === 'en' ? 'Festivals with overlapping dates' : 'Festivals aux dates qui se chevauchent'}><strong>{language === 'es' ? 'Festivales con fechas coincidentes' : language === 'en' ? 'Festivals with overlapping dates' : 'Festivals aux dates qui se chevauchent'}</strong><ul>{dateOverlaps.map(([first, second]) => <li key={JSON.stringify([first, second])}>{first} / {second}</li>)}</ul></section>}
    {rows.length ? <ul className="af-personal-agenda-list">{rows.map(({ edition, count, shows, unresolved, announcements, editionSelections, conflicts }) => <li key={edition.config.edicionId}>
      <button type="button" className="af-agenda-edition-open" onClick={() => onOpen(edition.config.edicionId)}><CalendarDays size={22} aria-hidden="true" /><span><strong>{edition.config.visibleName}</strong><small>{formatDatesByLang(language, edition.config.startDate, edition.config.endDate)} · {count} {count === 1 ? ({ es: 'actuación guardada', en: 'saved show', fr: 'concert enregistré' }[language]) : text.saved}</small></span><ChevronRight size={20} aria-hidden="true" /></button>
      {shows.length > 0 && <ul className="af-personal-agenda-shows">{shows.map(({ day, act }) => <li className="af-agenda-selection-row" key={act.id}><div><strong>{act.band}</strong><small>{dateFormatter.format(new Date(day + 'T00:00:00Z'))} · {act.start}–{act.end} · {act.stage}</small><small>{labels.venueTime} · {edition.config.timezone}</small>{editionSelections.some(item => item.link?.actId === act.id && item.link.changed) && <small>{labels.changed}</small>}{editionSelections.filter(item => item.link?.actId === act.id).slice(0, 1).map(item => <a key={item.url} href={item.url} target="_blank" rel="noopener noreferrer">{labels.official}</a>)}</div>{removeButton(edition.config.edicionId, act.id, act.band)}</li>)}</ul>}
      {conflicts.length > 0 && <section className="af-agenda-conflicts" aria-label={labels.overlaps}><strong>{labels.overlaps}</strong><ul>{conflicts.map(({ first, second, overlapMinutes }) => <li key={JSON.stringify([first.id, second.id])}>{first.band} / {second.band} · {overlapMinutes} min</li>)}</ul></section>}
      {announcements.some(item => !item.cancelled) && <p className="af-agenda-pending-conflicts">{labels.pendingConflicts}</p>}
      {announcements.length > 0 && <div className="af-personal-agenda-shows"><AgendaSelectionList items={announcements} language={language} /></div>}
      {unresolved.length > 0 && <div className="af-personal-agenda-unresolved"><p>{unresolved.length} {text.unresolved}</p><ul className="af-agenda-selection-list">{unresolved.map(id => <li key={id} className="af-agenda-selection-row"><div><strong>{labels.unknown}</strong><small>{id}</small></div>{removeButton(edition.config.edicionId, id, id)}</li>)}</ul></div>}
    </li>)}</ul> : (!history && unknownEditions.length) ? null : <div className="af-pillar-panel"><CalendarDays size={30} aria-hidden="true" /><h2>{history ? text.emptyPast : text.empty}</h2><p>{text.description}</p><button className="af-explore-cta" type="button" onClick={onExplore}>{text.explore}</button></div>}
    {!history && unknownEditions.length > 0 && <section><h2>{labels.unknown}</h2>{[...new Set(unknownEditions.map(item => item.editionId))].map(id => <div key={id}><strong>{unknownEditions.find(item => item.editionId === id)?.festival}</strong><AgendaSelectionList items={unknownEditions.filter(item => item.editionId === id)} language={language} /></div>)}</section>}
  </section>;
}
export function PersonalFriends({ language }: { language: Language }) {
  const text = copy[language];
  return <section aria-labelledby="af-personal-friends-title"><h1 className="af-pillar-page-title" id="af-personal-friends-title">{text.friends}</h1><div className="af-pillar-panel"><Users size={30} aria-hidden="true" /><h2>{text.community}</h2><p>{text.social}</p><p>{text.unavailable}</p></div></section>;
}
