import { useId, useState } from 'react';
import { AnnouncedBandList, formatProgrammeDay, initialBandListView } from './AnnouncedBandDetail';
import type { AnnouncedBand, BandListView } from './AnnouncedBandDetail';
import type { Language } from '../utils/translations';

const copy = {
  es: { title: 'Programación por días', pending: 'Horarios pendientes de publicación', day: 'Día', stage: 'Escenario', all: 'Todos los escenarios', unknown: 'Escenario pendiente', missing: (n: number) => `${n} ${n === 1 ? 'banda' : 'bandas'} aún sin día confirmado.` },
  en: { title: 'Programme by day', pending: 'Set times not yet published', day: 'Day', stage: 'Stage', all: 'All stages', unknown: 'Stage pending', missing: (n: number) => `${n} ${n === 1 ? 'artist' : 'artists'} without a confirmed day yet.` },
  fr: { title: 'Programme par jour', pending: 'Horaires non encore publiés', day: 'Jour', stage: 'Scène', all: 'Toutes les scènes', unknown: 'Scène à confirmer', missing: (n: number) => `${n} ${n === 1 ? 'artiste' : 'artistes'} sans jour confirmé.` },
};
const unknownStage = '__af_pending_stage';

export function PartialFestivalProgramme({ artists, festival, editionId, language }: {
  artists: readonly AnnouncedBand[]; festival: string; editionId: string; language: Language;
}) {
  const titleId = useId();
  const labels = copy[language];
  const dates = [...new Set(artists.flatMap(artist => artist.programme ? [artist.programme.date] : []))].sort();
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedStage, setSelectedStage] = useState('');
  const date = dates.includes(selectedDate) ? selectedDate : dates[0];
  const dayArtists = artists.filter(artist => artist.programme?.date === date && !!artist.programme);
  const stages = [...new Set(dayArtists.map(artist => artist.programme?.stage ?? unknownStage))]
    .sort((a, b) => a === unknownStage ? 1 : b === unknownStage ? -1 : a.localeCompare(b, language));
  const stage = stages.includes(selectedStage) ? selectedStage : '';
  const shown = stage ? dayArtists.filter(artist => (artist.programme?.stage ?? unknownStage) === stage) : dayArtists;
  const missing = artists.filter(artist => !artist.programme).length;
  return <section className="af-partial-programme" aria-labelledby={titleId}>
    <h2 id={titleId}>{labels.title}</h2>
    <p>{labels.pending}</p>
    <div className="af-partial-programme-filters">
      <label>{labels.day}
        <select value={date ?? ''} onChange={event => { setSelectedDate(event.target.value); setSelectedStage(''); }}>
          {dates.map(day => <option key={day} value={day}>{formatProgrammeDay(day, language)}</option>)}
        </select>
      </label>
      {stages.some(value => value !== unknownStage) && <label>{labels.stage}
        <select value={stage} onChange={event => setSelectedStage(event.target.value)}>
          <option value="">{labels.all}</option>
          {stages.map(value => <option key={value} value={value}>{value === unknownStage ? labels.unknown : value}</option>)}
        </select>
      </label>}
    </div>
    {!!missing && <p>{labels.missing(missing)}</p>}
    <AgendaBands key={JSON.stringify([date, stage])} artists={shown} festival={festival} editionId={editionId} language={language} />
  </section>;
}

function AgendaBands(props: { artists: readonly AnnouncedBand[]; festival: string; editionId: string; language: Language }) {
  // Default to a compact daily list; reuse the standard cards,
  // search, official artist detail and the existing (separate) band follows.
  const [view, setView] = useState<BandListView>({ ...initialBandListView, layout: 'list' });
  return <AnnouncedBandList {...props} view={view} onChangeView={setView} />;
}
