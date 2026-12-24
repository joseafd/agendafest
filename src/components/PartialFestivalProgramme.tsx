import { useId, useState } from 'react';
import { AnnouncedBandList, formatProgrammeDay, formatProgrammeStage, initialBandListView } from './AnnouncedBandDetail';
import type { AnnouncedBand, BandListView } from './AnnouncedBandDetail';
import type { Language } from '../utils/translations';
import './FestivalAgenda.css';

const copy = {
  es: { title: 'Programación por días', pending: 'Horarios pendientes de publicación', day: 'Día', pendingDay: 'Día pendiente', stage: 'Escenario', all: 'Todos los escenarios', unknown: 'Escenario pendiente', missing: (n: number) => `${n} ${n === 1 ? 'banda' : 'bandas'} aún sin día confirmado.` },
  en: { title: 'Programme by day', pending: 'Set times not yet published', day: 'Day', pendingDay: 'Day pending', stage: 'Stage', all: 'All stages', unknown: 'Stage pending', missing: (n: number) => `${n} ${n === 1 ? 'artist' : 'artists'} without a confirmed day yet.` },
  fr: { title: 'Programme par jour', pending: 'Horaires non encore publiés', day: 'Jour', pendingDay: 'Jour à confirmer', stage: 'Scène', all: 'Toutes les scènes', unknown: 'Scène à confirmer', missing: (n: number) => `${n} ${n === 1 ? 'artiste' : 'artistes'} sans jour confirmé.` },
};
const unknownDay = '__af_pending_day';
const unknownStage = '__af_pending_stage';

export function PartialFestivalProgramme({ artists, festival, editionId, language }: {
  artists: readonly AnnouncedBand[]; festival: string; editionId: string; language: Language;
}) {
  const titleId = useId();
  const labels = copy[language];
  const dates = [...new Set(artists.flatMap(artist => artist.programme ? [artist.programme.date] : []))].sort();
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedStage, setSelectedStage] = useState('');
  const missing = artists.filter(artist => !artist.programme).length;
  const date = dates.includes(selectedDate) || (missing > 0 && selectedDate === unknownDay) ? selectedDate : dates[0] ?? unknownDay;
  const dayArtists = artists.filter(artist => date === unknownDay ? !artist.programme : artist.programme?.date === date && !!artist.programme);
  const stages = [...new Set(dayArtists.map(artist => artist.programme?.stage ?? unknownStage))]
    .sort((a, b) => a === unknownStage ? 1 : b === unknownStage ? -1 : a.localeCompare(b, language));
  const stage = stages.includes(selectedStage) ? selectedStage : '';
  const shown = stage ? dayArtists.filter(artist => (artist.programme?.stage ?? unknownStage) === stage) : dayArtists;
  const chooseDay = (day: string) => { setSelectedDate(day); setSelectedStage(''); };
  const all = { es: 'Todos', en: 'All', fr: 'Tous' }[language];
  const weekday = new Intl.DateTimeFormat(language, { weekday: 'long', timeZone: 'UTC' });
  const dayMonth = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return <section className="af-partial-programme af-festival-agenda" aria-labelledby={titleId}>
    <h2 id={titleId} className="af-agenda-programme-note">{labels.title}</h2>
    <nav className="lineup-day-tabs" aria-label={labels.day}>
      {dates.map(day => {
        const instant = new Date(day + 'T00:00:00Z');
        return <button type="button" key={day} aria-label={formatProgrammeDay(day, language)} aria-pressed={date === day} onClick={() => chooseDay(day)}>
          <strong>{weekday.format(instant)}</strong><span>{dayMonth.format(instant)}</span>
        </button>;
      })}
      {missing > 0 && <button type="button" aria-pressed={date === unknownDay} onClick={() => chooseDay(unknownDay)}><strong>{labels.pendingDay}</strong></button>}
    </nav>
    <nav className="lineup-stage-tabs" aria-label={labels.stage}>
      <button type="button" aria-pressed={!stage} onClick={() => setSelectedStage('')}>{all}</button>
      {stages.filter(value => value !== unknownStage || stages.length > 1).map(value => <button type="button" key={value} aria-pressed={stage === value} onClick={() => setSelectedStage(value)}>
        {value === unknownStage ? labels.unknown : formatProgrammeStage(value)}
      </button>)}
    </nav>
    <p className="af-agenda-programme-note">{labels.pending}</p>
    {!!missing && <p className="af-agenda-programme-note">{labels.missing(missing)}</p>}
    <AgendaBands key={JSON.stringify([date, stage])} artists={shown} festival={festival} editionId={editionId} language={language} />
  </section>;
}

function AgendaBands(props: { artists: readonly AnnouncedBand[]; festival: string; editionId: string; language: Language }) {
  // Default to the standard photo grid; reuse the cards,
  // search, official artist detail and the existing (separate) band follows.
  const [view, setView] = useState<BandListView>(initialBandListView);
  return <AnnouncedBandList {...props} view={view} onChangeView={setView} programmeView />;
}
