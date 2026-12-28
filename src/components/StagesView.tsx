import React, { useRef, useEffect, useMemo } from 'react';
import type { Act, StageConfig } from '../data/festivalData';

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
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const MINUTE_WIDTH = 3.8;
  const HOUR_WIDTH = 60 * MINUTE_WIDTH;
  
  const TIMELINE_START_HOUR = dayStartHour;
  const TIMELINE_END_HOUR = dayEndHour < dayStartHour ? dayEndHour + 24 : dayEndHour;
  const TOTAL_HOURS = TIMELINE_END_HOUR - TIMELINE_START_HOUR;
  const TIMELINE_WIDTH = TOTAL_HOURS * HOUR_WIDTH;

  const pending = acts.filter(act => act.duration <= 0);
  const firstStart = Math.min(...acts.filter(act => act.duration > 0).map(a => a.startMinutes));
  // Auto-scroll to the first act of the day when day changes
  useEffect(() => {
    if (scrollContainerRef.current && Number.isFinite(firstStart)) {
      const scrollPos = Math.max(0, firstStart * MINUTE_WIDTH - 16);
      scrollContainerRef.current.scrollLeft = scrollPos;
    }
  }, [firstStart, MINUTE_WIDTH]);

  // Generate half-hour marks for the header and vertical grid lines
  const hourMarks = useMemo(() => {
    const marks = [];
    const HALF_HOUR_WIDTH = 30 * MINUTE_WIDTH;
    const TOTAL_HALF_HOURS = TOTAL_HOURS * 2;
    for (let i = 0; i <= TOTAL_HALF_HOURS; i++) {
      const totalMinutes = i * 30;
      const adjustedHour = TIMELINE_START_HOUR + Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      const displayHour = adjustedHour >= 24 ? adjustedHour - 24 : adjustedHour;
      const timeStr = `${displayHour.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
      marks.push({
        timeStr,
        offset: i * HALF_HOUR_WIDTH,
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
      <div className="af-time-canvas" style={{ width: TIMELINE_WIDTH + 88 }}>
        <div className="af-time-scale">
          <div className="af-stage-name">{{ es: 'Escenario', en: 'Stage', fr: 'Scène' }[language]}</div>
          {hourMarks.map(mark => <span key={mark.offset} data-half={mark.isHalfHour}
            style={{ left: 88 + mark.offset }}>{mark.timeStr}</span>)}
        </div>
        {shouldShowLive && currentTimeMinutes >= 0 && currentTimeMinutes < TOTAL_HOURS * 60 &&
          <div id="timeline-now-marker" style={{ left: 88 + currentTimeMinutes * MINUTE_WIDTH }} />}
        {stages.map(stage => (
          <div key={stage} className="af-stage-row">
            <div className="af-stage-name">
              <i style={{ background: editionStages.find(s => s.name === stage)?.color }} />{stage}
            </div>
            <div className="af-stage-track" style={{ backgroundSize: HOUR_WIDTH + 'px 100%' }}>
              {actsByStage[stage].map(act => (
                <ScheduleAct key={act.id} act={act} language={language} favorite={favorites.includes(act.id)}
                  conflict={conflictActIds.has(act.id)} conflicts={conflicts} now={currentTimeMinutes}
                  live={shouldShowLive} onToggleFavorite={onToggleFavorite} onSelectAct={onSelectAct}
                  style={{ left: act.startMinutes * MINUTE_WIDTH + 2, width: act.duration * MINUTE_WIDTH - 4 }} />
              ))}
            </div>
          </div>
        ))}
      </div>
      {pending.length > 0 && <section className="af-stage-pending">
        <h2>{{ es: 'Sin horario confirmado', en: 'Time to be confirmed', fr: 'Horaire à confirmer' }[language]}</h2>
        {pending.map(act => <ScheduleAct key={act.id} act={act} language={language} favorite={favorites.includes(act.id)}
          conflict={false} now={currentTimeMinutes} live={false} stageColor="#075e64"
          onToggleFavorite={onToggleFavorite} onSelectAct={onSelectAct} />)}
      </section>}
    </div>
  );
};
