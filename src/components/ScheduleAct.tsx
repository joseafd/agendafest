import { MusicMatch } from './MusicFriends';
import { CalendarCheck, CalendarPlus, TriangleAlert } from 'lucide-react';
import type { Act } from '../data/festivalData';
import type { Language } from '../utils/translations';
import type { ScheduleConflict } from '../services/scheduleConflicts';

const copy = {
  es: ['Guardar en Mi agenda', 'Quitar de Mi agenda', 'Solape', 'DIRECTO'],
  en: ['Save to My schedule', 'Remove from My schedule', 'Overlap', 'LIVE'],
  fr: ['Ajouter à Mon agenda', 'Retirer de Mon agenda', 'Chevauchement', 'EN DIRECT'],
};

export function ScheduleAct({ act, language = 'es', favorite, conflict, conflicts = [], now, live,
  onSelectAct, onToggleFavorite, style, stageColor, children, day }: {
  act: Act;
  language?: Language;
  favorite: boolean;
  conflict: boolean;
  conflicts?: ScheduleConflict[];
  now: number;
  live: boolean;
  onSelectAct: (act: Act) => void;
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
  style?: React.CSSProperties;
  stageColor?: string;
  children?: React.ReactNode;
  day?: string;
}) {
  const [add, remove, overlap, playing] = copy[language];
  const time = act.duration > 0 ? act.start + ' - ' + act.end : '';
  const active = live && now >= act.startMinutes && now < act.endMinutes;
  const wait = act.startMinutes - now;
  const clashes = conflict ? conflicts.filter(c => c.first.id === act.id || c.second.id === act.id) : [];
  const details = clashes.map(c => (c.first.id === act.id ? c.second : c.first).band + ' · ' + c.overlapMinutes + ' min').join(', ');
  const status = conflict ? overlap + (clashes.length === 1 ? ' · ' + clashes[0].overlapMinutes + ' min' : clashes.length > 1 ? ' × ' + clashes.length : '') : '';
  return (
    <article className="af-show" data-saved={favorite} data-clash={conflict} data-live={active}
      style={style} id={active ? 'act-playing-now' : undefined}>
      <button type="button" className="af-show-info" onClick={() => onSelectAct(act)}
        title={[act.band, time, act.stage, details].filter(Boolean).join(' · ')}>
        {children}
        <span className="af-show-copy">
          <strong className="af-artist-name-text">{act.band}</strong><MusicMatch language={language} id={act.id}/>
          {time && <span className="af-show-time">{time}</span>}
          {stageColor && <span className="af-show-stage"><i style={{ background: stageColor }} />{act.stage}</span>}
          {day && <span>{day}</span>}
          <span className="af-show-state">
            {conflict && <span className="af-clash-label" title={details}><TriangleAlert size={13} aria-hidden />{status}</span>}
            {active ? <b>● {playing}</b> : time && favorite && live && wait > 0 && wait <= 120 ? <b>{wait} min</b> : null}
            {!stageColor && !active && !conflict && <span>{act.duration} min</span>}
          </span>
          {stageColor && details && <span className="af-clash-detail">
            {clashes.length === 1 ? (clashes[0].first.id === act.id ? clashes[0].second : clashes[0].first).band : details}
          </span>}
        </span>
      </button>
      {!stageColor && clashes.map(({ first, second, overlapMinutes }) => (
        <span key={first.id + second.id} className="af-overlap-segment" aria-hidden
          style={{ left: ((Math.max(first.startMinutes, second.startMinutes) - act.startMinutes) / act.duration * 100) + '%',
            width: (overlapMinutes / act.duration * 100) + '%' }} />
      ))}
      <button type="button" className="af-show-save" aria-pressed={favorite} aria-label={`${favorite ? remove : add}: ${act.band} · ${act.start}`}
        onClick={event => onToggleFavorite(act.id, event)}>
        {favorite ? <CalendarCheck size={19} aria-hidden /> : <CalendarPlus size={19} aria-hidden />}
      </button>
    </article>
  );
}
