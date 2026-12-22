import { CalendarMinus } from 'lucide-react';
import type { Language } from '../utils/translations';
import { agendaSelectionKey, removeAgendaAppearance } from '../services/agendaSelections';
import type { ResolvedSelection } from '../services/agendaSelections';
import { agendaLabels } from './AgendaAppearanceToggle';
import './AgendaSelection.css';

export function AgendaSelectionList({ items, language }: { items: readonly ResolvedSelection[]; language: Language }) {
  const labels = agendaLabels[language];
  const format = new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const groups = new Map<string, ResolvedSelection[]>();
  [...items].sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.name.localeCompare(b.name, language))
    .forEach(item => { const day = item.date ?? ''; groups.set(day, [...(groups.get(day) ?? []), item]); });
  return <>{[...groups].map(([day, entries]) => <section key={day} className="af-agenda-selection-group">
    <h3>{day ? format.format(new Date(day + 'T00:00:00Z')) : labels.day}</h3>
    <ul className="af-agenda-selection-list">{entries.map(item => <li className="af-agenda-selection-row" key={agendaSelectionKey(item)}>
      <div><strong>{item.name}</strong><small>{item.stage ?? labels.stage}</small><small>{labels.time}</small>
        {item.unavailable && <small>{labels.unavailable}</small>}
        <a href={item.url} target="_blank" rel="noopener noreferrer">{labels.official}</a>
      </div>
      <button type="button" className="af-agenda-remove" aria-label={`${labels.remove}: ${item.name} · ${item.festival}`}
        title={labels.remove} onClick={() => removeAgendaAppearance(item)}><CalendarMinus size={20} aria-hidden="true" /></button>
    </li>)}</ul>
  </section>)}</>;
}
