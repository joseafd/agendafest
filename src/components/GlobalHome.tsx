import React, { useEffect, useState, useRef, useMemo } from 'react';
import { HomeHeader } from './HomeHeader';
import { FestivalExplorer } from './FestivalExplorer';
import { MyFestivalsSection } from './MyFestivalsSection';
import { ContinueAgendaSection } from './ContinueAgendaSection';
import { UpcomingFestivalsSection } from './UpcomingFestivalsSection';
import { PreferredFestivalSection } from './PreferredFestivalSection';
import type { FestivalHomeDestination } from './PreferredFestivalSection';
import { PwaInstallModal } from './PwaInstallModal';
import { NewsView } from './NewsView';
import type { Language } from '../utils/translations';
import type { FestivalEdition } from '../data/festivalData';
import { FinishedFestivalsSection } from './FinishedFestivalsSection';
import { X, Calendar, Map, Newspaper, Info } from 'lucide-react';
import { storage } from '../services/storage';
import type { CatalogEntry } from '../services/festivalCatalog';
import './FestivalProgramme.css';

interface GlobalHomeProps {
  editions: FestivalEdition[];
  catalog?: CatalogEntry[];
  onSelectEdition: (id: string) => void;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
}

const followedKey = 'af_followed_festivals';
const preferredKey = 'af_preferred_festival';

function readFollowedFestivals(editions: FestivalEdition[]): string[] {
  const saved = storage.getJson<unknown>(followedKey, null);
  if (Array.isArray(saved)) return saved.filter(id => typeof id === 'string');

  const legacy = storage.getJson<unknown>('af_followed_editions', []);
  if (!Array.isArray(legacy)) return [];
  return [...new Set(editions.filter(edition => legacy.includes(edition.config.edicionId))
    .map(edition => edition.config.festivalId))];
}

const tabCopy = {
  es: ['Portada', 'Explorar', 'Tu festival'],
  en: ['Home', 'Explore', 'Your festival'],
  fr: ['Accueil', 'Explorer', 'Ton festival'],
};

export const GlobalHome: React.FC<GlobalHomeProps> = ({
  editions,
  catalog,
  onSelectEdition,
  language,
  onChangeLanguage,
}) => {
  const [isPwaOpen, setIsPwaOpen] = useState(false);
  const [isCreditsOpen, setIsCreditsOpen] = useState(false);
  const [isNewsOpen, setIsNewsOpen] = useState(false);
  const [activeSelectorModal, setActiveSelectorModal] = useState<'agenda' | 'map' | 'news' | 'finished' | 'myFestivals' | 'upcoming' | null>(null);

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
  const [preferredFestival, setPreferredFestival] = useState(() => storage.getString(preferredKey));
  const [explorerOpen, setExplorerOpen] = useState<boolean | null>(null);
  const followedEditions = useMemo(() => editions
    .filter(edition => followedFestivals.includes(edition.config.festivalId))
    .map(edition => edition.config.edicionId), [editions, followedFestivals]);

  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const finishedEditions = useMemo(() => {
    return editions
      .filter(ed => ed.config.endDate < todayStr)
      .sort((a, b) => b.config.endDate.localeCompare(a.config.endDate));
  }, [editions, todayStr]);

  const allMyEditions = useMemo(() => {
    return editions.filter((ed) => {
      const edId = ed.config.edicionId;
      const isFollowed = followedEditions.includes(edId);
      
      const favs = storage.getJson<unknown>(`af_${edId}_favorites`, []);
      const hasFavs = Array.isArray(favs) && favs.length > 0;
      return isFollowed || hasFavs;
    }).sort((a, b) => a.config.startDate.localeCompare(b.config.startDate));
  }, [editions, followedEditions]);

  const upcomingEditions = useMemo(() => {
    return editions
      .filter(ed => ed.config.endDate >= todayStr)
      .sort((a, b) => a.config.startDate.localeCompare(b.config.startDate));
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
      storage.setString(`af_${edId}_only_favorites`, 'true');
    } else if (destination !== 'overview') {
      storage.setString(`af_${edId}_open_${destination}`, 'true');
    }
    selectEdition(edId);
  };

  const handleToggleFollow = (edId: string) => {
    const edition = editions.find(item => item.config.edicionId === edId);
    if (!edition) return;
    const { festivalId } = edition.config;
    const following = followedFestivals.includes(festivalId);
    const updated = following ? followedFestivals.filter(id => id !== festivalId) : [...followedFestivals, festivalId];
    setExplorerOpen(showExplorer);
    setFollowedFestivals(updated);
    storage.setJson(followedKey, updated);
    if (following && preferredFestival === festivalId) {
      storage.remove(preferredKey);
      setPreferredFestival(null);
    } else if (!following && !preferredEdition && edition.config.endDate >= todayStr) {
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
      if (ed.config.endDate < todayStr) return false;
      const favs = storage.getJson<unknown>(`af_${ed.config.edicionId}_favorites`, []);
      return Array.isArray(favs) && favs.length > 0;
    });
  }, [editions, todayStr]);

  // Handle Quick Access - Mi Agenda click
  const handleOpenAgenda = () => {
    if (editionsWithFavs.length === 1) {
      const edId = editionsWithFavs[0].config.edicionId;
      storage.setString(`af_${edId}_open_agenda_favs`, 'true');
      storage.setString(`af_${edId}_only_favorites`, 'true');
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
      storage.setString(`af_${edId}_only_favorites`, 'true');
    } else if (action === 'map') {
      storage.setString(`af_${edId}_open_map`, 'true');
    } else if (action === 'news') {
      storage.setString(`af_${edId}_open_news`, 'true');
    }

    selectEdition(edId);
  };

  const [navigationLabel, exploreLabel, personalLabel] = tabCopy[language];
  const preferredHasAgenda = preferredEdition ? editionsWithFavs.includes(preferredEdition) : false;

  return (
    <div className={`af-home-page af-programme-home${preferredEdition ? '' : ' af-home--discovery'} animate-fade-in`}>
      <div className="responsive-content af-home-content">
        {/* 1. Cabecera principal */}
        <HomeHeader
          language={language}
          onChangeLanguage={onChangeLanguage}
          onOpenPwaGuide={() => setIsPwaOpen(true)}
          onScrollToSection={handleScrollToSection}
          onFocusSearch={handleFocusSearch}
          onOpenQuickAgenda={handleOpenAgenda}
          onOpenLastNews={handleOpenNews}
          onOpenCredits={() => setIsCreditsOpen(true)}
        />

        {preferredEdition && (
          <>
            <nav className="af-programme-nav" aria-label={navigationLabel}>
              <button type="button" onClick={() => setExplorerOpen(true)} aria-controls="festival-explorer"
                aria-current={showExplorer ? 'page' : undefined}>{exploreLabel}</button>
              <button type="button" onClick={() => setExplorerOpen(false)} aria-controls="af-preferred-festival"
                aria-current={!showExplorer ? 'page' : undefined}>{personalLabel}</button>
            </nav>
            <PreferredFestivalSection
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

        <FestivalExplorer
          editions={editions}
          catalogEntries={catalog}
          language={language}
          today={todayStr}
          open={showExplorer}
          searchRef={searchRef}
          followedEditions={followedEditions}
          onSelectEdition={selectEdition}
          onToggleFollow={handleToggleFollow}
          spotlight={!preferredEdition && (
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

        {editionsWithFavs.length > 0 && (
          <ContinueAgendaSection
            editions={editions}
            language={language}
            onSelectEdition={selectEdition}
            onScrollToMyFestivals={() => handleScrollToSection('my-festivals-section')}
          />
        )}

        <MyFestivalsSection
          editions={editions}
          language={language}
          onSelectEdition={selectEdition}
          onScrollToUpcoming={handleFocusSearch}
          onShowAll={() => setActiveSelectorModal('myFestivals')}
          followedEditions={followedEditions}
          onToggleFollow={handleToggleFollow}
        />

        <FinishedFestivalsSection
          editions={editions}
          language={language}
          onSelectEdition={selectEdition}
          followedEditions={followedEditions}
          onToggleFollow={handleToggleFollow}
          onOpenAllFinishedModal={() => setActiveSelectorModal('finished')}
        />
      </div>

      {/* PWA Install Modal Guide */}
      <PwaInstallModal
        isOpen={isPwaOpen}
        onClose={() => setIsPwaOpen(false)}
        festivalName="AgendaFest"
        language={language}
      />

      {/* Selector Modal (when multiple editions have favs or when selecting map/news without last opened) */}
      {activeSelectorModal && (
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
            aria-label={activeSelectorModal === 'upcoming'
              ? (language === 'es' ? 'Próximos festivales' : language === 'en' ? 'Upcoming Festivals' : 'Festivals à venir')
              : undefined}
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
                  : activeSelectorModal === 'finished'
                  ? (language === 'es' ? 'Festivales finalizados' : language === 'en' ? 'Past Festivals' : 'Festivals terminés')
                  : activeSelectorModal === 'myFestivals'
                  ? (language === 'es' ? 'Mis festivales favoritos' : language === 'en' ? 'My Favorite Festivals' : 'Mes festivals favoris')
                  : activeSelectorModal === 'upcoming'
                  ? (language === 'es' ? 'Próximos festivales' : language === 'en' ? 'Upcoming Festivals' : 'Festivals à venir')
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
                } else if (activeSelectorModal === 'finished') {
                  list = finishedEditions;
                } else if (activeSelectorModal === 'myFestivals') {
                  list = allMyEditions;
                } else if (activeSelectorModal === 'upcoming') {
                  list = upcomingEditions;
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
                    {activeSelectorModal === 'agenda' || activeSelectorModal === 'myFestivals' ? (
                      <Calendar size={16} color="#ff2a85" />
                    ) : activeSelectorModal === 'map' ? (
                      <Map size={16} color="#e67e22" />
                    ) : activeSelectorModal === 'finished' ? (
                      <Calendar size={16} color="#94a3b8" />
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
