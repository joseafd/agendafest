import { CalendarDays, ChevronRight, Users } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import type { Language } from '../utils/translations';
import { formatDatesByLang } from '../utils/translations';
import { storage } from '../services/storage';
import { useState } from 'react';

const copy = {
  es: { agenda: 'Mi agenda', upcoming: 'Próximamente', history: 'Histórico', empty: 'Todavía no tienes conciertos guardados.', emptyPast: 'No tienes agendas de ediciones finalizadas.', description: 'Selecciona actuaciones en la agenda de cada festival. Aquí encontrarás todas tus agendas guardadas.', explore: 'Explorar festivales', saved: 'actuaciones guardadas', unresolved: 'selecciones sin datos disponibles', friends: 'Mis amigos', community: 'Comparte el festival', social: 'Aquí podrás consultar quién va, descubrir intereses en común y organizar encuentros.', unavailable: 'Mis amigos todavía no está disponible. Puedes seguir utilizando AgendaFest sin cuenta.' },
  en: { agenda: 'My schedule', upcoming: 'Upcoming', history: 'Past', empty: 'You haven’t saved any shows yet.', emptyPast: 'You have no schedules for past editions.', description: 'Select shows in each festival schedule. All your saved schedules will appear here.', explore: 'Explore festivals', saved: 'saved shows', unresolved: 'selections with no available data', friends: 'My friends', community: 'Share the festival', social: 'Find out who is going, discover shared interests and arrange meetups.', unavailable: 'My friends is not available yet. You can continue using AgendaFest without an account.' },
  fr: { agenda: 'Mon agenda', upcoming: 'À venir', history: 'Historique', empty: 'Vous n’avez pas encore enregistré de concerts.', emptyPast: 'Vous n’avez pas d’agendas pour les éditions terminées.', description: 'Sélectionnez des concerts dans l’agenda de chaque festival. Retrouvez ici tous vos agendas enregistrés.', explore: 'Explorer les festivals', saved: 'concerts enregistrés', unresolved: 'sélections sans données disponibles', friends: 'Mes amis', community: 'Partagez le festival', social: 'Découvrez qui y va, vos intérêts communs et organisez des rendez-vous.', unavailable: 'Mes amis n’est pas encore disponible. Vous pouvez continuer à utiliser AgendaFest sans compte.' },
};
export function PersonalAgenda({ editions, language, today, onOpen, onExplore, active }: { active: boolean; editions: FestivalEdition[]; language: Language; today: string; onOpen: (id: string) => void; onExplore: () => void }) {
  const text = copy[language];
  const [history, setHistory] = useState(false);
  if (!active) return null;
  const dateFormatter = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const rows = editions.map(edition => {
    const favorites = storage.getJson<unknown>(`af_${edition.config.edicionId}_favorites`, []);
    // Legacy favorites are not migrated or rewritten in navigation block N.
    const ids = new Set(Array.isArray(favorites) ? favorites.filter((id): id is string => typeof id === 'string') : []);
    const shows = edition.days.flatMap(day => day.acts.filter(act => ids.has(act.id)).map(act => ({ day: day.id, act })))
      .sort((a, b) => a.day.localeCompare(b.day) || a.act.startMinutes - b.act.startMinutes);
    return { edition, count: ids.size, shows }; 
  }).filter(({ edition, count }) => count > 0 && (history ? edition.config.endDate < today : edition.config.endDate >= today))
    .sort((a, b) => (history ? -1 : 1) * a.edition.config.startDate.localeCompare(b.edition.config.startDate));
  return <section aria-labelledby="af-personal-agenda-title">
    <h1 className="af-pillar-page-title" id="af-personal-agenda-title">{text.agenda}</h1>
    <div className="af-pillar-tabs"><button type="button" aria-pressed={!history} onClick={() => setHistory(false)}>{text.upcoming}</button><button type="button" aria-pressed={history} onClick={() => setHistory(true)}>{text.history}</button></div>
    {rows.length ? <ul className="af-personal-agenda-list">{rows.map(({ edition, count, shows }) => <li key={edition.config.edicionId}>
      <button type="button" onClick={() => onOpen(edition.config.edicionId)}><CalendarDays size={22} aria-hidden="true" /><span><strong>{edition.config.visibleName}</strong><small>{formatDatesByLang(language, edition.config.startDate, edition.config.endDate)} · {count} {text.saved}</small></span><ChevronRight size={20} aria-hidden="true" /></button>
      {shows.length > 0 && <ul className="af-personal-agenda-shows">{shows.map(({ day, act }) => <li key={act.id}><strong>{act.band}</strong><small>{dateFormatter.format(new Date(day + 'T00:00:00Z'))} · {act.start}–{act.end} · {act.stage}</small></li>)}</ul>}
      {count > shows.length && <p className="af-personal-agenda-unresolved">{count - shows.length} {text.unresolved}</p>}
    </li>)}</ul> : <div className="af-pillar-panel"><CalendarDays size={30} aria-hidden="true" /><h2>{history ? text.emptyPast : text.empty}</h2><p>{text.description}</p><button className="af-explore-cta" type="button" onClick={onExplore}>{text.explore}</button></div>}
  </section>;
}
export function PersonalFriends({ language }: { language: Language }) {
  const text = copy[language];
  return <section aria-labelledby="af-personal-friends-title"><h1 className="af-pillar-page-title" id="af-personal-friends-title">{text.friends}</h1><div className="af-pillar-panel"><Users size={30} aria-hidden="true" /><h2>{text.community}</h2><p>{text.social}</p><p>{text.unavailable}</p></div></section>;
}
