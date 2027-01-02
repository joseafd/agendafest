import { pendingFriend, takeFriendLink } from './services/pilotAccount';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { initialTimetable, cacheTimetable, applyTimetable } from './services/officialTimetable';
import type { FestivalEdition } from './data/festivalData';
import { storage } from './services/storage';
import type { Language } from './utils/translations';
import { AgendaReconciler } from './components/AgendaReconciler';
import { EditionBoundary } from './components/EditionBoundary';
import { FavoriteReminderManager } from './components/FavoriteReminderManager';
const offlineCatalogPromise = import('./services/offlineCatalog');
import { catalogEdition, fetchFestivalCatalog, getInitialFestivalCatalog, getInitialFestivalPosters } from './services/festivalCatalog';
import { FestivalPosterContext } from './data/festivalArtwork';
import { getInitialResurrectionWatch } from './services/resurrectionLineup';
import { AppShell } from './components/AppShell';
import type { Pillar } from './components/AppShell';
import { FestivalNewsContext, getInitialFestivalNews } from './services/festivalNews';

const MusicFriends = lazy(() => import('./components/MusicFriends').then(module => ({ default: module.MusicFriends })));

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
// Opt-in review snapshots are never requested by a production build.
const loadTestPilots = () => import.meta.env.DEV && typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('pilotos2027') === '1'
  ? import('./data/testPilots2027').then(module => module.testPilots2027)
  : Promise.resolve(null);
const globalHomePromise = import('./components/GlobalHome');

const GlobalHome = lazy(() => globalHomePromise.then((module) => ({
  default: module.GlobalHome,
})));

const FestivalDashboard = lazy(() => import('./components/FestivalDashboard').then((module) => ({
  default: module.FestivalDashboard,
})));

const LoadingScreen = ({ language }: { language: Language }) => (
  <div className="app-container af-app-loading" role="status" aria-live="polite">
    <div className="af-app-loading-content">
      <span className="af-app-loading-bolt" aria-hidden="true" />
      <strong>{language === 'es' ? 'Cargando AgendaFest…' : language === 'en' ? 'Loading AgendaFest…' : 'Chargement d’AgendaFest…'}</strong>
    </div>
  </div>
);

export default function App() {
  useEffect(()=>{
    async function replay(){
      const {meetingKey}=await import('./services/pilotAccount');
      if(!meetingKey())return;
      const {readMeetings,updateMeetings}=await import('./services/meetings');
      if(Object.keys(readMeetings().pending).length)await updateMeetings().catch(()=>{});
    }
    window.addEventListener('online',replay);
    return ()=>window.removeEventListener('online',replay);
  },[]);
  const [baseData, setAgendaFestData] = useState<Record<string, FestivalEdition> | null>(null);
  const [timetable,setTimetable] = useState(initialTimetable);
  const agendaFestData = useMemo(() => applyTimetable(baseData,timetable),[baseData,timetable]);
  const [loadError, setLoadError] = useState(false);
  const [offline, setOffline] = useState<Awaited<typeof offlineCatalogPromise> | null>(null);
  const [catalog, setCatalog] = useState(getInitialFestivalCatalog);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [posters, setPosters] = useState(getInitialFestivalPosters);
  const [resurrectionWatch, setResurrectionWatch] = useState(getInitialResurrectionWatch);
  const [testPilots, setTestPilots] = useState<Awaited<ReturnType<typeof loadTestPilots>>>(null);
  const reviewPosters = useMemo(() => testPilots
    ? new Map([...posters, ...Object.values(testPilots.media).map(({ poster }) => [poster.editionId, poster] as const)])
    : posters, [posters, testPilots]);
  const publishedCatalog = useMemo(() => offline ? offline.includeAnnouncements(offline.withOfflineEditions(catalog), agendaFestData) : catalog, [offline, catalog, agendaFestData]);
  const reviewCatalog = useMemo(() => testPilots
    ? [...publishedCatalog.filter(entry => !testPilots.catalog.some(pilot => pilot.id === entry.id)), ...testPilots.catalog]
    : publishedCatalog, [publishedCatalog, testPilots]);
  const [festivalNews, setFestivalNews] = useState(() => getInitialFestivalNews(catalog));
  const catalogEditions = useMemo(() => Object.fromEntries(reviewCatalog.map(entry => [entry.id, catalogEdition(entry)])), [reviewCatalog]);
  // Excel editions and the two earlier pilots retain priority over catalog-only previews.
  const allEditions = useMemo(() => ({ ...catalogEditions, ...agendaFestData }), [catalogEditions, agendaFestData]);
  // A normal launch or reload always starts on the global Home.
  // Explicit shared links can still select their target edition below.
  const [route, setRoute] = useState<{ section: Pillar; editionId: string | null }>(() => {
    if (pendingFriend() || window.history.state?.afReturnFriends===true) return {section:'friends',editionId:null};
    const retry = window.history.state?.afRetryEdition;
    return { section: 'home', editionId: typeof retry === 'string' ? retry : null };
  });
  const { section, editionId: selectedEditionId } = route;
  const routeRef = useRef(route);
  const sharedLinkHandled = useRef(false);
  const [invitationVersion,newInvitation]=useState(0);
  const historyReady = useRef(false);
  function updateRoute(next: typeof route, replace = false) {
    routeRef.current = next;
    setRoute(next);
    // History state is internal; existing edition/favorites links keep their URL.
    const state = { ...window.history.state, afRoute: next };
    if (replace) window.history.replaceState(state, '');
    else window.history.pushState(state, '');
  }
  function navigate(section: Pillar) {
    if (routeRef.current.section !== section || routeRef.current.editionId) updateRoute({ section, editionId: null });
  }
  function setSelectedEditionId(id: string | null) {
    const current = routeRef.current;
    if (id !== current.editionId) updateRoute({ section: current.section, editionId: id }, !id);
  }
  useEffect(() => {
    if (!historyReady.current) {
      const state = { ...window.history.state, afRoute: routeRef.current };
      delete state.afRetryEdition;
      delete state.afReturnFriends;
      window.history.replaceState(state, '');
      historyReady.current = true;
    }
    const onPop = (event: PopStateEvent) => {
      const restored = event.state?.afRoute;
      if (restored && ['home', 'festivals', 'bands', 'agenda', 'friends'].includes(restored.section) &&
        (restored.editionId === null || typeof restored.editionId === 'string')) {
        routeRef.current = restored;
        setRoute(restored);
      } else {
        const home = { section: 'home' as const, editionId: null };
        routeRef.current = home; setRoute(home);
      }
    };
    const onInvite=()=>{
      if(!location.hash.startsWith('#amigo=')||!takeFriendLink())return;
      sharedLinkHandled.current=true;
      updateRoute({section:'friends',editionId:null},true);
      newInvitation(v=>v+1);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange',onInvite);
    onInvite();
    return () => {
      window.removeEventListener('popstate',onPop);
      window.removeEventListener('hashchange',onInvite);
    };
  }, []);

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
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    void fetchFestivalCatalog(controller.signal, setPosters, setResurrectionWatch, setFestivalNews,
      value => setTimetable(cacheTimetable(value))).then(editions => {
      if (active && !controller.signal.aborted) {
        setCatalog(editions);
        setCatalogStatus('ready');
      }
    }).catch(() => {
      // Keep any already visible, validated lineup when the request fails.
      if (active) setCatalogStatus('error');
    }).finally(() => window.clearTimeout(timeout));
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [catalogAttempt]);

  useEffect(() => {
    let last = Date.now();
    const refresh = () => {
      if (document.hidden || !navigator.onLine || Date.now() - last < 60000) return;
      last = Date.now();
      setCatalogAttempt(n => n + 1);
    };
    const timer = window.setInterval(refresh, 60 * 60 * 1000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
    };
  }, []);

  useEffect(() => {
    storage.setString('af_language', language);
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    let mounted = true;

    Promise.all([agendaFestDataPromise, loadTestPilots(), offlineCatalogPromise])
      .then(([module, pilots, packaged]) => {
        if (!mounted) return;
        const {roadburnEdition,resurrection2027} = packaged;
        setOffline(packaged);
        setTestPilots(pilots);
        setAgendaFestData({
          ...module.agendaFestData,
          [roadburnEdition.config.edicionId]: module.agendaFestData[roadburnEdition.config.edicionId] ?? roadburnEdition,
          [resurrection2027.config.edicionId]: module.agendaFestData[resurrection2027.config.edicionId] ?? resurrection2027,
          ...pilots?.editions,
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
    if (!agendaFestData || sharedLinkHandled.current) return;
    sharedLinkHandled.current = true;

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

  const editionsList = useMemo(() => Object.values(allEditions), [allEditions]);

  if (loadError) {
    return (
      <div className="app-container" role="alert" style={{ padding: '32px', color: '#ffffff' }}>
        No se han podido cargar los datos. Comprueba tu conexión y vuelve a intentarlo.
      </div>
    );
  }

  if (!agendaFestData) {
    return <LoadingScreen language={language} />;
  }

  const showPage = (page: ReactNode) => (
    <FestivalNewsContext.Provider value={festivalNews}><FestivalPosterContext.Provider value={reviewPosters}>
      <AgendaReconciler catalog={publishedCatalog} editions={editionsList} watch={resurrectionWatch}>
      <FavoriteReminderManager editions={editionsList} language={language} />
      <AppShell language={language} active={page ? 'festivals' : section} onNavigate={navigate}>
        {testPilots && <p role="status" style={{ textAlign: "center" }}>{testPilots.label}</p>}
        <div className="af-shell-view" hidden={Boolean(page)}>
          <Suspense fallback={<LoadingScreen language={language} />}><GlobalHome key={invitationVersion} editions={editionsList} catalog={reviewCatalog} resurrectionWatch={resurrectionWatch} onSelectEdition={setSelectedEditionId}
            language={language} onChangeLanguage={setLanguage} section={section} onNavigate={navigate} active={!page} /></Suspense>
        </div>
        {page && <div className="af-shell-view af-shell-detail">
          <EditionBoundary key={selectedEditionId} language={language} onAgenda={() => updateRoute({section:'agenda', editionId:null}, true)}
            onRetry={() => {
              // React.lazy and the browser can both retain rejected imports until reload.
              window.history.replaceState({ ...window.history.state, afRetryEdition: selectedEditionId }, '');
              window.location.reload();
            }}>
            <Suspense fallback={<LoadingScreen language={language} />}><MusicFriends key={selectedEditionId} edition={selectedEditionId} festival={selectedEditionId?allEditions[selectedEditionId]:undefined}>{page}</MusicFriends></Suspense>
          </EditionBoundary>
        </div>}
      </AppShell>
      </AgendaReconciler>
    </FestivalPosterContext.Provider></FestivalNewsContext.Provider>
  );

  if (!selectedEditionId || !allEditions[selectedEditionId]) {
    return showPage(null);
  }

  const selectedEdition = allEditions[selectedEditionId];
  const catalogEntry = !agendaFestData[selectedEditionId] && reviewCatalog.find(entry => entry.id === selectedEditionId);
  if (catalogEntry) {
    return showPage(<CatalogFestivalPreview key={selectedEditionId} entry={catalogEntry} config={selectedEdition.config} language={language} reviewMedia={testPilots?.media[selectedEditionId]}
      catalogStatus={catalogStatus} onRetryCatalog={() => { setCatalogStatus('loading'); setCatalogAttempt(attempt => attempt + 1); }}
      editions={editionsList} onOpenEdition={setSelectedEditionId} onBack={() => setSelectedEditionId(null)} />);
  }

  if (selectedEdition === offline?.roadburnEdition) return showPage(<RoadburnPreview language={language} editions={editionsList}
    onOpenEdition={setSelectedEditionId} onBack={() => setSelectedEditionId(null)} />);
  if (selectedEdition === offline?.resurrection2027) return showPage(<ResurrectionPreview language={language}
    watch={resurrectionWatch} editions={editionsList} onOpenEdition={setSelectedEditionId} onBack={() => setSelectedEditionId(null)} />);

  return showPage(
    <FestivalDashboard key={selectedEditionId} editionId={selectedEditionId} edition={selectedEdition} editions={editionsList} onOpenEdition={setSelectedEditionId}
      onBackToSelector={() => setSelectedEditionId(null)} language={language} onChangeLanguage={setLanguage} />,
  );
}
