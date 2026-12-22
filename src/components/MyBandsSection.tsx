import { lazy, Suspense } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { HomeSavedEmpty } from './HomeSavedEmpty';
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
  embedded?: boolean;
  visible?: boolean;
}

export const collectionCopy = {
  es: { back: 'Volver a Inicio', saved: 'Mis bandas', discover: 'Explorar bandas', all: 'Ver todas', empty: 'Sigue a tus bandas favoritas para ver aquí en qué festivales tocan.', loading: 'Cargando bandas…' },
  en: { back: 'Back to Home', saved: 'My artists', discover: 'Explore artists', all: 'View all', empty: 'Follow your favourite artists to see where they are playing.', loading: 'Loading artists…' },
  fr: { back: 'Retour à l’accueil', saved: 'Mes groupes', discover: 'Explorer les groupes', all: 'Tout afficher', empty: 'Suivez vos groupes favoris pour savoir dans quels festivals ils jouent.', loading: 'Chargement des groupes…' },
};

export function MyBandsSection(props: MyBandsProps) {
  const saved = useFollowedBands();
  const text = collectionCopy[props.language];
  if (props.view) return <Suspense fallback={<main className="af-band-library af-home-page af-programme-home">
    <div className="responsive-content af-home-content">
      {!props.embedded && <button type="button" className="af-my-bands-text af-library-back" onClick={() => props.onView(null)}>
        <ArrowLeft size={18} aria-hidden="true" />{text.back}
      </button>}
      <h1>{props.embedded ? text.saved : props.view === 'discover' ? text.discover : text.saved}</h1>
      <p className="af-explorer-empty" role="status">{text.loading}</p>
    </div>
  </main>}>
    <BandCollection {...props} saved={saved} />
  </Suspense>;

  return <section className="af-my-bands" id="my-bands-section" aria-labelledby="af-my-bands-heading">
    <div className="af-my-bands-top">
      <h3 id="af-my-bands-heading" className="af-home-saved-heading">{text.saved}</h3>
      {!!saved.length && <button type="button" className="af-text-button af-home-section-more" onClick={() => props.onView('saved')}>
        {text.all}<ChevronRight size={17} aria-hidden="true" />
      </button>}
    </div>
    {!saved.length ? <HomeSavedEmpty message={text.empty} action={text.discover} onAction={() => props.onView('discover')} /> : <Suspense fallback={<p role="status">{text.loading}</p>}>
      <BandCollection {...props} saved={saved} />
    </Suspense>}
  </section>;
}
