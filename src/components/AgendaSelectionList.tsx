import { useContext } from 'react';
import { AgendaReviewContext } from './AgendaReconciler';
import { linkFor } from '../services/agendaReconciliation';
import { CalendarMinus } from 'lucide-react';
import type { Language } from '../utils/translations';
import { agendaSelectionKey, removeAgendaAppearance, linkAgendaSelection } from '../services/agendaSelections';
import type { ResolvedSelection } from '../services/agendaSelections';
import { agendaLabels } from './AgendaAppearanceToggle';
import './AgendaSelection.css';

export function AgendaSelectionList({ items, language, showDayHeading = true }: { items: readonly ResolvedSelection[]; language: Language; showDayHeading?: boolean }) {
  const labels = agendaLabels[language];
  const reviews = useContext(AgendaReviewContext);
  const format = new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const groups = new Map<string, ResolvedSelection[]>();
  [...items].sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.name.localeCompare(b.name, language))
    .forEach(item => { const day = item.date ?? ''; groups.set(day, [...(groups.get(day) ?? []), item]); });
  return <>{[...groups].map(([day, entries]) => <section key={day} className="af-agenda-selection-group">
    {showDayHeading && <h3>{day ? format.format(new Date(day + 'T00:00:00Z')) : labels.day}</h3>}
    <ul className="af-agenda-selection-list">{entries.map(item => <li className="af-agenda-selection-row" key={agendaSelectionKey(item)}>
      <div><strong>{item.name}</strong><small className="af-agenda-stage">{item.stage ?? labels.stage}</small>
        {item.cancelled ? <strong>{labels.cancelled}</strong> : item.link ? <><small className="af-agenda-time">{item.link.start}–{item.link.end} · {labels.previous}</small></> : <small className="af-agenda-time">{labels.time}</small>}
        {item.unavailable && !item.cancelled && <small>{labels.unavailable}</small>}
        <a href={item.cancelled ?? item.url} target="_blank" rel="noopener noreferrer">{labels.official}</a>
        {!item.cancelled && !!reviews.get(agendaSelectionKey(item))?.length && <div className="af-agenda-review">
          <strong>{labels.choose}</strong>
          {reviews.get(agendaSelectionKey(item))!.map(candidate => <button key={candidate.act.id} type="button" className="af-agenda-toggle"
            onClick={() => linkAgendaSelection(item, linkFor(candidate, true))}>
            <span>{candidate.act.band} · {format.format(new Date(candidate.day + 'T00:00:00Z'))} · {candidate.act.start}–{candidate.act.end} · {candidate.act.stage}
              {!candidate.verified && <small>{labels.uncertain}</small>}</span>
          </button>)}
        </div>}
      </div>
      <button type="button" className="af-agenda-remove" aria-label={`${labels.remove}: ${item.name} · ${item.festival}`}
        title={labels.remove} onClick={() => removeAgendaAppearance(item)}><CalendarMinus size={20} aria-hidden="true" /></button>
    </li>)}</ul>
  </section>)}</>;
}
