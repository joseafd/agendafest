import React from 'react';
import { SlidersHorizontal, ArrowLeft } from 'lucide-react';
import type { FestivalDay } from '../data/festivalData';
import { t, getLocalizedDayLabel } from '../utils/translations';
import type { Language } from '../utils/translations';

interface HeaderProps {
  onAllDays?: () => void;
  children: React.ReactNode;
  days: FestivalDay[];
  selectedDayId: string;
  onSelectDay: (id: string) => void;
  onOpenFilters: () => void;
  hasActiveFilters: boolean;
  onGoHome: () => void;
  festivalName: string;
  language: Language;
}

export const Header: React.FC<HeaderProps> = ({
  onAllDays,
  children,
  days,
  selectedDayId,
  onSelectDay,
  onOpenFilters,
  hasActiveFilters,
  onGoHome,
  festivalName,
  language,
}) => {
  return (
    <header className="schedule-heading">
      <div className="lineup-header">
        <button className="lineup-back" onClick={onGoHome} aria-label={t(language, 'goHome')}><ArrowLeft size={20} /></button>
        <div className="lineup-heading">
          <h1>{t(language, 'tabAgenda')}</h1>
          <span>{festivalName}</span>
        </div>
        <button className="lineup-back" data-active={hasActiveFilters} onClick={onOpenFilters}
          aria-label={t(language, 'openFilters')}><SlidersHorizontal size={20} /></button>
      </div>
      {children}
      <nav className="lineup-day-tabs">
        {onAllDays && days.length > 1 && (
          <button type="button" aria-pressed={!selectedDayId} onClick={onAllDays}>
            {{ es: 'Todos', en: 'All', fr: 'Tous' }[language]}
          </button>
        )}
        {days.map(day => {
          const [name, number] = getLocalizedDayLabel(day.dayLabel, language).split(' ');
          return <button key={day.id} aria-pressed={day.id === selectedDayId} onClick={() => onSelectDay(day.id)}>
            {name.slice(0, 3)} {number}
          </button>;
        })}
      </nav>
    </header>
  );
};
