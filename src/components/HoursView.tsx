import React from 'react';
import { Clock } from 'lucide-react';
import type { Act, StageConfig, FestivalDay } from '../data/festivalData';
import { ScheduledArtistArtwork } from './ScheduledArtistArtwork';
import { useScheduledArtistDirectory } from '../hooks/useScheduledArtistDirectory';

import { ScheduleAct } from './ScheduleAct';
import { getLocalizedDayLabel, type Language } from '../utils/translations';
import type { ScheduleConflict } from '../services/scheduleConflicts';

interface HoursViewProps {
  acts: Act[];
  favorites: string[];
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
  onSelectAct: (act: Act) => void;
  groupByDay?: boolean;
  liveDayId?: string;
  currentTimeMinutes: number;
  shouldShowLive: boolean;
  conflictActIds: Set<string>;
  language?: Language;
  conflicts?: ScheduleConflict[];
  dayStartHour: number;
  editionStages: StageConfig[];
  days: FestivalDay[];
  editionId?: string;
}

export const HoursView: React.FC<HoursViewProps> = ({
  acts,
  favorites,
  onToggleFavorite,
  onSelectAct,
  groupByDay, liveDayId,
  currentTimeMinutes,
  shouldShowLive,
  conflictActIds,
  language = "es",
  conflicts,
  editionStages,
  days,
  editionId,
}) => {
  const directory = useScheduledArtistDirectory();

  if (acts.length === 0) {
    return (
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-muted)',
          padding: '40px 20px',
          textAlign: 'center',
          gap: '12px',
        }}
      >
        <Clock size={48} strokeWidth={1.5} />
        <span style={{ fontSize: '1.1rem', fontWeight: '600' }}>{{ es: 'No hay actuaciones que coincidan con los filtros', en: 'No matching performances', fr: 'Aucun concert correspondant' }[language]}</span>
      </div>
    );
  }

  const pending = { es: 'Sin horario confirmado', en: 'Time to be confirmed', fr: 'Horaire à confirmer' }[language];
  const matches = new Set(acts.map(act => act.id));
  const groups = groupByDay
    ? days.map(day => ({
        id: day.id, label: getLocalizedDayLabel(day.dayLabel, language),
        items: day.acts.filter(act => matches.has(act.id)),
      }))
    : [{ id: 'day', label: '', items: acts }];

  return (
    <div className="af-hours">
      <div className="responsive-content">
        {groups.filter(group => group.items.length).map(group => (
          <section key={group.id}>
            {group.label && <h2>{group.label}</h2>}
            {[true, false].map(scheduled => {
              const items = group.items.filter(act => (act.duration > 0) === scheduled);
              if (!items.length) return null;
              return <React.Fragment key={String(scheduled)}>
                {!scheduled && <h2>{pending}</h2>}
                {items.sort((a,b) => a.startMinutes - b.startMinutes).map(act => (
                  <ScheduleAct key={act.id} act={act} language={language} favorite={favorites.includes(act.id)}
                    conflict={conflictActIds.has(act.id)} conflicts={conflicts} now={currentTimeMinutes}
                    live={shouldShowLive && (!groupByDay || liveDayId === group.id)} onToggleFavorite={onToggleFavorite} onSelectAct={onSelectAct}
                    stageColor={editionStages.find(s => s.name === act.stage)?.color || '#075e64'}>
                    <span className="af-show-photo">
                      <ScheduledArtistArtwork compact act={act} record={directory?.findScheduled(act.band, act.bio?.spotifyUrl, editionId, act.id)} />
                    </span>
                  </ScheduleAct>
                ))}
              </React.Fragment>;
            })}
          </section>
        ))}
      </div>
    </div>
  );
};
