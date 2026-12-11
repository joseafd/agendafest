import { lazy, Suspense } from 'react';
import { ArrowRight, ChevronRight, Heart } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import type { CatalogEntry } from '../services/festivalCatalog';
import type { ResurrectionLineupWatch } from '../services/resurrectionLineup';
import { useFollowedBands } from '../services/bandFollowing';
import type { Language } from '../utils/translations';
import './MyBands.css';

const BandCollection = lazy(() => import('./BandCollection').then(module => ({ default: module.BandCollection })));
export type BandView = 'saved' | 'discover';
export interface MyBandsProps {
  editions: readonly FestivalEdition[];
  catalog?: readonly CatalogEntry[];
  resurrectionWatch?: ResurrectionLineupWatch;
  language: Language;
  today: string;
  view: BandView | null;
  onView: (view: BandView | null) => void;
  onSelectEdition: (id: string) => void;
}

export const collectionCopy = {
  es: { saved: 'Mis bandas', discover: 'Explorar bandas', all: 'Ver todas', empty: 'Sigue a tus bandas favoritas para ver aquí en qué festivales tocan.', loading: 'Cargando bandas…' },
  en: { saved: 'My artists', discover: 'Explore artists', all: 'View all', empty: 'Follow your favourite artists to see where they are playing.', loading: 'Loading artists…' },
  fr: { saved: 'Mes groupes', discover: 'Explorer les groupes', all: 'Tout afficher', empty: 'Suivez vos groupes favoris pour savoir dans quels festivals ils jouent.', loading: 'Chargement des groupes…' },
};

export function MyBandsSection(props: MyBandsProps) {
  const saved = useFollowedBands();
  const text = collectionCopy[props.language];
  if (props.view) return <Suspense fallback={<p role="status">{text.loading}</p>}>
    <BandCollection {...props} saved={saved} />
  </Suspense>;

  return <section className="af-my-bands" id="my-bands-section" aria-labelledby="af-my-bands-heading">
    <div className="af-my-bands-top">
      <h3 id="af-my-bands-heading" className="af-home-saved-heading">{text.saved}</h3>
      {!!saved.length && <button type="button" className="af-text-button af-home-section-more" onClick={() => props.onView('saved')}>
        {text.all}<ChevronRight size={17} aria-hidden="true" />
      </button>}
    </div>
    {!saved.length ? <div className="af-my-bands-empty">
      <Heart size={20} aria-hidden="true" />
      <p>{text.empty}</p>
      <button type="button" className="af-my-bands-text" onClick={() => props.onView('discover')}>
        {text.discover}<ArrowRight size={16} aria-hidden="true" />
      </button>
    </div> : <Suspense fallback={<p role="status">{text.loading}</p>}>
      <BandCollection {...props} saved={saved} />
    </Suspense>}
  </section>;
}
