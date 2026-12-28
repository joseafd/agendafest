import { useState } from 'react';
import { AnnouncedBandList, formatProgrammeDay, formatProgrammeStage } from './AnnouncedBandDetail';
import type { AnnouncedBand, AnnouncedLineup, BandListView } from './AnnouncedBandDetail';
import type { Language } from '../utils/translations';
import './FestivalAgenda.css';

const copy = {
  es: { title: 'Programación por días', day: 'Día', pendingDay: 'Día pendiente', stage: 'Escenario', all: 'Todos los escenarios', unknown: 'Escenario pendiente', missing: (n: number) => `${n} ${n === 1 ? 'banda' : 'bandas'} aún sin día confirmado.` },
  en: { title: 'Programme by day', day: 'Day', pendingDay: 'Day pending', stage: 'Stage', all: 'All stages', unknown: 'Stage pending', missing: (n: number) => `${n} ${n === 1 ? 'artist' : 'artists'} without a confirmed day yet.` },
  fr: { title: 'Programme par jour', day: 'Jour', pendingDay: 'Jour à confirmer', stage: 'Scène', all: 'Toutes les scènes', unknown: 'Scène à confirmer', missing: (n: number) => `${n} ${n === 1 ? 'artiste' : 'artistes'} sans jour confirmé.` },
};
const unknownDay = '__af_pending_day';
const unknownStage = '__af_pending_stage';

export function PartialFestivalProgramme({ artists, festival, editionId, language, ...list }: AnnouncedLineup & {
  view: BandListView; onChangeView: (next: BandListView) => void;
  artists: readonly AnnouncedBand[]; festival: string; editionId: string; language: Language;
}) {
  const labels = copy[language];
  const dates = [...new Set(artists.flatMap(artist => artist.programme ? [artist.programme.date] : []))].sort();
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedStage, setSelectedStage] = useState('');
  const missing = artists.filter(artist => !artist.programme).length;
  const date = dates.includes(selectedDate) || (missing > 0 && selectedDate === unknownDay) ? selectedDate : '';
  const dayArtists = !date ? artists : artists.filter(artist => date === unknownDay ? !artist.programme : artist.programme?.date === date && !!artist.programme);
  const stages = [...new Set(dayArtists.map(artist => artist.programme?.stage ?? unknownStage))]
    .sort((a, b) => a === unknownStage ? 1 : b === unknownStage ? -1 : a.localeCompare(b, language));
  const stage = stages.includes(selectedStage) ? selectedStage : '';
  const shown = stage ? dayArtists.filter(artist => (artist.programme?.stage ?? unknownStage) === stage) : dayArtists;
  const chooseDay = (day: string) => { setSelectedDate(day); setSelectedStage(''); };
  const all = { es: 'Todos', en: 'All', fr: 'Tous' }[language];
  const weekday = new Intl.DateTimeFormat(language, { weekday: 'long', timeZone: 'UTC' });
  const dayMonth = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return <section className="af-partial-programme af-festival-agenda" aria-label={labels.title}>
    {dates.length > 0 && <nav className="lineup-day-tabs" aria-label={labels.day}>
      <button type="button" aria-pressed={!date} onClick={() => chooseDay('')}><strong>{all}</strong></button>
      {dates.map(day => {
        const instant = new Date(day + 'T00:00:00Z');
        return <button type="button" key={day} aria-label={formatProgrammeDay(day, language)} aria-pressed={date === day} onClick={() => chooseDay(day)}>
          <strong>{weekday.format(instant)}</strong><span>{dayMonth.format(instant)}</span>
        </button>;
      })}
      {missing > 0 && <button type="button" aria-pressed={date === unknownDay} onClick={() => chooseDay(unknownDay)}><strong>{labels.pendingDay}</strong></button>}
    </nav>}
    {stages.length > 1 && <nav className="lineup-stage-tabs" aria-label={labels.stage}>
      <button type="button" aria-pressed={!stage} onClick={() => setSelectedStage('')}>{all}</button>
      {stages.filter(value => value !== unknownStage || stages.length > 1).map(value => <button type="button" key={value} aria-pressed={stage === value} onClick={() => setSelectedStage(value)}>
        {value === unknownStage ? labels.unknown : formatProgrammeStage(value)}
      </button>)}
    </nav>}
    {dates.length > 0 && !!missing && <p className="af-agenda-programme-note">{labels.missing(missing)}</p>}
    <AnnouncedBandList {...list} key={JSON.stringify([date, stage])} artists={shown} festival={festival} editionId={editionId} language={language} />
  </section>;
}
