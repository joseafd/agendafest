import { dateOrder, hasEnded } from '../utils/editionDates';
import React, { useEffect, useState, useRef, useMemo } from 'react';
import type { Pillar } from './AppShell';
import { pillarCopy } from './AppShell';
import HomeNow from './HomeNow';
import { PersonalAgenda, PersonalFriends } from './PersonalPillars';
import { HomeHeader } from './HomeHeader';
import { FestivalExplorer } from './FestivalExplorer';
import { MyFestivalsSection } from './MyFestivalsSection';
import { ContinueAgendaSection } from './ContinueAgendaSection';
import { UpcomingFestivalsSection } from './UpcomingFestivalsSection';
import { FestivalPosterListDialog } from './FestivalPosterListDialog';
import { PreferredFestivalSection } from './PreferredFestivalSection';
import type { FestivalHomeDestination } from './PreferredFestivalSection';
import { PwaInstallModal } from './PwaInstallModal';
import { NewsView } from './NewsView';
import type { Language } from '../utils/translations';
import { t } from '../utils/translations';
import type { FestivalEdition } from '../data/festivalData';
import { MyBandsSection } from './MyBandsSection';
import type { BandView } from './MyBandsSection';
import { X, Calendar, Map, Newspaper, Info } from 'lucide-react';
import { storage } from '../services/storage';
import { useAnnouncedAgenda, hasEditionAgenda, readScheduledAgenda } from '../services/agendaSelections';
import { preferredFestivalKey as preferredKey, readFollowedFestivals, readFollowedEditionIds, toggleEditionFollow } from '../services/festivalFollowing';
import type { CatalogEntry } from '../services/festivalCatalog';
import type { ResurrectionLineupWatch } from '../services/resurrectionLineup';
import './FestivalProgramme.css';

const PersonalMigration = import.meta.env.DEV ? React.lazy(() => import('./PersonalMigration')) : null;

interface GlobalHomeProps {
  editions: FestivalEdition[];
  catalog?: CatalogEntry[];
  resurrectionWatch?: ResurrectionLineupWatch;
  onSelectEdition: (id: string) => void;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  section?: Pillar;
  onNavigate?: (section: Pillar) => void;
  active?: boolean;
}

const tabCopy = {
  es: ['Portada', 'Explorar', 'Tu festival'],
  en: ['Home', 'Explore', 'Your festival'],
  fr: ['Accueil', 'Explorer', 'Ton festival'],
};

export const GlobalHome: React.FC<GlobalHomeProps> = ({
  editions,
  catalog,
  resurrectionWatch,
  onSelectEdition,
  language,
  onChangeLanguage, section = 'home', onNavigate, active = true,
}) => {
  const [reviewOpen, setReviewOpen] = useState(false);
  const [isPwaOpen, setIsPwaOpen] = useState(false);
  const [isCreditsOpen, setIsCreditsOpen] = useState(false);
  const [isNewsOpen, setIsNewsOpen] = useState(false);
  const [activeSelectorModal, setActiveSelectorModal] = useState<'agenda' | 'map' | 'news' | 'myFestivals' | 'upcoming' | null>(null);
  const [bandView, setBandView] = useState<BandView | null>(null);
  const [festivalView, setFestivalView] = useState<'saved' | 'history' | 'discover'>('saved');
  const [libraryMounted, setLibraryMounted] = useState(false);
  const [agendaMounted, setAgendaMounted] = useState(false);
  const announcedAgenda = useAnnouncedAgenda();
  const [revision, setRevision] = useState(0);
  const scrollContainer = useRef<HTMLDivElement>(null);
  const scrollPositions = useRef<Partial<Record<Pillar, number>>>({});
  const isHome = section === 'home';
  const isFestivals = section === 'festivals';
  const isBands = section === 'bands';
  useEffect(() => { if (isBands) setLibraryMounted(true); if (section === 'agenda') setAgendaMounted(true); }, [isBands, section]);
  useEffect(() => {
    if (!active) return;
    setFollowedFestivals(readFollowedFestivals(editions));
    setFollowedEditions(readFollowedEditionIds(editions));
    setPreferredFestival(storage.getString(preferredKey));
    setRevision(value => value + 1);
  }, [active, editions]);
  useEffect(() => {
    const element = scrollContainer.current;
    if (active && element) element.scrollTop = scrollPositions.current[section] ?? 0;
  }, [section, active]);
  const changeSection = (next: Pillar) => {
    setActiveSelectorModal(null);
    onNavigate?.(next);
  };
  const openBands = (view: BandView | null) => {
    setBandView(view);
    if (onNavigate) changeSection(view ? 'bands' : 'home');
  };
  const exploreFestivals = () => {
    setFestivalView('discover');
    changeSection('festivals');
  };
  const savedLabel = { es: 'Seguidos', en: 'Following', fr: 'Suivis' }[language];

  const allGlobalNews = useMemo(() => {
    const parseDDMMYYYY = (dateStr: string): Date => {
      const [d, m, y] = dateStr.split('/').map(Number);
      return new Date(y, m - 1, d);
    };

    const newsList: any[] = [];
    editions.forEach((ed) => {
      if (ed.noticias && Array.isArray(ed.noticias)) {
        ed.noticias.forEach((item) => {
          newsList.push(item);
        });
      }
    });

    return newsList
      .sort((a, b) => parseDDMMYYYY(b.fecha).getTime() - parseDDMMYYYY(a.fecha).getTime())
      .slice(0, 5);
  }, [editions]);

  const [followedFestivals, setFollowedFestivals] = useState(() => readFollowedFestivals(editions));
  const [followedEditions, setFollowedEditions] = useState(() => readFollowedEditionIds(editions));
  const [preferredFestival, setPreferredFestival] = useState(() => storage.getString(preferredKey));
  const [explorerOpen, setExplorerOpen] = useState<boolean | null>(null);
  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const allMyEditions = useMemo(() => {
    return editions.filter((ed) => {
      const edId = ed.config.edicionId;
      const isFollowed = followedEditions.includes(edId);
      
      const favs = storage.getJson<unknown>(`af_${edId}_favorites`, []);
      const hasFavs = Array.isArray(favs) && favs.length > 0;
      return isFollowed || hasFavs;
    }).sort((a, b) => dateOrder(a.config, b.config));
  }, [editions, followedEditions, revision]);

  const upcomingEditions = useMemo(() => {
    return editions
      .filter(ed => !hasEnded(ed.config, todayStr))
      .sort((a, b) => dateOrder(a.config, b.config));
  }, [editions, todayStr]);

  const personalChoices = useMemo(() => {
    const remaining = new Set(followedFestivals);
    return upcomingEditions.filter(edition => remaining.delete(edition.config.festivalId));
  }, [followedFestivals, upcomingEditions]);
  const preferredEdition = personalChoices.find(edition => edition.config.festivalId === preferredFestival) ?? personalChoices[0];
  const showExplorer = !preferredEdition || (explorerOpen ?? false);

  const choosePreferredEdition = (edId: string) => {
    const edition = personalChoices.find(item => item.config.edicionId === edId);
    if (!edition) return;
    storage.setString(preferredKey, edition.config.festivalId);
    setPreferredFestival(edition.config.festivalId);
  };

  const selectEdition = (edId: string) => {
    const edition = upcomingEditions.find(item => item.config.edicionId === edId);
    if (edition && followedFestivals.includes(edition.config.festivalId)) {
      storage.setString(preferredKey, edition.config.festivalId);
      setPreferredFestival(edition.config.festivalId);
    }
    onSelectEdition(edId);
  };

  const openProgramme = (edId: string, destination: FestivalHomeDestination) => {
    if (destination === 'agenda') {
      storage.setString(`af_${edId}_open_agenda_favs`, 'true');
    }
    selectEdition(edId);
  };

  const handleToggleFollow = (edId: string) => {
    const edition = editions.find(item => item.config.edicionId === edId);
    if (!edition) return;
    const { festivalId } = edition.config;
    const following = followedFestivals.includes(festivalId);
    setFollowedEditions(toggleEditionFollow(edition.config, editions, todayStr));
    const updated = readFollowedFestivals(editions);
    setExplorerOpen(showExplorer);
    setFollowedFestivals(updated);
    if (hasEnded(edition.config, todayStr)) return;
    if (following && preferredFestival === festivalId) {
      setPreferredFestival(null);
    } else if (!following && !preferredEdition && !hasEnded(edition.config, todayStr)) {
      storage.setString(preferredKey, festivalId);
      setPreferredFestival(festivalId);
    }
  };

  const searchRef = useRef<HTMLInputElement>(null);
  const focusOnOpen = useRef(false);

  useEffect(() => {
    if (showExplorer && focusOnOpen.current && searchRef.current) {
      focusOnOpen.current = false;
      searchRef.current.focus();
      searchRef.current.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    }
  }, [showExplorer]);

  const handleFocusSearch = () => {
    if (showExplorer && searchRef.current) {
      searchRef.current.focus();
      searchRef.current.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    } else {
      focusOnOpen.current = true;
      setExplorerOpen(true);
    }
  };

  // Scroll to a specific section by element ID
  const handleScrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }
  };

  // Filter editions that have saved favorites AND are not yet finished
  const editionsWithFavs = useMemo(() => {
    return editions.filter((ed) => {
      // Excluir festivales ya finalizados
      if (hasEnded(ed.config, todayStr)) return false;
      const favs = readScheduledAgenda(ed.config.edicionId);
      return Array.isArray(favs) && favs.length > 0;
    });
  }, [editions, todayStr, revision, announcedAgenda]);

  // Handle Quick Access - Mi Agenda click
  const handleOpenAgenda = () => {
    if (onNavigate) { changeSection('agenda'); return; }
    if (editionsWithFavs.length === 1) {
      const edId = editionsWithFavs[0].config.edicionId;
      storage.setString(`af_${edId}_open_agenda_favs`, 'true');
      selectEdition(edId);
    } else if (editionsWithFavs.length > 1) {
      setActiveSelectorModal('agenda');
    } else {
      // No agendas created: scroll to selectors to choose a festival
      handleScrollToSection('my-festivals-section');
    }
  };


  // Handle Quick Access - Noticias click
  const handleOpenNews = () => {
    setIsNewsOpen(true);
  };

  const handleSelectEditionFromModal = (edId: string) => {
    const action = activeSelectorModal;
    setActiveSelectorModal(null);

    if (action === 'agenda') {
      storage.setString(`af_${edId}_open_agenda_favs`, 'true');
    } else if (action === 'map') {
      storage.setString(`af_${edId}_open_map`, 'true');
    } else if (action === 'news') {
      storage.setString(`af_${edId}_open_news`, 'true');
    }

    selectEdition(edId);
  };

  const [navigationLabel, exploreLabel, personalLabel] = tabCopy[language];
  const preferredHasAgenda = preferredEdition ? hasEditionAgenda(preferredEdition, announcedAgenda) : false;
  const posterList = activeSelectorModal === 'upcoming'
    ? { title: t(language, 'upcomingFestivals'), editions: upcomingEditions }
    : activeSelectorModal === 'myFestivals'
        ? { title: t(language, 'myFestivals'), editions: allMyEditions.filter(edition => !hasEnded(edition.config, todayStr)) }
        : null;

  const bands = <MyBandsSection editions={editions} catalog={catalog} resurrectionWatch={resurrectionWatch} language={language}
    today={todayStr} view={onNavigate ? null : bandView} onView={openBands} onSelectEdition={selectEdition} visible={active && isHome} />;
  if (!onNavigate && bandView) return bands;

  return (
    <div ref={scrollContainer} onScroll={event => { if (active) scrollPositions.current[section] = event.currentTarget.scrollTop; }} className={`af-home-page af-programme-home${isHome && !preferredEdition ? ' af-home--discovery' : ''} animate-fade-in`}>
      <div className="responsive-content af-home-content">
        {/* 1. Cabecera principal */}
        <HomeHeader
          language={language}
          onChangeLanguage={onChangeLanguage}
          onOpenPwaGuide={() => setIsPwaOpen(true)}
          onScrollToSection={onNavigate ? () => { setFestivalView('saved'); changeSection('festivals'); } : handleScrollToSection}
          onFocusSearch={onNavigate ? exploreFestivals : handleFocusSearch}
          onOpenBands={openBands}
          onOpenQuickAgenda={handleOpenAgenda}
          onOpenLastNews={handleOpenNews}
          onOpenCredits={() => setIsCreditsOpen(true)}
        />

        {isHome && active && <HomeNow editions={editions} language={language} followed={followedEditions}
          onOpen={(id,programme)=>programme?openProgramme(id,'agenda'):selectEdition(id)}/>}
        {isHome && preferredEdition && (
          <>
            <nav className="af-programme-nav" aria-label={navigationLabel}>
              <button type="button" onClick={() => setExplorerOpen(true)} aria-controls="festival-explorer"
                aria-current={showExplorer ? 'page' : undefined}>{exploreLabel}</button>
              <button type="button" onClick={() => setExplorerOpen(false)} aria-controls="af-preferred-festival"
                aria-current={!showExplorer ? 'page' : undefined}>{personalLabel}</button>
            </nav>
            <PreferredFestivalSection
              resurrectionWatch={resurrectionWatch}
              edition={preferredEdition}
              choices={personalChoices}
              catalogEntry={catalog?.find(entry => entry.id === preferredEdition.config.edicionId)}
              language={language}
              visible={!showExplorer}
              hasSavedAgenda={preferredHasAgenda}
              onChoose={choosePreferredEdition}
              onOpen={openProgramme}
              onUnfollow={() => handleToggleFollow(preferredEdition.config.edicionId)}
            />
          </>
        )}

        {isFestivals && <><h1 className="af-pillar-page-title">{pillarCopy[language].festivals[1]}</h1>
          <div className="af-pillar-tabs"><button type="button" aria-pressed={festivalView === 'saved'} onClick={() => setFestivalView('saved')}>{savedLabel}</button>
          <button type="button" aria-pressed={festivalView === 'history'} onClick={() => setFestivalView('history')}>{{ es: 'Histórico', en: 'Past', fr: 'Historique' }[language]}</button>
          <button type="button" aria-pressed={festivalView === 'discover'} onClick={() => setFestivalView('discover')}>{exploreLabel}</button></div></>}
        <FestivalExplorer
          editions={editions}
          catalogEntries={catalog}
          resurrectionWatch={resurrectionWatch}
          language={language}
          today={todayStr}
          open={active && ((isHome && showExplorer) || (isFestivals && festivalView === 'discover'))}
          searchRef={searchRef}
          followedEditions={followedEditions}
          onSelectEdition={selectEdition}
          onToggleFollow={handleToggleFollow}
          spotlight={isHome && !preferredEdition && (
            <UpcomingFestivalsSection
              editions={upcomingEditions}
              language={language}
              onSelectEdition={selectEdition}
              onShowAll={() => setActiveSelectorModal('upcoming')}
              followedEditions={followedEditions}
              onToggleFollow={handleToggleFollow}
            />
          )}
        />

        {isHome && active && editionsWithFavs.length > 0 && (
          <ContinueAgendaSection
            editions={editions}
            language={language}
            onSelectEdition={selectEdition}
            onScrollToMyFestivals={() => handleScrollToSection('my-festivals-section')}
          />
        )}

        {(isHome || (isFestivals && festivalView !== 'discover')) && <MyFestivalsSection
          editions={editions}
          language={language}
          onSelectEdition={selectEdition}
          onScrollToUpcoming={isFestivals ? exploreFestivals : handleFocusSearch}
          onShowAll={() => setActiveSelectorModal('myFestivals')}
          followedEditions={followedEditions}
          onToggleFollow={handleToggleFollow}
          standalone={isFestivals} history={isFestivals && festivalView === 'history'} revision={revision}
        />}

        {isHome && bands}
        {(libraryMounted || isBands) && <div hidden={!isBands}>
          <MyBandsSection editions={editions} catalog={catalog} resurrectionWatch={resurrectionWatch} language={language}
            today={todayStr} view={bandView ?? 'saved'} onView={openBands} onSelectEdition={selectEdition} embedded visible={active && isBands} />
        </div>}
        {(agendaMounted || section === 'agenda') && <div hidden={section !== 'agenda'}><PersonalAgenda active={active && section === 'agenda'} editions={editions} language={language} today={todayStr} catalog={catalog} resurrectionWatch={resurrectionWatch} onOpen={id => openProgramme(id, 'agenda')} onExplore={exploreFestivals} /></div>}
        {section === 'friends' && PersonalMigration && (reviewOpen
          ? <React.Suspense fallback={<p>Abriendo revisión…</p>}>
              <PersonalMigration close={() => setReviewOpen(false)} />
            </React.Suspense>
          : <button type="button" onClick={() => setReviewOpen(true)}>Probar sesiones y recuperación</button>)}
        {section === 'friends' && !reviewOpen && <PersonalFriends language={language} editions={editions} />}
      </div>

      {/* PWA Install Modal Guide */}
      <PwaInstallModal
        isOpen={isPwaOpen}
        onClose={() => setIsPwaOpen(false)}
        festivalName="AgendaFest"
        language={language}
      />

      {posterList && <FestivalPosterListDialog {...posterList} language={language}
        onSelect={handleSelectEditionFromModal} onDismiss={() => setActiveSelectorModal(null)} />}

      {/* Quick access selector, separate from poster browsing. */}
      {activeSelectorModal && !posterList && (
        <div
          onClick={() => setActiveSelectorModal(null)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(10, 11, 16, 0.85)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            animation: 'fadeIn 0.25s ease-out',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            style={{
              width: '100%',
              maxWidth: '360px',
              maxHeight: '85dvh',
              overflowY: 'auto',
              background: 'var(--af-surface)',
              border: '1px solid var(--af-border)',
              borderRadius: '20px',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ fontSize: '1.05rem', fontWeight: '800', color: 'var(--af-text)', margin: 0 }}>
                {activeSelectorModal === 'agenda'
                  ? (language === 'es' ? 'Selecciona una agenda' : language === 'en' ? 'Select a schedule' : 'Sélectionner un agenda')
                  : activeSelectorModal === 'map'
                  ? (language === 'es' ? 'Selecciona un mapa' : language === 'en' ? 'Select a map' : 'Sélectionner un plan')
                  : (language === 'es' ? 'Selecciona un festival' : language === 'en' ? 'Select a festival' : 'Sélectionner un festival')
                }
              </h4>
              <button
                onClick={() => setActiveSelectorModal(null)}
                aria-label={language === 'es' ? 'Cerrar' : language === 'en' ? 'Close' : 'Fermer'}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {/* Show matching editions */}
              {(() => {
                let list = editions;
                if (activeSelectorModal === 'agenda') {
                  list = editionsWithFavs;
                }
                return list.map((ed) => (
                  <button
                    key={ed.config.edicionId}
                    onClick={() => handleSelectEditionFromModal(ed.config.edicionId)}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      borderRadius: '12px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--af-surface-raised)',
                      color: 'var(--af-text)',
                      fontSize: '0.92rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                    }}
                    className="btn-interactive"
                  >
                    {activeSelectorModal === 'agenda' ? (
                      <Calendar size={16} color="#ff2a85" />
                    ) : activeSelectorModal === 'map' ? (
                      <Map size={16} color="#e67e22" />
                    ) : (
                      <Newspaper size={16} color="#2b8be3" />
                    )}
                    <span>{ed.config.visibleName}</span>
                  </button>
                ));
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Credits Modal (Neomorphic Glass Popup) */}
      {isCreditsOpen && (
        <div
          onClick={() => setIsCreditsOpen(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(10, 11, 16, 0.85)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            animation: 'fadeIn 0.25s ease-out',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '360px',
              background: '#0d0f14',
              border: '1px solid var(--border-color)',
              borderRadius: '20px',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
              position: 'relative',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Info size={18} color="#2b8be3" />
                <h4 style={{ fontSize: '1.1rem', fontWeight: '900', color: '#ffffff', margin: 0 }}>
                  {language === 'es' ? 'Créditos y Autoría' : language === 'en' ? 'Credits & Authorship' : 'Crédits & Auteurs'}
                </h4>
              </div>
              <button
                onClick={() => setIsCreditsOpen(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.4 }}>
              {language === 'es'
                ? 'AgendaFest es una aplicación web no oficial diseñada para facilitar la consulta de horarios y organización de agendas de conciertos en festivales.'
                : 'AgendaFest is an unofficial web application designed to help search schedules and organize concert agendas during music festivals.'}
            </p>

            <div
              style={{
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
                background: 'rgba(255, 255, 255, 0.01)',
                border: '1px solid var(--border-color)',
                padding: '10px 12px',
                borderRadius: '8px',
              }}
            >
              <strong>Desarrollado por:</strong> Joseafd<br />
              <strong>Versión:</strong> 1.5.0<br />
              <strong>Diseño:</strong> Neomorphic Glass UI
            </div>
          </div>
        </div>
      )}

      {isNewsOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999999 }}>
          <NewsView
            noticias={allGlobalNews}
            onBackToHome={() => setIsNewsOpen(false)}
            festivalName=""
            language={language}
          />
        </div>
      )}
    </div>
  );
};
