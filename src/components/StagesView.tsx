import React, { useRef, useEffect, useMemo } from 'react';
import type { Act, StageConfig } from '../data/festivalData';

import { ScheduledArtistArtwork } from './ScheduledArtistArtwork';
import { useScheduledArtistDirectory } from '../hooks/useScheduledArtistDirectory';
import { ScheduleAct } from './ScheduleAct';
import type { Language } from '../utils/translations';
import type { ScheduleConflict } from '../services/scheduleConflicts';

interface StagesViewProps {
  acts: Act[];
  stages: string[];
  favorites: string[];
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
  onSelectAct: (act: Act) => void;
  currentTimeMinutes: number;
  shouldShowLive: boolean;
  conflictActIds: Set<string>;
  language?: Language;
  conflicts?: ScheduleConflict[];
  dayStartHour: number;
  dayEndHour: number;
  editionStages: StageConfig[];
  editionId?: string;
}

export const StagesView: React.FC<StagesViewProps> = ({
  acts,
  stages,
  favorites,
  onToggleFavorite,
  onSelectAct,
  currentTimeMinutes,
  shouldShowLive,
  conflictActIds,
  language = "es",
  conflicts,
  dayStartHour,
  dayEndHour,
  editionStages,
  editionId,
}) => {
  const directory = useScheduledArtistDirectory();
  const photo = (act: Act) => (
    <span className="af-show-photo">
      <ScheduledArtistArtwork compact act={act}
        record={directory?.findScheduled(act.band, act.bio?.spotifyUrl, editionId, act.id)} />
    </span>
  );
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const TIMELINE_START_HOUR = dayStartHour;
  const TIMELINE_END_HOUR = dayEndHour < dayStartHour ? dayEndHour + 24 : dayEndHour;
  const TOTAL_HOURS = TIMELINE_END_HOUR - TIMELINE_START_HOUR;

  const pending = acts.filter(act => act.duration <= 0);
  const firstStart = Math.min(...acts.filter(act => act.duration > 0).map(a => a.startMinutes));
  // Auto-scroll to the first act of the day when day changes
  useEffect(() => {
    if (scrollContainerRef.current && Number.isFinite(firstStart)) {
      const scale = parseFloat(getComputedStyle(scrollContainerRef.current).getPropertyValue('--minute')) || 3.8;
      const scrollPos = Math.max(0, Math.floor(firstStart / 30) * 30 * scale - 24);
      scrollContainerRef.current.scrollLeft = scrollPos;
    }
  }, [firstStart]);

  // Generate half-hour marks for the header and vertical grid lines
  const hourMarks = useMemo(() => {
    const marks = [];
    const TOTAL_HALF_HOURS = TOTAL_HOURS * 2;
    for (let i = 0; i <= TOTAL_HALF_HOURS; i++) {
      const totalMinutes = i * 30;
      const adjustedHour = TIMELINE_START_HOUR + Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      const displayHour = adjustedHour >= 24 ? adjustedHour - 24 : adjustedHour;
      const timeStr = `${displayHour.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
      marks.push({
        timeStr,
        offset: totalMinutes,
        isHalfHour: minutes === 30,
      });
    }
    return marks;
  }, [TOTAL_HOURS, TIMELINE_START_HOUR]);

  // Filter acts belonging to visible stages
  const actsByStage = useMemo(() => {
    const actsMap: Record<string, Act[]> = {};
    stages.forEach((stage) => {
      actsMap[stage] = acts.filter((act) => act.duration > 0 && act.stage === stage);
    });
    return actsMap;
  }, [stages, acts]);

  return (
    <div className="af-timeline" ref={scrollContainerRef}>
      <div className="af-time-canvas" style={{ width: `calc(var(--stage) + ${TOTAL_HOURS * 60} * var(--minute))` }}>
        <div className="af-time-scale">
          <div className="af-stage-name">{{ es: 'Escenario', en: 'Stage', fr: 'Scène' }[language]}</div>
          {hourMarks.map(mark => <span key={mark.offset} data-half={mark.isHalfHour}
            style={{ left: `calc(var(--stage) + ${mark.offset} * var(--minute))` }}>{mark.timeStr}</span>)}
        </div>
        {shouldShowLive && currentTimeMinutes >= 0 && currentTimeMinutes < TOTAL_HOURS * 60 &&
          <div id="timeline-now-marker" style={{ left: `calc(var(--stage) + ${currentTimeMinutes} * var(--minute))` }} />}
        {stages.map(stage => (
          <div key={stage} className="af-stage-row">
            <div className="af-stage-name">
              <i style={{ background: editionStages.find(s => s.name === stage)?.color }} />{stage}
            </div>
            <div className="af-stage-track">
              {actsByStage[stage].map(act => (
                <ScheduleAct key={act.id} act={act} language={language} favorite={favorites.includes(act.id)}
                  conflict={conflictActIds.has(act.id)} conflicts={conflicts} now={currentTimeMinutes}
                  live={shouldShowLive} onToggleFavorite={onToggleFavorite} onSelectAct={onSelectAct}
                  style={{ left: `calc(${act.startMinutes} * var(--minute) + 2px)`, width: `calc(${act.duration} * var(--minute) - 4px)` }}>
                  {photo(act)}
                </ScheduleAct>
              ))}
            </div>
          </div>
        ))}
      </div>
      {pending.length > 0 && <section className="af-stage-pending">
        <h2>{{ es: 'Sin horario confirmado', en: 'Time to be confirmed', fr: 'Horaire à confirmer' }[language]}</h2>
        {pending.map(act => <ScheduleAct key={act.id} act={act} language={language} favorite={favorites.includes(act.id)}
          conflict={false} now={currentTimeMinutes} live={false} stageColor="#075e64"
          onToggleFavorite={onToggleFavorite} onSelectAct={onSelectAct}>
          {photo(act)}
        </ScheduleAct>)}
      </section>}
    </div>
  );
};
