import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import type { FestivalEdition } from './data/festivalData';
import { storage } from './services/storage';
import type { Language } from './utils/translations';
import { FavoriteReminderManager } from './components/FavoriteReminderManager';
import { roadburnEdition } from './services/roadburnFeed';
import { resurrection2027 } from './data/resurrection2027';
import { catalogEdition, fetchFestivalCatalog, getInitialFestivalCatalog } from './services/festivalCatalog';

const RoadburnPreview = lazy(() => import('./components/RoadburnPreview').then(module => ({
  default: module.RoadburnPreview,
})));

const ResurrectionPreview = lazy(() => import('./components/ResurrectionPreview').then(module => ({
  default: module.ResurrectionPreview,
})));

const CatalogFestivalPreview = lazy(() => import('./components/CatalogFestivalPreview').then(module => ({
  default: module.CatalogFestivalPreview,
})));

const agendaFestDataPromise = import('./data/festivalData');
const globalHomePromise = import('./components/GlobalHome');

const GlobalHome = lazy(() => globalHomePromise.then((module) => ({
  default: module.GlobalHome,
})));

const FestivalDashboard = lazy(() => import('./components/FestivalDashboard').then((module) => ({
  default: module.FestivalDashboard,
})));

const LoadingScreen = () => (
  <div
    className="app-container"
    role="status"
    aria-live="polite"
    style={{
      display: 'grid',
      minHeight: '100dvh',
      placeItems: 'center',
      background: '#08090d',
      color: '#ffffff',
    }}
  >
    <div style={{ display: 'grid', justifyItems: 'center', gap: '14px' }}>
      <img src="./icon.svg" alt="" width="72" height="72" />
      <strong style={{ letterSpacing: '1.5px' }}>Cargando AgendaFest…</strong>
    </div>
  </div>
);

export default function App() {
  const [agendaFestData, setAgendaFestData] = useState<Record<string, FestivalEdition> | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [catalog, setCatalog] = useState(getInitialFestivalCatalog);
  const catalogEditions = useMemo(() => Object.fromEntries(catalog.map(entry => [entry.id, catalogEdition(entry)])), [catalog]);
  // Excel editions and the two earlier pilots retain priority over catalog-only previews.
  const allEditions = useMemo(() => ({ ...catalogEditions, ...agendaFestData }), [catalogEditions, agendaFestData]);
  // A normal launch or reload always starts on the global Home.
  // Explicit shared links can still select their target edition below.
  const [selectedEditionId, setSelectedEditionId] = useState<string | null>(null);

  const [language, setLanguage] = useState<Language>(() => {
    const storedLanguage = storage.getString('af_language');
    return storedLanguage === 'es' || storedLanguage === 'en' || storedLanguage === 'fr'
      ? storedLanguage
      : 'es';
  });

  useEffect(() => {
    if (selectedEditionId) {
      storage.setString('af_last_opened_edition', selectedEditionId);
    }
  }, [selectedEditionId]);

  useEffect(() => {
    // Remove the obsolete key left by previous versions of the application.
    storage.remove('af_selected_edition_id');
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    const controller = new AbortController();
    void fetchFestivalCatalog(controller.signal).then(editions => {
      if (!controller.signal.aborted) setCatalog(editions);
    }).catch(() => { /* Keep the last validated copy if the source is unavailable. */ });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    storage.setString('af_language', language);
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    let mounted = true;

    agendaFestDataPromise
      .then((module) => {
        if (mounted) setAgendaFestData({
          ...module.agendaFestData,
          [roadburnEdition.config.edicionId]: module.agendaFestData[roadburnEdition.config.edicionId] ?? roadburnEdition,
          [resurrection2027.config.edicionId]: module.agendaFestData[resurrection2027.config.edicionId] ?? resurrection2027,
        });
      })
      .catch(() => {
        if (mounted) setLoadError(true);
      });

    return () => {
      mounted = false;
    };
  }, []);

  // If a shared favorites link is loaded, default to the shared edition or first edition if none selected
  useEffect(() => {
    if (!agendaFestData) return;

    const params = new URLSearchParams(window.location.search);
    if (params.has('favs') && !selectedEditionId) {
      const editionParam = params.get('edition');
      if (editionParam && agendaFestData[editionParam]) {
        setSelectedEditionId(editionParam);
      } else {
        const firstEditionId = Object.keys(agendaFestData)[0];
        if (firstEditionId) {
          setSelectedEditionId(firstEditionId);
        }
      }
    }
  }, [agendaFestData, selectedEditionId]);

  if (loadError) {
    return (
      <div className="app-container" role="alert" style={{ padding: '32px', color: '#ffffff' }}>
        No se han podido cargar los datos. Comprueba tu conexión y vuelve a intentarlo.
      </div>
    );
  }

  if (!agendaFestData) {
    return <LoadingScreen />;
  }

  const editionsList = Object.values(allEditions);

  if (!selectedEditionId || !allEditions[selectedEditionId]) {
    return (
      <>
        <FavoriteReminderManager editions={editionsList} language={language} />
        <Suspense fallback={<LoadingScreen />}>
          <GlobalHome
            editions={editionsList}
            catalog={catalog}
            onSelectEdition={setSelectedEditionId}
            language={language}
            onChangeLanguage={setLanguage}
          />
        </Suspense>
      </>
    );
  }

  const selectedEdition = allEditions[selectedEditionId];
  const catalogEntry = !agendaFestData[selectedEditionId] && catalog.find(entry => entry.id === selectedEditionId);
  if (catalogEntry) {
    return (
      <>
        <FavoriteReminderManager editions={editionsList} language={language} />
        <Suspense fallback={<LoadingScreen />}>
          <CatalogFestivalPreview entry={catalogEntry} config={selectedEdition.config} language={language} onBack={() => setSelectedEditionId(null)} />
        </Suspense>
      </>
    );
  }

  const Preview = selectedEdition === roadburnEdition ? RoadburnPreview :
    selectedEdition === resurrection2027 ? ResurrectionPreview : null;
  if (Preview) {
    return (
      <>
        <FavoriteReminderManager editions={editionsList} language={language} />
        <Suspense fallback={<LoadingScreen />}>
          <Preview language={language} onBack={() => setSelectedEditionId(null)} />
        </Suspense>
      </>
    );
  }

  return (
    <>
      <FavoriteReminderManager editions={editionsList} language={language} />
      <Suspense fallback={<LoadingScreen />}>
        <FestivalDashboard
          key={selectedEditionId}
          editionId={selectedEditionId}
          edition={selectedEdition}
          onBackToSelector={() => setSelectedEditionId(null)}
          language={language}
          onChangeLanguage={setLanguage}
        />
      </Suspense>
    </>
  );
}
