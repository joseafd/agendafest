import {meetingRows,MeetingCard,planCount,usePlans} from './MeetingAgenda';
import {timeline} from '../services/festivalWindows';
import { MusicFriends, MusicMatch } from './MusicFriends';
import { PilotFriends } from './PilotFriends';
import { pilotEnabled } from '../services/pilotAccount';
import { BandFollowButton } from './BandFollowButton';
import { CalendarReminders } from './CalendarReminders';
import { platform } from '../services/platform';
import { dateOrder, hasEnded } from '../utils/editionDates';
import { ArrowLeft, CalendarCheck, CalendarDays, CalendarMinus, ChevronRight, Clock, Info, Users } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import type { Language } from '../utils/translations';
import { formatDatesByLang } from '../utils/translations';
import { storage } from '../services/storage';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAnnouncedAgenda, subscribeAgenda, readScheduledAgenda, removeScheduledAgenda, resolveAgendaSelections, refreshAgendaSnapshots } from '../services/agendaSelections';
import { getCatalogArtists } from '../services/festivalCatalog';
import type { CatalogEntry } from '../services/festivalCatalog';
import { getResurrectionArtists } from '../services/resurrectionLineup';
import type { ResurrectionLineupWatch } from '../services/resurrectionLineup';
import { getCachedRoadburnFeed } from '../services/roadburnFeed';
import { AgendaStorageNotice, agendaLabels } from './AgendaAppearanceToggle';
import { findFavoriteConflicts } from '../services/scheduleConflicts';
import { validVenueAct } from '../services/agendaReconciliation';
import { AgendaSelectionList } from './AgendaSelectionList';
import type { AgendaSelectionAppearance } from './AgendaSelectionList';
import { useScheduledArtistDirectory } from '../hooks/useScheduledArtistDirectory';
import { ScheduledArtistArtwork } from './ScheduledArtistArtwork';
import './PersonalAgenda.css';

const copy = {
  es: { agenda: 'Mi agenda', upcoming: 'Próximamente', history: 'Histórico', empty: 'Todavía no tienes conciertos guardados.', emptyPast: 'No tienes agendas de ediciones finalizadas.', description: 'Guarda actuaciones desde Horarios o desde el cartel, aunque todavía no tengan hora.', explore: 'Explorar festivales', saved: 'actuaciones guardadas', unresolved: 'selecciones sin datos disponibles', friends: 'Mis amigos', community: 'Comparte el festival', social: 'Aquí podrás consultar quién va, descubrir intereses en común y organizar encuentros.', unavailable: 'Mis amigos todavía no está disponible. Puedes seguir utilizando AgendaFest sin cuenta.' },
  en: { agenda: 'My schedule', upcoming: 'Upcoming', history: 'Past', empty: 'You haven’t saved any shows yet.', emptyPast: 'You have no schedules for past editions.', description: 'Save shows from the schedule or the line-up, even before times are announced.', explore: 'Explore festivals', saved: 'saved shows', unresolved: 'selections with no available data', friends: 'My friends', community: 'Share the festival', social: 'Find out who is going, discover shared interests and arrange meetups.', unavailable: 'My friends is not available yet. You can continue using AgendaFest without an account.' },
  fr: { agenda: 'Mon agenda', upcoming: 'À venir', history: 'Historique', empty: 'Vous n’avez pas encore enregistré de concerts.', emptyPast: 'Vous n’avez pas d’agendas pour les éditions terminées.', description: 'Ajoutez des concerts depuis les horaires ou la programmation, même avant l’annonce des heures.', explore: 'Explorer les festivals', saved: 'concerts enregistrés', unresolved: 'sélections sans données disponibles', friends: 'Mes amis', community: 'Partagez le festival', social: 'Découvrez qui y va, vos intérêts communs et organisez des rendez-vous.', unavailable: 'Mes amis n’est pas encore disponible. Vous pouvez continuer à utiliser AgendaFest sans compte.' },
};
const emptyCatalog: readonly CatalogEntry[] = [];
const agendaViewCopy = {
  es: { back: 'Volver a Mi agenda', allDays: 'Todos los días', open: 'Ver horarios del festival', one: 'actuación guardada', dateOverlap: 'Festivales con fechas coincidentes', unknownDates: 'Edición no disponible', noShowsDay: 'No hay actuaciones guardadas para este día.' },
  en: { back: 'Back to My schedule', allDays: 'All days', open: 'View festival schedule', one: 'saved show', dateOverlap: 'Festivals with overlapping dates', unknownDates: 'Edition unavailable', noShowsDay: 'No saved shows for this day.' },
  fr: { back: 'Retour à Mon agenda', allDays: 'Tous les jours', open: 'Voir les horaires du festival', one: 'concert enregistré', dateOverlap: 'Festivals aux dates qui se chevauchent', unknownDates: 'Édition indisponible', noShowsDay: 'Aucun concert enregistré pour ce jour.' },
};

function agendaEditionName(edition: FestivalEdition) {
  const { visibleName, year } = edition.config;
  return visibleName.includes(String(year)) ? visibleName : `${visibleName} ${year}`;
}

function AgendaDateBadge({ edition, language }: { edition: FestivalEdition; language: Language }) {
  const { startDate, endDate } = edition.config;
  const sameMonth = startDate.slice(0, 7) === endDate.slice(0, 7);
  const start = new Date(startDate + 'T00:00:00Z');
  const end = new Date(endDate + 'T00:00:00Z');
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return <span className="af-agenda-date-badge" aria-hidden="true"><CalendarDays size={23} /></span>;
  const short = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const month = new Intl.DateTimeFormat(language, { month: 'short', timeZone: 'UTC' });
  const label = sameMonth
    ? (startDate === endDate ? String(start.getUTCDate()) : `${start.getUTCDate()}–${end.getUTCDate()}`)
    : `${short.format(start)} – ${short.format(end)}`;
  return <span className="af-agenda-date-badge" aria-hidden="true"><b>{label}</b>{sameMonth && <small>{month.format(start)}</small>}</span>;
}
export function PersonalAgenda({ editions, language, today, onOpen, onExplore, active, catalog = emptyCatalog, resurrectionWatch }: {
  active: boolean; editions: FestivalEdition[]; language: Language; today: string;
  onOpen: (id: string) => void; onExplore: () => void; catalog?: readonly CatalogEntry[]; resurrectionWatch?: ResurrectionLineupWatch;
}) {
  const text = copy[language];
  const labels = agendaLabels[language];
  const view = agendaViewCopy[language];
  const [history, setHistory] = useState(false);
  const [selectedEdition, setSelectedEdition] = useState('');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const conflictsPanel = useRef<HTMLElement>(null);
  const reviewRequested = useRef(false);
  const reviewLabel = {es:'Revisar solapes',en:'Review overlaps',fr:'Voir les conflits'}[language];
  const heading = useRef<HTMLHeadingElement>(null);
  const [, refresh] = useState(0);
  useEffect(() => active ? subscribeAgenda(() => refresh(value => value + 1)) : undefined, [active]);
  const selected = useAnnouncedAgenda();
  // Only inspect sources already loaded by the app. Roadburn comes from its existing cache.
  const roadburn = active && selected.some(item => item.editionId === 'roadburn-2027') ? getCachedRoadburnFeed() : null;
  const appearances = useMemo(() => {
    if (!active || !selected.length) return [];
    const selectedEditions = new Set(selected.map(item => item.editionId));
    const result: AgendaSelectionAppearance[] = [];
    for (const entry of catalog) if (selectedEditions.has(entry.id)) {
      for (const artist of getCatalogArtists(entry) ?? []) result.push({ editionId: entry.id, name: artist.name,
        url: artist.url, festival: entry.id, programme: artist.programme, profile: artist.profile, sourceType: artist.sourceType ?? 'artist' });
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
  const dateFormatter = new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', timeZone: 'UTC' });
  const plans=usePlans(active&&pilotEnabled,true);
  const rows = (active ? editions : []).map(edition => {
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
    const bookings=meetingRows(edition,plans,validIds);
    const bookingConflicts=bookings.reduce((n,row)=>n+row.clashes.length,0);
    return { edition, bookings, bookingConflicts, count: shows.length + unresolved.length + announcements.length, shows, validIds, unresolved, announcements, editionSelections, conflicts };
  }).filter(({ edition, count, bookings }) => (count > 0 || bookings.length > 0) && (history === hasEnded(edition.config, today)))
    .sort((a, b) => (history ? -1 : 1) * dateOrder(a.edition.config, b.edition.config));
  const activeRows = rows.filter(row => row.bookings.length || row.shows.length || row.unresolved.length || row.announcements.some(item => !item.cancelled));
  const dateOverlaps = history ? [] : activeRows.flatMap((first, index) => activeRows.slice(index + 1).filter(second =>
    first.edition.config.startDate && second.edition.config.startDate &&
    first.edition.config.festivalId !== second.edition.config.festivalId &&
    first.edition.config.startDate <= second.edition.config.endDate && second.edition.config.startDate <= first.edition.config.endDate)
    .map(second => [first.edition.config.visibleName, second.edition.config.visibleName]));
  const unknownEditions = resolved.filter(item => !editions.some(edition => edition.config.edicionId === item.editionId));
  const removeLegacy = (editionId: string, id: string) => { removeScheduledAgenda(editionId, id); refresh(value => value + 1); };
  const removeButton = (editionId: string, id: string, name: string, savedCard = false) => <button type="button" className="af-agenda-remove" aria-pressed={savedCard || undefined}
    aria-label={`${labels.remove}: ${name}`} title={labels.remove} onClick={() => removeLegacy(editionId, id)}>{savedCard ? <CalendarCheck size={22} aria-hidden="true" /> : <CalendarMinus size={20} aria-hidden="true" />}</button>;
  const current = rows.find(row => row.edition.config.edicionId === selectedEdition);
  const directory = useScheduledArtistDirectory(active && !!current?.shows.length);
  const unknown = !history && selectedEdition ? unknownEditions.filter(item => item.editionId === selectedEdition) : [];
  const inDetail = Boolean(current || unknown.length);
  const monthFormat = new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const dayFormat = new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const countLabel = (count: number) => count + ' ' + (count === 1 ? view.one : text.saved);
  const dayLabel = (day: string) => day ? dayFormat.format(new Date(day + 'T00:00:00Z')) : labels.day;
  const totals=(count:number,n:number)=>[count||!n?countLabel(count):'',planCount(n,language)].filter(Boolean).join(' · ');
  const dayKeys = [...new Set([...(current?.bookings.map(row=>row.day)??[]),...(current?.shows.map(item => item.day) ?? []), ...(current?.announcements ?? unknown).map(item => item.date ?? '')])]
    .sort((a, b) => (a || '9999').localeCompare(b || '9999'));
  const dayFilter = selectedDay !== null && dayKeys.includes(selectedDay) ? selectedDay : null;
  const groups = new Map<string, typeof rows>();
  rows.forEach(row => {
    const key = row.edition.config.startDate.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  });
  const unknownIds = [...new Set(unknownEditions.map(item => item.editionId))];
  const openDetail = (id: string) => { setSelectedDay(null); setSelectedEdition(id); };
  const returnToAgenda = () => { setSelectedDay(null); setSelectedEdition(''); };
  useEffect(() => {
    if (active && selectedEdition && !inDetail) { setSelectedEdition(''); setSelectedDay(null); }
  }, [active, selectedEdition, inDetail]);
  useEffect(() => {
    if (active) {
      const target = reviewRequested.current && conflictsPanel.current || heading.current;
      reviewRequested.current = false;
      target?.focus({ preventScroll: true });
      target?.scrollIntoView?.({ block: 'start', behavior: 'instant' });
    }
  }, [active, inDetail, selectedEdition]);
  if (!active) return null;
  return <MusicFriends key={active?selectedEdition:""} edition={active?selectedEdition:null}><section className="af-personal-agenda" aria-labelledby="af-personal-agenda-title">
    {inDetail && <button type="button" className="af-text-button af-agenda-back" onClick={returnToAgenda}><ArrowLeft size={18} aria-hidden="true" />{view.back}</button>}
    <h1 ref={heading} tabIndex={-1} className="af-pillar-page-title" id="af-personal-agenda-title">{current ? agendaEditionName(current.edition) : unknown.length ? unknown[0].festival : text.agenda}</h1>
    <AgendaStorageNotice language={language} sessionOnly={editions.some(edition => storage.isSessionOnly('af_' + edition.config.edicionId + '_favorites'))} />
    {!inDetail ? <>
      <div className="af-pillar-tabs af-personal-period-tabs"><button type="button" aria-pressed={!history} onClick={() => setHistory(false)}>{text.upcoming}</button><button type="button" aria-pressed={history} onClick={() => setHistory(true)}>{text.history}</button></div>
      {dateOverlaps.length > 0 && <section className="af-agenda-conflicts" aria-label={view.dateOverlap}><div className="af-agenda-alert-title"><Info size={20} aria-hidden="true" /><strong>{view.dateOverlap}</strong></div><ul>{dateOverlaps.map(([first, second]) => <li key={JSON.stringify([first, second])}>{first} / {second}</li>)}</ul></section>}
      {[...groups].map(([month, entries]) => <section key={month} className="af-agenda-month">
        <h2>{month ? monthFormat.format(new Date(month + '-01T00:00:00Z')) : formatDatesByLang(language, '', '')}</h2>
        <ul className="af-personal-agenda-list">{entries.map(row => {
          const { edition, count, conflicts, announcements, editionSelections } = row;
          const config = edition.config;
          const dates = formatDatesByLang(language, config.startDate, config.endDate);
          return <li key={config.edicionId}>
            <button type="button" className="af-agenda-edition-open" onClick={() => openDetail(config.edicionId)} aria-label={agendaEditionName(edition) + ' · ' + dates + ' · ' + totals(count,row.bookings.length)}>
              <AgendaDateBadge edition={edition} language={language} />
              <span className="af-agenda-edition-copy"><strong>{agendaEditionName(edition)}</strong>
                <small>{config.location || dates}</small><b className="af-agenda-count">{totals(count,row.bookings.length)}</b>
                {announcements.some(item => item.cancelled) && <small className="af-agenda-row-alert">{labels.cancelled}</small>}
                {editionSelections.some(item => item.link?.changed) && <small className="af-agenda-row-alert">{labels.changed}</small>}
              </span><ChevronRight size={20} aria-hidden="true" />
            </button>
            {(conflicts.length > 0 || row.bookingConflicts > 0) &&
              <button type="button" className="af-review-clashes" aria-label={reviewLabel+' · '+agendaEditionName(edition)}
                onClick={()=>{reviewRequested.current=true;openDetail(config.edicionId);}}>
                {reviewLabel}{row.bookingConflicts?'':' ('+conflicts.length+')'}
              </button>}
          </li>;
        })}</ul>
      </section>)}
      {!rows.length && (history || !unknownIds.length) && <div className="af-pillar-panel"><CalendarDays size={30} aria-hidden="true" /><h2>{history ? text.emptyPast : text.empty}</h2><p>{text.description}</p><button className="af-explore-cta" type="button" onClick={onExplore}>{text.explore}</button></div>}
      {!history && unknownIds.length > 0 && <section className="af-agenda-month"><h2>{view.unknownDates}</h2><ul className="af-personal-agenda-list">{unknownIds.map(id => {
        const items = unknownEditions.filter(item => item.editionId === id);
        return <li key={id}><button type="button" className="af-agenda-edition-open" onClick={() => openDetail(id)}>
          <span className="af-agenda-date-badge" aria-hidden="true"><CalendarDays size={23}/></span><span className="af-agenda-edition-copy"><strong>{items[0].festival}</strong><b className="af-agenda-count">{countLabel(items.length)}</b></span><ChevronRight size={20} aria-hidden="true"/>
        </button></li>;
      })}</ul></section>}
    </> : <>
      {current && <p className="af-agenda-edition-meta">{[current.edition.config.location, formatDatesByLang(language, current.edition.config.startDate, current.edition.config.endDate)].filter(Boolean).join(' · ')}</p>}
      <p className="af-agenda-count">{totals(current?.count ?? unknown.length,current?.bookings.length??0)}</p>
      {current && !history && current.shows.length > 0 && !platform.isNativeApp() &&
        <CalendarReminders compact key={JSON.stringify([language, selectedEdition, current.validIds])}
          edition={current.edition} selected={current.validIds} language={language}
          ios={/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)} />}
      {dayKeys.length > 0 && <div className="af-pillar-tabs af-agenda-day-tabs" role="group" aria-label={view.allDays}>
        <button type="button" aria-pressed={dayFilter === null} onClick={() => setSelectedDay(null)}>{view.allDays}</button>
        {dayKeys.map(day => <button key={day} type="button" aria-label={dayLabel(day)} aria-pressed={dayFilter === day} onClick={() => setSelectedDay(day)}>{day ? dateFormatter.format(new Date(day + 'T00:00:00Z')) : labels.day}</button>)}
      </div>}
      {current && (current.conflicts.length > 0 || current.bookingConflicts > 0) && <section ref={conflictsPanel} tabIndex={-1} className="af-agenda-conflicts" aria-label={labels.overlaps}><strong>{labels.overlaps}</strong><ul>{current.conflicts.map(({ first, second, overlapMinutes }) => <li key={JSON.stringify([first.id, second.id])}>{first.band} / {second.band} · {overlapMinutes} min</li>)}{current.bookings.flatMap(b=>b.clashes.filter(x=>!x.otherMeeting || b.q.id<x.otherMeeting).map((x,i)=><li key={b.q.id+":"+i}>{b.q.place} / {x.name} · {x.minutes} min</li>))}</ul></section>}
      {(current?.announcements ?? unknown).some(item => !item.cancelled) && <div className="af-agenda-pending-conflicts af-agenda-alert-title"><Clock size={20} aria-hidden="true"/><p>{labels.pendingConflicts}</p></div>}
      {dayKeys.filter(day => dayFilter === null || day === dayFilter).map(day => {
        const shows = current?.shows.filter(item => item.day === day) ?? [];
        const bookings=current?.bookings.filter(row=>row.day===day)??[];
        const times=new Map(current&&bookings.length?timeline(current.edition).map(s=>[s.act.id,s.start]):[]);
        const itinerary=[...shows.map(({act})=>({act,start:times.get(act.id)??0})),...bookings.map(row=>({row,start:row.start}))].sort((a,b)=>a.start-b.start);
        const announcements = (current?.announcements ?? unknown).filter(item => (item.date ?? '') === day);
        return <section key={day} className="af-agenda-itinerary-day"><h2>{dayLabel(day)}</h2>
          {itinerary.length > 0 && <ul className="af-agenda-selection-list af-agenda-photo-grid">{itinerary.map(item => {
            if('row' in item)return <li key={'meeting:'+item.row.q.id} className="af-plan-slot"><MeetingCard edition={current!.edition} row={item.row} language={language}/></li>;
            const {act}=item;
            const editionId = current!.edition.config.edicionId;
            const record = directory?.findScheduled(act.band, act.bio?.spotifyUrl, editionId, act.id);
            return <li className="af-agenda-selection-row af-agenda-photo-card af-band-quick-card" key={act.id}>
            <span className="af-artist-card-media"><ScheduledArtistArtwork act={act} record={record} /></span>
            <div><strong className="af-artist-name-text">{act.band}</strong><MusicMatch language={language} id={act.id} artist={record?.id}/><small className="af-agenda-stage">{act.stage}</small><small className="af-agenda-time">{act.start}-{act.end}</small>
              <small>{labels.venueTime} · {current!.edition.config.timezone}</small>
              {current!.editionSelections.some(item => item.link?.actId === act.id && item.link.changed) && <small>{labels.changed}</small>}
              {current!.editionSelections.filter(item => item.link?.actId === act.id).slice(0, 1).map(item => <a key={item.url} href={item.url} target="_blank" rel="noopener noreferrer">{labels.official}</a>)}
            </div>{removeButton(editionId, act.id, act.band, true)}
            {directory && <BandFollowButton compact language={language} name={record?.fields.displayName ?? act.band}
              artistId={record?.id} directory={directory} reference={{ kind: 'scheduled', editionId, name: act.band, actId: act.id }} />}
          </li>})}</ul>}
          {announcements.length > 0 && <AgendaSelectionList items={announcements} language={language} showDayHeading={false} appearances={appearances} />}
        </section>;
      })}
      {current && current.unresolved.length > 0 && <div className="af-personal-agenda-unresolved"><p>{current.unresolved.length} {text.unresolved}</p><ul className="af-agenda-selection-list">{current.unresolved.map(id => <li key={id} className="af-agenda-selection-row"><div><strong>{labels.unknown}</strong><small>{id}</small></div>{removeButton(current.edition.config.edicionId, id, id)}</li>)}</ul></div>}
      {current && <button className="af-agenda-detail-open af-agenda-edition-open" type="button" onClick={() => onOpen(current.edition.config.edicionId)}><span>{view.open}</span><ChevronRight size={20} aria-hidden="true"/></button>}
    </>}
  </section></MusicFriends>;
}
export function PersonalFriends({ language, editions }: { language: Language; editions?: FestivalEdition[] }) {
  const text = copy[language];
  if (pilotEnabled) return <PilotFriends language={language} editions={editions} />;
  return <section aria-labelledby="af-personal-friends-title"><h1 className="af-pillar-page-title" id="af-personal-friends-title">{text.friends}</h1><div className="af-pillar-panel"><Users size={30} aria-hidden="true" /><h2>{text.community}</h2><p>{text.social}</p><p>{text.unavailable}</p></div></section>;
}
