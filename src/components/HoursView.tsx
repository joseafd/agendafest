import React from 'react';
import { Clock } from 'lucide-react';
import type { Act, StageConfig, FestivalDay } from '../data/festivalData';
import { ScheduledArtistArtwork } from './ScheduledArtistArtwork';
import { useScheduledArtistDirectory } from '../hooks/useScheduledArtistDirectory';

import { ScheduleAct } from './ScheduleAct';
import type { Language } from '../utils/translations';
import type { ScheduleConflict } from '../services/scheduleConflicts';

interface HoursViewProps {
  acts: Act[];
  favorites: string[];
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
  onSelectAct: (act: Act) => void;
  showGlobalDayBadge?: boolean;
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
  showGlobalDayBadge = false,
  currentTimeMinutes,
  shouldShowLive,
  conflictActIds,
  language = "es",
  conflicts,
  dayStartHour,
  editionStages,
  days,
  editionId,
}) => {
  const directory = useScheduledArtistDirectory();

  const getDayLabelForActId = (actId: string): string => {
    const datePart = actId.substring(0, 10);
    const day = days.find(d => d.id === datePart);
    if (day) {
      // Return a short version of the day label, e.g. "Viernes 3"
      return day.dayLabel;
    }
    return '';
  };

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
        <span style={{ fontSize: '1.1rem', fontWeight: '600' }}>No hay actuaciones que coincidan con los filtros</span>
      </div>
    );
  }

  // Group acts by start hour (same day acts are grouped)
  const pending = { es: 'Sin horario confirmado', en: 'Time to be confirmed', fr: 'Horaire à confirmer' }[language];
  const hourBlocks: Record<string, Act[]> = {};
  acts.forEach((act) => {
    const startHour = act.start.split(':')[0];
    const groupKey = act.duration > 0 ? `${startHour}:00` : pending;
    if (!hourBlocks[groupKey]) {
      hourBlocks[groupKey] = [];
    }
    hourBlocks[groupKey].push(act);
  });

  // Sort hour keys chronologically
  const sortedHourKeys = Object.keys(hourBlocks).sort((a, b) => {
    if (a === pending || b === pending) return a === pending ? 1 : -1;
    const aHour = parseInt(a.split(':')[0]);
    const bHour = parseInt(b.split(':')[0]);
    const adjA = aHour < dayStartHour ? aHour + 24 : aHour;
    const adjB = bHour < dayStartHour ? bHour + 24 : bHour;
    return adjA - adjB;
  });

  return (
    <div className="af-hours">
      <div className="responsive-content">
        {sortedHourKeys.map(hour => (
          <section key={hour}>
            {hour === pending && <h2>{hour}</h2>}
            {hourBlocks[hour].sort((a,b) => a.startMinutes - b.startMinutes).map(act => (
              <ScheduleAct key={act.id} act={act} language={language} favorite={favorites.includes(act.id)}
                conflict={conflictActIds.has(act.id)} conflicts={conflicts} now={currentTimeMinutes}
                live={shouldShowLive} onToggleFavorite={onToggleFavorite} onSelectAct={onSelectAct}
                stageColor={editionStages.find(s => s.name === act.stage)?.color || '#075e64'}
                day={showGlobalDayBadge ? getDayLabelForActId(act.id) : undefined}>
                <span className="af-show-photo">
                  <ScheduledArtistArtwork compact act={act} record={directory?.findScheduled(act.band, act.bio?.spotifyUrl, editionId, act.id)} />
                </span>
              </ScheduleAct>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
};
