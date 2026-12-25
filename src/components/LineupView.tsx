import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CalendarCheck, CalendarPlus } from 'lucide-react';
import type { Act, FestivalDay, StageConfig } from '../data/festivalData';
import { t, type Language } from '../utils/translations';
import { ScheduledArtistArtwork } from './ScheduledArtistArtwork';
import { useScheduledArtistDirectory } from '../hooks/useScheduledArtistDirectory';
import { BandFollowToggle } from './BandFollowButton';
import { useFollowedBands } from '../services/bandFollowing';
import { agendaLabels } from './AgendaAppearanceToggle';
import './FestivalAgenda.css';

const agendaCopy = {
  es: ['Guardar actuación en Mi agenda', 'Quitar actuación de Mi agenda'],
  en: ['Save performance to My schedule', 'Remove performance from My schedule'],
  fr: ['Ajouter le concert à Mon agenda', 'Retirer le concert de Mon agenda'],
};

interface LineupViewProps {
  days: FestivalDay[];
  stages: StageConfig[];
  selectedDayId: string;
  onSelectDay: (dayId: string) => void;
  onSelectAct: (act: Act) => void;
  favorites: string[];
  onToggleFavorite: (id: string, event?: React.MouseEvent) => void;
  onBackToHome: () => void;
  festivalName: string;
  editionId?: string;
  language: Language;
  agendaMode?: boolean;
  personal?: boolean;
  onChangePersonal?: (personal: boolean) => void;
  onOpenTimetable?: () => void;
}

export const LineupView: React.FC<LineupViewProps> = ({
  days,
  stages,
  selectedDayId,
  onSelectDay,
  onSelectAct,
  favorites,
  onToggleFavorite,
  onBackToHome,
  festivalName,
  editionId,
  language,
  agendaMode = false,
  personal = false,
  onChangePersonal,
  onOpenTimetable,
}) => {
  const [selectedStage, setSelectedStage] = useState('ALL');
  const directory = useScheduledArtistDirectory();
  const saved = useFollowedBands();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const selectedDay = days.find((day) => day.id === selectedDayId) || days[0];

  const availableStages = useMemo(() => {
    if (!selectedDay) return [];
    const stageNames = new Set(selectedDay.acts.map((act) => act.stage));
    return stages
      .filter((stage) => stageNames.has(stage.name))
      .sort((a, b) => a.order - b.order);
  }, [selectedDay, stages]);

  const visibleActs = useMemo(() => {
    if (!selectedDay) return [];
    return selectedDay.acts
      .filter((act) => selectedStage === 'ALL' || act.stage === selectedStage)
      .filter((act) => !agendaMode || !personal || favorites.includes(act.id))
      .sort((a, b) => a.startMinutes - b.startMinutes || a.stage.localeCompare(b.stage));
  }, [selectedDay, selectedStage, agendaMode, personal, favorites]);

  useEffect(() => {
    if (selectedStage !== 'ALL' && !availableStages.some((stage) => stage.name === selectedStage)) {
      setSelectedStage('ALL');
    }
  }, [availableStages, selectedStage]);

  const allLabel = language === 'en' ? 'ALL' : language === 'fr' ? 'TOUS' : 'TODOS';

  const handleDayChange = (dayId: string) => {
    setSelectedStage('ALL');
    onSelectDay(dayId);
    requestAnimationFrame(() => {
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    });
  };

  return (
    <div ref={scrollContainerRef} className={`app-container animate-fade-in lineup-view${agendaMode ? ' af-festival-agenda' : ''}`}>
      <div className="lineup-sticky-shell">
        <header className="lineup-header">
          <button onClick={onBackToHome} aria-label="Volver al inicio" className="lineup-back btn-interactive">
            <ArrowLeft size={20} />
          </button>
          <div className="lineup-heading">
            <h1>{agendaMode ? t(language, 'tabAgenda') : 'LINE-UP'}</h1>
            <span>{festivalName}</span>
          </div>
          <div className="lineup-header-spacer" />
        </header>

        {agendaMode && onChangePersonal && <div className="af-pillar-tabs af-agenda-edition-tabs">
          <button type="button" aria-pressed={personal} onClick={() => onChangePersonal(true)}>{agendaLabels[language].selected}</button>
          <button type="button" aria-pressed={!personal} onClick={() => onChangePersonal(false)}>{agendaLabels[language].complete}</button>
        </div>}

        <nav className="lineup-day-tabs" aria-label="Filtrar por día">
          {days.map((day) => {
            const active = day.id === selectedDay?.id;
            return (
              <button
                key={day.id}
                onClick={() => handleDayChange(day.id)}
                className={active ? 'active' : ''}
                aria-pressed={active}
              >
                <strong>{agendaMode ? new Intl.DateTimeFormat(language, { weekday: 'long', timeZone: 'UTC' }).format(new Date(day.id + 'T00:00:00Z')) : day.weekdayEs || day.dayLabel}</strong>
                <span>{agendaMode ? new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(day.id + 'T00:00:00Z')) : day.dayLabel}</span>
              </button>
            );
          })}
        </nav>

        <nav className="lineup-stage-tabs" aria-label="Filtrar por escenario">
          <button
            onClick={() => setSelectedStage('ALL')}
            className={selectedStage === 'ALL' ? 'active' : ''}
            aria-pressed={selectedStage === 'ALL'}
          >
            {allLabel}
          </button>
          {availableStages.map((stage) => (
            <button
              key={stage.id}
              onClick={() => setSelectedStage(stage.name)}
              className={selectedStage === stage.name ? 'active' : ''}
              aria-pressed={selectedStage === stage.name}
            >
              {stage.name}
            </button>
          ))}
        </nav>
        {agendaMode && onOpenTimetable && <div className="af-agenda-programme-toolbar">
          <button type="button" className="af-agenda-view-change" onClick={onOpenTimetable}>
            {{ es: 'Vista de horarios', en: 'Timetable view', fr: 'Vue des horaires' }[language]}
          </button>
        </div>}
      </div>

      <main className="lineup-grid" aria-live="polite">
        {visibleActs.map((act) => {
          const isFavorite = favorites.includes(act.id);
          const record = directory?.findScheduled(act.band, act.bio?.spotifyUrl, editionId, act.id);
          const visibleName = record?.fields.displayName ?? act.band;
          const agendaLabel = `${agendaCopy[language][Number(isFavorite)]}: ${visibleName}`;
          return (
            <article key={act.id} className="lineup-card af-band-quick-card">
              <button
                type="button"
                className="lineup-card-open btn-interactive"
                onClick={() => onSelectAct(act)}
                aria-label={`${visibleName}, ${act.start}–${act.end}${selectedStage === 'ALL' ? `, ${act.stage}` : ''}`}
                aria-haspopup="dialog"
              >
                <span className="af-artist-card-media"><ScheduledArtistArtwork act={act} record={record} /></span>
                <span className="lineup-card-copy">
                  <strong>{visibleName}</strong>
                  {!agendaMode && <span>{new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(selectedDay.id + 'T00:00:00Z'))}</span>}
                  {agendaMode && <span>{act.start} · {act.end}</span>}
                  <span className="lineup-card-stage">{act.stage}</span>
                  {!agendaMode && <span>{act.start} · {act.end}</span>}
                </span>
              </button>
              {editionId && directory && <BandFollowToggle compact name={visibleName} directory={directory} language={language}
                artistId={record?.id} saved={saved} reference={{ kind: 'scheduled', editionId, name: act.band, actId: act.id }} />}
              <button
                type="button"
                className={`lineup-favorite${isFavorite ? ' active' : ''}`}
                onClick={(event) => onToggleFavorite(act.id, event)}
                aria-pressed={isFavorite}
                aria-label={agendaLabel} title={agendaLabel}
              >
                {agendaMode ? (isFavorite ? <CalendarCheck size={20} aria-hidden="true" /> : <CalendarPlus size={20} aria-hidden="true" />) : <img src="./icon.svg" alt="" aria-hidden="true" />}
              </button>
            </article>
          );
        })}
        {visibleActs.length === 0 && (
          <div className="lineup-empty">
            {language === 'en' ? 'No performances for this selection.' : language === 'fr' ? 'Aucun concert pour cette sélection.' : 'No hay actuaciones para esta selección.'}
          </div>
        )}
      </main>
    </div>
  );
};
