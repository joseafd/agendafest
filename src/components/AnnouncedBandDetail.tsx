import { useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { Language } from '../utils/translations';
import { BandDetailExternalLink, BandDetailFrame } from './BandDetailFrame';

export interface AnnouncedBand {
  name: string;
  source: { type: 'artist' | 'announcement'; url: string };
}

const copy = {
  es: { schedule: 'Horario y escenario aún no disponibles en AgendaFest.', artist: 'Perfil oficial en el festival', announcement: 'Anuncio oficial del cartel' },
  en: { schedule: 'Set time and stage are not yet available in AgendaFest.', artist: 'Official festival profile', announcement: 'Official lineup announcement' },
  fr: { schedule: 'Horaire et scène pas encore disponibles dans AgendaFest.', artist: 'Fiche officielle du festival', announcement: 'Annonce officielle de la programmation' },
};

export function AnnouncedBandDetail({ band, festival, language, onClose }: {
  band: AnnouncedBand; festival: string; language: Language; onClose: () => void;
}) {
  const labels = copy[language];
  return (
    <BandDetailFrame name={band.name} festival={festival} language={language} onClose={onClose}>
      <p className="af-band-detail-note">{labels.schedule}</p>
      <BandDetailExternalLink href={band.source.url}>
        {labels[band.source.type]} <ArrowUpRight size={16} aria-hidden="true" />
      </BandDetailExternalLink>
    </BandDetailFrame>
  );
}

export function AnnouncedBandList({ artists, festival, language }: {
  artists: readonly AnnouncedBand[]; festival: string; language: Language;
}) {
  const [selected, setSelected] = useState<AnnouncedBand | null>(null);
  return (
    <>
      <ul className="af-announced-artists" role="list">
        {artists.map(artist => <li key={JSON.stringify([artist.name, artist.source.url])}>
          <button type="button" className="af-announced-band-button" aria-haspopup="dialog" onClick={() => setSelected(artist)}>
            {artist.name}<ArrowRight size={16} aria-hidden="true" />
          </button>
        </li>)}
      </ul>
      {selected && <AnnouncedBandDetail band={selected} festival={festival} language={language} onClose={() => setSelected(null)} />}
    </>
  );
}
