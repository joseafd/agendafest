import { ScheduleViews, type ScheduleMode } from './ScheduleViews';
import { getActStartTime, getActEndTime, venueTime } from '../services/favoriteReminders';
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Header } from './Header';
import { SearchBar } from './SearchBar';
import { HoursView } from './HoursView';
import { StagesView } from './StagesView';
import { BandDetailModal } from './BandDetailModal';
import { NewsView } from './NewsView';
import { LineupView } from './LineupView';
import { FavoriteConflictDialog } from './FavoriteConflictDialog';
import { FestivalPreviewLayout } from './FestivalPreviewLayout';
import type { FestivalSection } from './FestivalPreviewLayout';
import { useScheduledAgenda } from '../services/agendaSelections';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { Share2 } from 'lucide-react';
import type { Act, FestivalEdition } from '../data/festivalData';
import { artistCountries, artistOriginLabel, profileGenreLabels } from '../utils/artistLabels';
import { t, tFormat } from '../utils/translations';
import type { Language } from '../utils/translations';
import { storage } from '../services/storage';
import { platform } from '../services/platform';
import type { PlatformNotificationPermission } from '../services/platform';
import {
  findConflictsForCandidate,
  findFavoriteConflicts,
  getConflictingActIds,
} from '../services/scheduleConflicts';
import type { ScheduleConflict } from '../services/scheduleConflicts';

const countryValues = (value?: string) => artistCountries(value).map(item => item.code ?? item.label);

// Fetch the drawer with the timetable so filters remain available after going offline.
const FilterDrawer = React.lazy(() => import('./FilterDrawer').then(module => ({ default: module.FilterDrawer })));

interface FestivalDashboardProps {
  editionId: string;
  edition: FestivalEdition;
  onBackToSelector: () => void;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  editions?: readonly FestivalEdition[];
  onOpenEdition?: (id: string) => void;
}

export const FestivalDashboard: React.FC<FestivalDashboardProps> = ({
  editionId,
  edition,
  onBackToSelector,
  language,
  editions,
  onOpenEdition,
}) => {
  const edicionConfig = edition.config;
  const days = edition.days;

  const localNewsSorted = useMemo(() => {
    const parseDDMMYYYY = (dateStr: string): Date => {
      const [d, m, y] = dateStr.split('/').map(Number);
      return new Date(y, m - 1, d);
    };
    return [...(edition.noticias || [])].sort(
      (a, b) => parseDDMMYYYY(b.fecha).getTime() - parseDDMMYYYY(a.fecha).getTime()
    );
  }, [edition.noticias]);


  const defaultStages = useMemo(() => edition.stages.map(s => s.name), [edition.stages]);

  // Helper to determine the initial day based on current date-time and the Jornada schedule
  const getInitialDayId = useCallback((): string => {
    const now = new Date();
    if (!days || days.length === 0) {
      return edicionConfig.startDate;
    }

    for (let i = 0; i < days.length; i++) {
      const day = days[i];
      const nextDayDate = venueTime(day.id, String(edicionConfig.dayEndHour).padStart(2, '0') + ':00', edicionConfig.timezone, true);
      
      // If current time is before the end of this day's jornada, this is the active day!
      if (now < nextDayDate) {
        return day.id;
      }
    }

    return days[days.length - 1].id;
  }, [days, edicionConfig]);

  // 1. App Navigation State
  const [activeTab, setActiveTab] = useState<'home' | 'agenda' | 'lineup'>('home');
  const [overviewSection, setOverviewSection] = useState<FestivalSection>('cartel');

  // 2. Persistent State
  const [selectedDayId, setSelectedDayId] = useState<string>(getInitialDayId());
  const [viewMode, setPreferredView] = useState<ScheduleMode>('stages');
  const [favorites, setFavorites] = useScheduledAgenda(editionId);
  const [visibleStages, setVisibleStages] = useLocalStorage<string[]>(`af_${editionId}_visible_stages`, defaultStages);
  const [stagesOrder, setStagesOrder] = useLocalStorage<string[]>(`af_${editionId}_stages_order`, defaultStages);
  const [storedCountries, setSelectedCountries] = useLocalStorage<string[]>(`af_${editionId}_selected_countries`, []);
  const [storedGenres, setSelectedGenres] = useLocalStorage<string[]>(`af_${editionId}_selected_genres`, []);
  // Older saves can contain translated origins or a pair of styles in one string.
  const selectedCountries = useMemo(() => [...new Set(storedCountries.flatMap(countryValues))], [storedCountries]);
  const selectedGenres = useMemo(() => [...new Set(storedGenres.flatMap(profileGenreLabels))], [storedGenres]);
  const [favoriteRemindersEnabled, setFavoriteRemindersEnabled] = useLocalStorage<boolean>('af_favorite_reminders_enabled', false);

  // 3. UI & Notification State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = () => {
    setSearchOpen(false);
    setSearchGlobal(false);
    setSearchQuery('');
  };
  const [searchGlobal, setSearchGlobal] = useState<boolean>(false);
  const setViewMode = (mode: ScheduleMode) => {
    if (mode === 'stages') setSearchGlobal(false);
    setPreferredView(mode);
  };
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(false);
  const [selectedAct, setSelectedAct] = useState<Act | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<string[] | null>(null);
  const [visitCount, setVisitCount] = useState<number | null>(null);
  const [pendingFavoriteConflict, setPendingFavoriteConflict] = useState<{
    candidate: Act;
    conflicts: ScheduleConflict[];
  } | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<PlatformNotificationPermission>(
    platform.getNotificationPermission()
  );

  useEffect(() => {
    let active = true;

    const refresh = () => {
      if (!document.hidden) void platform.checkNotificationPermission().then(permission => {
        if (active) setNotificationPermission(permission);
      });
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [isFilterOpen]);

  // 4. Days list shortcut
  const currentDay = useMemo(() => {
    return days.find((day) => day.id === selectedDayId) || days[0];
  }, [days, selectedDayId]);

  // 5. URL query string import checker (runs on load)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('favs')) {
      const editionParam = params.get('edition');
      if (editionParam && editionParam !== editionId) {
        return;
      }
      
      const favsStr = params.get('favs');
      if (favsStr) {
        const sharedIds = favsStr.split(',').filter(id => id.trim() !== '');
        
        // Filter: only keep IDs that match a day from this festival
        const validIds = sharedIds.filter(id => {
          const datePart = id.substring(0, 10);
          return days.some(d => d.id === datePart);
        });

        if (validIds.length > 0) {
          setPendingImport(validIds);
        }
      }
    }
  }, [editionId, days]);

  // 5a. Global Home navigation routing check
  useEffect(() => {
    const openAgendaFavs = storage.getString(`af_${editionId}_open_agenda_favs`);
    if (openAgendaFavs === 'true') {
      storage.remove(`af_${editionId}_open_agenda_favs`);
      setActiveTab('agenda');
    }
    const openMap = storage.getString(`af_${editionId}_open_map`);
    if (openMap === 'true') {
      storage.remove(`af_${editionId}_open_map`);
      setOverviewSection('recinto');
    }
    const openNews = storage.getString(`af_${editionId}_open_news`);
    if (openNews === 'true') {
      storage.remove(`af_${editionId}_open_news`);
      setOverviewSection('novedades');
    }
    if (storage.getString(`af_${editionId}_open_lineup`) === 'true') {
      storage.remove(`af_${editionId}_open_lineup`);
      setActiveTab('lineup');
    }
  }, [editionId]);

  // 5b. Visitor Counter fetcher (CounterAPI.dev) & Title Updater
  useEffect(() => {
    // Dynamic document title
    document.title = `${edicionConfig.visibleName} - Agenda de Conciertos`;

    // Dynamic slug for counter API
    const slug = `joseafd_${edicionConfig.festivalId.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${edicionConfig.year}`;
    fetch(`https://api.counterapi.dev/v1/${slug}/page_views/up`)
      .then((res) => res.json())
      .then((data) => {
        if (data && typeof data.count === 'number') {
          setVisitCount(data.count);
        }
      })
      .catch((err) => {
        console.error('Error fetching visitor counter:', err);
      });
  }, [edicionConfig]);

  // 6. Current Festival Time Simulator Logic
  // Minute 0 of festival day starts at dayStartHour.
  const getFestivalMinutes = useCallback(() => {
    const now = new Date();
    let hours: number, minutes: number;
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: edicionConfig.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
      hours = Number(parts.find(part => part.type === 'hour')?.value);
      minutes = Number(parts.find(part => part.type === 'minute')?.value);
    } catch { return -1; }

    let displayHour = hours;
    if (hours < edicionConfig.dayEndHour) {
      displayHour = hours + 24; // Treat 01:00 as 25:00
    }

    if (displayHour >= edicionConfig.dayStartHour && displayHour < (24 + edicionConfig.dayEndHour)) {
      return (displayHour - edicionConfig.dayStartHour) * 60 + minutes;
    }
    return -1; // Outside active timeline hours
  }, [edicionConfig]);

  const [currentFestivalMinutes, setCurrentFestivalMinutes] = useState<number>(getFestivalMinutes());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentFestivalMinutes(getFestivalMinutes());
    }, 30000); // Update every 30 seconds
    return () => clearInterval(timer);
  }, [getFestivalMinutes]);

  // Real time used by live indicators and the next favorite band.
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 10000); // Update every 10 seconds
    return () => clearInterval(timer);
  }, []);

  const getActLocalizedDayNameAndHour = useCallback((act: Act, lang: Language): string => {
    const day = days.find(d => d.acts.some(candidate => candidate.id === act.id));
    if (!day) return act.start;
    
    const weekdayTranslations: Record<string, Record<Language, string>> = {
      'miercoles': { es: 'Miér', en: 'Wed', fr: 'Mer' },
      'jueves': { es: 'Jue', en: 'Thu', fr: 'Jeu' },
      'viernes': { es: 'Vie', en: 'Fri', fr: 'Ven' },
      'sabado': { es: 'Sáb', en: 'Sat', fr: 'Sam' },
      'domingo': { es: 'Dom', en: 'Sun', fr: 'Dim' },
      'miércoles': { es: 'Miér', en: 'Wed', fr: 'Mer' },
      'sábado': { es: 'Sáb', en: 'Sat', fr: 'Sam' },
    };

    const wKey = day.weekdayEs.toLowerCase();
    const shortWeekday = weekdayTranslations[wKey]?.[lang] || day.weekdayEs.substring(0, 3);
    return `${shortWeekday}, ${act.start}`;
  }, [days]);

  // useLocalStorage has persisted the preference before this effect runs.
  useEffect(() => {
    window.dispatchEvent(new Event('af:reminder-preference'));
  }, [favoriteRemindersEnabled]);

  const handleToggleFavoriteReminders = useCallback(async () => {
    if (favoriteRemindersEnabled) {
      setFavoriteRemindersEnabled(false);
      setToastMessage(
        language === 'en'
          ? 'Favorite reminders disabled'
          : language === 'fr'
            ? 'Rappels des favoris désactivés'
            : 'Avisos de Mi agenda desactivados'
      );
      setTimeout(() => setToastMessage(null), 2500);
      return;
    }

    const permission = await platform.requestNotificationPermission();
    setNotificationPermission(permission);

    if (permission === 'granted') {
      setFavoriteRemindersEnabled(true);
      setToastMessage(
        language === 'en'
          ? 'We will notify you 15 minutes before'
          : language === 'fr'
            ? 'Nous vous préviendrons 15 minutes avant'
            : 'Te avisaremos 15 minutos antes'
      );
    } else {
      setFavoriteRemindersEnabled(false);
      setToastMessage(
        permission === 'unsupported'
          ? (language === 'en' ? 'Notifications are not supported' : language === 'fr' ? 'Notifications non prises en charge' : 'Este dispositivo no admite notificaciones')
          : (language === 'en' ? 'Enable notifications in browser settings' : language === 'fr' ? 'Activez les notifications dans le navigateur' : 'Activa las notificaciones en los ajustes del navegador')
      );
    }

    setTimeout(() => setToastMessage(null), 3500);
  }, [favoriteRemindersEnabled, language, setFavoriteRemindersEnabled]);

  const nextFavoriteAct = useMemo(() => {
    if (favorites.length === 0 || !days) return null;
    
    const referenceTime = currentTime;
    const list: Array<{ act: Act; startTime: Date; endTime: Date; status: 'live' | 'upcoming'; minutesToStart: number; stageColor: string }> = [];
    
    days.forEach((day) => {
      day.acts.forEach((act) => {
        if (favorites.includes(act.id)) {
          const startTime = getActStartTime(act, edicionConfig.dayEndHour, edicionConfig.timezone, day.id);
          const endTime = getActEndTime(act, edicionConfig.dayEndHour, edicionConfig.timezone, day.id);
          
          if (referenceTime < endTime) {
            const isLive = referenceTime >= startTime;
            const status = isLive ? 'live' : 'upcoming';
            const minutesToStart = Math.round((startTime.getTime() - referenceTime.getTime()) / (60 * 1000));
            const stageObj = edition.stages.find(s => s.name === act.stage);
            const stageColor = stageObj ? stageObj.color : '#ffffff';
            
            list.push({
              act,
              startTime,
              endTime,
              status,
              minutesToStart,
              stageColor,
            });
          }
        }
      });
    });
    
    if (list.length === 0) return null;
    
    // Sort: live first, then chronologically
    list.sort((a, b) => {
      if (a.status === 'live' && b.status !== 'live') return -1;
      if (a.status !== 'live' && b.status === 'live') return 1;
      return a.startTime.getTime() - b.startTime.getTime();
    });
    
    return list[0];
  }, [days, favorites, currentTime, edicionConfig, edition.stages]);

  // Live indicators only make sense while the festival is taking place and
  // on the jornada that corresponds to the current time.
  const isFestivalPeriod = useMemo(() => {
    const now = new Date();
    if (!days || days.length === 0) return false;
    
    // Check if we are within the festival period (from startDate start hour to endDate end of last day's jornada)
    const firstDay = days[0];
    const startOfFestival = venueTime(firstDay.id, String(edicionConfig.dayStartHour).padStart(2, '0') + ':00', edicionConfig.timezone);
    
    const lastDay = days[days.length - 1];
    const endOfFestival = venueTime(lastDay.id, String(edicionConfig.dayEndHour).padStart(2, '0') + ':00', edicionConfig.timezone, true);
    
    return now >= startOfFestival && now <= endOfFestival;
  }, [days, edicionConfig, currentTime]);
  const shouldShowLive = isFestivalPeriod && selectedDayId === getInitialDayId();

  // Determine if the festival is completely over (passed Sunday morning of the last day's jornada)
  const isFestivalOver = useMemo(() => {
    const now = new Date();
    if (!days || days.length === 0) return false;
    const lastDay = days[days.length - 1];
    const endOfFestival = venueTime(lastDay.id, String(edicionConfig.dayEndHour).padStart(2, '0') + ':00', edicionConfig.timezone, true);
    return now > endOfFestival;
  }, [days, edicionConfig]);

  // 7. Favorite Timing Conflicts Detector
  const favoriteConflicts = useMemo(
    () => findFavoriteConflicts(days, favorites),
    [days, favorites],
  );
  const conflictActIds = useMemo(
    () => getConflictingActIds(favoriteConflicts),
    [favoriteConflicts],
  );

  // 8. Share Favorites Handler
  const handleShareFavorites = () => {
    if (favorites.length === 0) {
      setToastMessage(t(language, 'toastNoFavsShare'));
      setTimeout(() => setToastMessage(null), 2500);
      return;
    }

    const baseUrl = window.location.origin + window.location.pathname;
    const shareUrl = `${baseUrl}?edition=${editionId}&favs=${encodeURIComponent(favorites.join(','))}`;

    platform.copyText(shareUrl)
      .then(() => {
        setToastMessage(t(language, 'toastShareSuccess'));
        setTimeout(() => setToastMessage(null), 2500);
      })
      .catch(() => {
        setToastMessage(t(language, 'toastShareError'));
        setTimeout(() => setToastMessage(null), 2500);
      });
  };



  // 10. Clear Favorites Handler
  const handleClearFavorites = () => {
    setFavorites([]);
    setToastMessage({ es: 'Se ha vaciado tu selección de esta edición', en: 'Selection cleared for this edition', fr: 'Sélection effacée pour cette édition' }[language]);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // 11. Locate Stage in Map Handler
  const handleLocateStage = (stageName: string) => {
    setOverviewSection('recinto');
    setActiveTab('home');
    setToastMessage(`📍 Escenario ${stageName} ubicado en el mapa`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // 12. Scroll to Current Time Handler
  const handleScrollToCurrentTime = () => {
    const activeDayId = getInitialDayId();

    const performScroll = () => {
      if (viewMode === 'hours') {
        const element = document.getElementById('act-playing-now');
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setToastMessage('⏳ Desplazado al concierto actual');
          setTimeout(() => setToastMessage(null), 2000);
        } else {
          setToastMessage('No hay ningún concierto activo en este momento');
          setTimeout(() => setToastMessage(null), 2500);
        }
      } else {
        const redLine = document.getElementById('timeline-now-marker');
        if (redLine) {
          redLine.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
          setToastMessage('⏳ Desplazado a la hora actual');
          setTimeout(() => setToastMessage(null), 2000);
        } else {
          setToastMessage('Fuera de horario de festival');
          setTimeout(() => setToastMessage(null), 2500);
        }
      }
    };

    if (searchOpen) closeSearch();
    if (searchOpen || selectedDayId !== activeDayId) {
      setSelectedDayId(activeDayId);
      setTimeout(performScroll, 120);
    } else {
      performScroll();
    }
  };

  const handleToggleFavorite = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();

    if (favorites.includes(id)) {
      setFavorites((current) => current.filter((favoriteId) => favoriteId !== id));
      return;
    }

    const candidate = days
      .flatMap((day) => day.acts)
      .find((act) => act.id === id);
    if (!candidate) return;

    const conflicts = findConflictsForCandidate(days, candidate, favorites);
    if (conflicts.length === 0) {
      setFavorites((current) => [...current, id]);
      return;
    }

    setPendingFavoriteConflict({ candidate, conflicts });
  };

  const handleSelectAct = (act: Act) => {
    setSelectedAct(act);
    setIsDetailOpen(true);
  };

  const handleSaveFilters = (
    newVisibleStages: string[],
    newStagesOrder: string[],
    newSelectedCountries: string[],
    newSelectedGenres: string[]
  ) => {
    setVisibleStages(newVisibleStages);
    setStagesOrder(newStagesOrder);
    setSelectedCountries(newSelectedCountries);
    setSelectedGenres(newSelectedGenres);
  };

  const hasActiveFilters = useMemo(() => {
    const isStagesModified = 
      visibleStages.length !== defaultStages.length ||
      stagesOrder.some((s, idx) => s !== defaultStages[idx]);
    return isStagesModified || selectedCountries.length > 0 || selectedGenres.length > 0;
  }, [visibleStages, stagesOrder, selectedCountries, selectedGenres, defaultStages]);

  const { allCountries, allGenres, tags } = useMemo(() => {
    const countries = new Set<string>();
    const genres = new Set<string>();
    const tags = new Map<Act, { origins: string[]; styles: string[]; originLabel: string }>();
    for (const day of days) for (const act of day.acts) {
      const origins = countryValues(act.bio?.country);
      const styles = profileGenreLabels(act.bio?.genre);
      origins.forEach(value => countries.add(value));
      styles.forEach(value => genres.add(value));
      tags.set(act, { origins, styles, originLabel: artistOriginLabel(act.bio?.country, language) });
    }
    const compare = new Intl.Collator(language, { sensitivity: 'base' }).compare;
    return {
      allCountries: [...countries].sort((a, b) => compare(artistOriginLabel(a, language), artistOriginLabel(b, language))),
      allGenres: [...genres].sort(compare),
      tags,
    };
  }, [days, language]);

  const filteredActs = useMemo(() => {
    const actsPool = searchGlobal ? days.flatMap(day => day.acts) : currentDay?.acts ?? [];
    const query = searchQuery.toLowerCase().trim();
    return actsPool.filter((act) => {
      const { origins, styles, originLabel } = tags.get(act)!;
      const matchSearch =
        act.band.toLowerCase().includes(query) ||
        (act.bio?.description?.toLowerCase().includes(query)) ||
        originLabel.toLowerCase().includes(query) || styles.some(style => style.includes(query)) ||
        (act.bio?.country?.toLowerCase().includes(query)) ||
        (act.bio?.genre?.toLowerCase().includes(query));
      
      const matchStage = visibleStages.includes(act.stage);
      
      const matchCountry = !selectedCountries.length || origins.some(value => selectedCountries.includes(value));
      const matchGenre = !selectedGenres.length || styles.some(value => selectedGenres.includes(value));

      return matchSearch && matchStage && matchCountry && matchGenre;
    });
  }, [currentDay, days, searchQuery, searchGlobal, visibleStages, selectedCountries, selectedGenres, tags]);

  const renderView = () => {
    if (searchGlobal || viewMode === 'hours' || (searchQuery.trim() && !filteredActs.length)) {
      return (
        <HoursView
          acts={filteredActs}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          onSelectAct={handleSelectAct}
          groupByDay={searchGlobal}
          liveDayId={searchGlobal ? getInitialDayId() : undefined}
          currentTimeMinutes={currentFestivalMinutes}
          shouldShowLive={searchGlobal ? isFestivalPeriod : shouldShowLive}
          language={language}
          conflicts={favoriteConflicts}
          conflictActIds={conflictActIds}
          dayStartHour={edicionConfig.dayStartHour}
          editionStages={edition.stages}
          days={days}
          editionId={edicionConfig.edicionId}
        />
      );
    } else {
      const orderedVisibleStages = stagesOrder.filter(stage => visibleStages.includes(stage));
      return (
        <StagesView
          editionId={edicionConfig.edicionId}
          acts={filteredActs}
          stages={orderedVisibleStages}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          onSelectAct={handleSelectAct}
          currentTimeMinutes={currentFestivalMinutes}
          shouldShowLive={shouldShowLive}
          language={language}
          conflicts={favoriteConflicts}
          conflictActIds={conflictActIds}
          dayStartHour={edicionConfig.dayStartHour}
          dayEndHour={edicionConfig.dayEndHour}
          editionStages={edition.stages}
        />
      );
    }
  };

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', overflow: activeTab === 'home' ? 'auto' : 'hidden', position: 'relative' }}>
      
      {activeTab === 'home' && (
        <FestivalPreviewLayout key={overviewSection} config={edicionConfig} language={language} onBack={onBackToSelector}
          editions={editions} onOpenEdition={onOpenEdition} initialSection={overviewSection}
          logo={edicionConfig.logo ? `./images/${edicionConfig.logo}` : undefined}
          country={edicionConfig.timezone === 'Europe/Madrid' ? new Intl.DisplayNames(language, { type: 'region' }).of('ES') : undefined}
          onOpenSection={section => {
            if (!days.length) return false;
            if (section === 'bandas') setActiveTab('lineup');
            else {
              setViewMode('stages');
              setActiveTab('agenda');
            }
            return true;
          }}
          savedNews={<NewsView embedded noticias={localNewsSorted}
            onBackToHome={() => setActiveTab('home')} festivalName={edicionConfig.visibleName} language={language} />}
          posterExtra={<>
            {isFestivalOver && <p className="af-edition-subtitle">{t(language, 'festivalFinished')}</p>}
            {nextFavoriteAct && <p className="af-edition-subtitle">
              <button type="button" className="af-text-button" onClick={() => handleSelectAct(nextFavoriteAct.act)}>
                <span className="af-artist-name-text">{nextFavoriteAct.act.band}</span> · {getActLocalizedDayNameAndHour(nextFavoriteAct.act, language)} · {nextFavoriteAct.act.stage}
              </button>
            </p>}
            {edicionConfig.aftermovieUrl && <p><a href={edicionConfig.aftermovieUrl} target="_blank" rel="noopener noreferrer">Aftermovie</a></p>}
            {visitCount !== null && <p className="af-edition-subtitle">{new Intl.NumberFormat(language).format(visitCount)} {language === 'es' ? 'visitas' : 'visits'}</p>}
          </>}
        />
      )}

      {/* VIEW 7: FESTIVAL LINE-UP */}
      {activeTab === 'lineup' && (
        <LineupView
          days={days}
          stages={edition.stages}
          selectedDayId={selectedDayId}
          onSelectDay={setSelectedDayId}
          onSelectAct={handleSelectAct}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          onBackToHome={() => setActiveTab('home')}
          festivalName={edicionConfig.visibleName}
          editionId={edicionConfig.edicionId}
          language={language}
        />
      )}

      {/* VIEW 4: AGENDA (SCHEDULER) */}
      {activeTab === 'agenda' && (
        <div className="app-container af-festival-agenda af-programme">
          <Header
            days={days}
            selectedDayId={searchGlobal ? '' : selectedDayId}
            onAllDays={searchOpen ? () => setSearchGlobal(true) : undefined}
            onSelectDay={id => { setSearchGlobal(false); setSelectedDayId(id); }}
            onOpenFilters={() => setIsFilterOpen(true)}
            hasActiveFilters={hasActiveFilters}
            onGoHome={() => { closeSearch(); setActiveTab('home'); }}
            festivalName={edicionConfig.visibleName}
            language={language}
          >
            <SearchBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              searchGlobal={searchGlobal}
              open={searchOpen}
              resultCount={filteredActs.length}
              onToggle={() => searchOpen ? closeSearch() : setSearchOpen(true)}
              onNow={handleScrollToCurrentTime}
              language={language}
            >
              <ScheduleViews language={language} mode={searchGlobal ? 'hours' : viewMode} onChange={setViewMode} />
            </SearchBar>
          </Header>

          <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' }}>
            {renderView()}
          </main>

        </div>
      )}

      {/* GLOBAL MODALS AND OVERLAYS */}
      {activeTab === 'agenda' && (
        <React.Suspense fallback={null}>
          <FilterDrawer
            edition={edition}
            selectedActs={favorites}
            isOpen={isFilterOpen}
            onClose={() => setIsFilterOpen(false)}
            visibleStages={visibleStages}
            stagesOrder={stagesOrder}
            selectedCountries={selectedCountries}
            selectedGenres={selectedGenres}
            allCountries={allCountries}
            allGenres={allGenres}
            stagesConfig={edition.stages}
            onSave={handleSaveFilters}
            defaultStages={defaultStages}
            onShare={handleShareFavorites}
            onClearFavorites={favorites.length ? handleClearFavorites : undefined}
            favoriteRemindersEnabled={favoriteRemindersEnabled}
            notificationPermission={notificationPermission}
            onToggleFavoriteReminders={handleToggleFavoriteReminders}
            language={language}
          />
        </React.Suspense>
      )}

      <BandDetailModal
        act={selectedAct}
        isOpen={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false);
          setSelectedAct(null);
        }}
        isFavorite={selectedAct ? favorites.includes(selectedAct.id) : false}
        onToggleFavorite={(id) => handleToggleFavorite(id)}
        conflictActIds={conflictActIds}
        favorites={favorites}
        onLocateStage={handleLocateStage}
        days={days}
        editionStages={edition.stages}
        editionId={edicionConfig.edicionId}
        festival={`${edicionConfig.festivalName} · ${edicionConfig.year}`}
        suspended={Boolean(pendingFavoriteConflict)}
        language={language}
      />

      {pendingFavoriteConflict && (
        <FavoriteConflictDialog
          editionId={edicionConfig.edicionId}
          candidate={pendingFavoriteConflict.candidate}
          conflicts={pendingFavoriteConflict.conflicts}
          language={language}
          onReplace={() => {
            const conflictingIds = new Set(
              pendingFavoriteConflict.conflicts.map(({ second }) => second.id)
            );
            setFavorites((current) => [
              ...current.filter((favoriteId) => !conflictingIds.has(favoriteId)),
              pendingFavoriteConflict.candidate.id,
            ]);
            setPendingFavoriteConflict(null);
          }}
          onKeepAll={() => {
            setFavorites((current) => [
              ...current,
              pendingFavoriteConflict.candidate.id,
            ]);
            setPendingFavoriteConflict(null);
          }}
          onCancel={() => setPendingFavoriteConflict(null)}
        />
      )}

      {toastMessage && (
        <div
          className="glass animate-fade-in"
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(13, 15, 20, 0.95)',
            border: '1px solid var(--accent-red)',
            color: '#ffffff',
            padding: '12px 24px',
            borderRadius: '12px',
            boxShadow: '0 8px 24px rgba(255, 0, 60, 0.25)',
            zIndex: 1000,
            fontSize: '0.9rem',
            fontWeight: '700',
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          {toastMessage}
        </div>
      )}

      {pendingImport && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1100,
            padding: '20px',
          }}
          className="animate-fade-in"
        >
          <div
            className="glass"
            style={{
              width: '100%',
              maxWidth: '320px',
              padding: '24px',
              borderRadius: '20px',
              border: '1px solid var(--border-color)',
              textAlign: 'center',
              boxShadow: '0 20px 40px rgba(0,0,0,0.6)',
            }}
          >
            <div style={{ color: 'var(--accent-red)', marginBottom: '14px' }}>
              <Share2 size={36} style={{ margin: '0 auto' }} />
            </div>
            <h2 className="font-metal" style={{ fontSize: '1.25rem', marginBottom: '8px' }}>
              {t(language, 'importTitle')}
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: '20px', lineHeight: 1.4 }}>
              {tFormat(language, 'importDesc', { count: pendingImport.length })}
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                onClick={() => {
                  setFavorites((prev) => Array.from(new Set([...prev, ...pendingImport])));
                  window.history.replaceState({}, document.title, window.location.pathname);
                  setPendingImport(null);
                  setToastMessage(t(language, 'toastMergeSuccess'));
                  setTimeout(() => setToastMessage(null), 2500);
                }}
                style={{
                  background: 'var(--accent-red)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '12px',
                  fontWeight: '800',
                  cursor: 'pointer',
                  boxShadow: '0 4px 10px rgba(255, 0, 60, 0.25)',
                }}
                className="btn-interactive"
              >
                {t(language, 'importMerge')}
              </button>
              
              <button
                onClick={() => {
                  setFavorites(pendingImport);
                  window.history.replaceState({}, document.title, window.location.pathname);
                  setPendingImport(null);
                  setToastMessage(t(language, 'toastReplaceSuccess'));
                  setTimeout(() => setToastMessage(null), 2500);
                }}
                style={{
                  background: 'rgba(255, 0, 60, 0.05)',
                  color: 'rgba(255, 255, 255, 0.65)',
                  border: '1px solid rgba(255, 0, 60, 0.3)',
                  borderRadius: '10px',
                  padding: '12px',
                  fontSize: '0.82rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
                className="btn-interactive"
              >
                {t(language, 'importReplace')}
              </button>

              <button
                onClick={() => {
                  window.history.replaceState({}, document.title, window.location.pathname);
                  setPendingImport(null);
                }}
                style={{
                  background: 'transparent',
                  color: 'var(--text-secondary)',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '10px',
                  fontWeight: '500',
                  cursor: 'pointer',
                }}
              >
                {t(language, 'importDiscard')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
