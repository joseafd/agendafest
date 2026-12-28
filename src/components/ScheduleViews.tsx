import { ChartGantt, List, LayoutGrid } from 'lucide-react';
import type { Language } from '../utils/translations';
import './FestivalAgenda.css';

export type ScheduleMode = 'stages' | 'hours' | 'cards';

const icons = { stages: ChartGantt, hours: List, cards: LayoutGrid };

const labels = {
  es: { group: 'Vista de horarios', stages: 'Cronología', hours: 'Lista', cards: 'Tarjetas' },
  en: { group: 'Schedule view', stages: 'Timeline', hours: 'List', cards: 'Cards' },
  fr: { group: 'Vue des horaires', stages: 'Chronologie', hours: 'Liste', cards: 'Cartes' },
};

export function ScheduleViews({ language, mode, onChange }: {
  language: Language;
  mode: ScheduleMode;
  onChange: (mode: ScheduleMode) => void;
}) {
  const copy = labels[language];
  return (
    <div className="af-schedule-views" role="group" aria-label={copy.group}>
      {(['stages', 'hours', 'cards'] as const).map(value => {
        const Icon = icons[value];
        return (
          <button key={value} type="button" aria-label={copy[value]} title={copy[value]}
            aria-pressed={mode === value} onClick={() => onChange(value)}>
            <Icon size={22} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
