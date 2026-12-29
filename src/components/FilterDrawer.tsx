import React, { useState, useEffect, useLayoutEffect } from 'react';
import { X, ArrowUp, ArrowDown, RefreshCw, Eye, EyeOff, ChevronDown, ChevronUp, Globe, Music, Bell } from 'lucide-react';
import { PushPreference } from './PushPreference';
import { pushConfigured, pushEnabled } from '../services/webPush';
import { CalendarReminders } from './CalendarReminders';
import { artistOriginLabel, displayArtistLabel } from '../utils/artistLabels';
import type { FestivalEdition, StageConfig } from '../data/festivalData';
import { t } from '../utils/translations';
import type { Language } from '../utils/translations';
import { createPortal } from 'react-dom';
import { platform, type PlatformNotificationPermission } from '../services/platform';

interface FilterDrawerProps {
  edition: FestivalEdition;
  selectedActs: readonly string[];
  isOpen: boolean;
  onClose: () => void;
  // Current values
  visibleStages: string[];
  stagesOrder: string[];
  selectedCountries: string[];
  selectedGenres: string[];
  // Options
  allCountries: string[];
  allGenres: string[];
  stagesConfig: StageConfig[];
  // Save callbacks
  onSave: (
    visibleStages: string[],
    stagesOrder: string[],
    selectedCountries: string[],
    selectedGenres: string[]
  ) => void;
  defaultStages: string[];
  onShare?: () => void;
  onClearFavorites?: () => void;
  favoriteRemindersEnabled: boolean;
  notificationPermission: PlatformNotificationPermission;
  onToggleFavoriteReminders: () => void;
  language: Language;
}

export const FilterDrawer: React.FC<FilterDrawerProps> = ({
  isOpen,
  edition,
  selectedActs,
  onClose,
  visibleStages: propVisibleStages,
  stagesOrder: propStagesOrder,
  selectedCountries,
  selectedGenres,
  allCountries,
  allGenres,
  stagesConfig,
  onSave,
  defaultStages,
  onShare,
  onClearFavorites,
  favoriteRemindersEnabled,
  notificationPermission,
  onToggleFavoriteReminders,
  language,
}) => {
  // Local state to manage changes before committing on "Guardar"
  const [localVisibleStages, setLocalVisibleStages] = useState<string[]>([]);
  const [localStagesOrder, setLocalStagesOrder] = useState<string[]>([]);
  const [localSelectedCountries, setLocalSelectedCountries] = useState<string[]>([]);
  const [localSelectedGenres, setLocalSelectedGenres] = useState<string[]>([]);

  // Collapsible sections state
  const [isCountriesExpanded, setIsCountriesExpanded] = useState(false);
  const [isGenresExpanded, setIsGenresExpanded] = useState(false);

  // Set selections before the first paint, including when the lazy drawer mounts.
  useLayoutEffect(() => {
    if (isOpen) {
      setLocalVisibleStages([...propVisibleStages]);
      setLocalStagesOrder([...propStagesOrder]);
      setLocalSelectedCountries([...selectedCountries]);
      setLocalSelectedGenres([...selectedGenres]);
    }
  }, [isOpen, propVisibleStages, propStagesOrder, selectedCountries, selectedGenres]);

  useEffect(() => {
    if (!isOpen) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const native = platform.isNativeApp();
  const ios = !native && (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const installed = window.matchMedia?.('(display-mode: standalone)').matches ||
    ('standalone' in navigator && navigator.standalone === true);
  const installFirst = ios && !installed && notificationPermission !== 'granted';
  const unavailable = installFirst || notificationPermission === 'denied' || notificationPermission === 'unsupported';
  const reminderLabel = { es: 'Avisarme 15 min antes', en: 'Notify me 15 min before', fr: 'Me prévenir 15 min avant' }[language];
  const hint = installFirst ? {
    es: 'En Safari, pulsa Compartir y Añadir a pantalla de inicio. Abre AgendaFest desde su icono y activa los avisos.',
    en: 'In Safari, tap Share and Add to Home Screen. Open AgendaFest from its icon and enable alerts.',
    fr: 'Dans Safari, touchez Partager puis Sur l’écran d’accueil. Ouvrez AgendaFest depuis son icône et activez les alertes.',
  } : notificationPermission === 'unsupported' ? {
    es: 'Los avisos no están disponibles en este dispositivo.', en: 'Alerts are unavailable on this device.', fr: 'Alertes indisponibles sur cet appareil.',
  } : notificationPermission === 'denied' ? (ios || native ? {
    es: 'Permite las notificaciones de AgendaFest en los ajustes del dispositivo.',
    en: 'Allow AgendaFest notifications in device settings.', fr: 'Autorisez les notifications AgendaFest dans les réglages de l’appareil.',
  } : {
    es: 'Permite las notificaciones de este sitio en los ajustes del navegador.',
    en: 'Allow notifications in site settings.', fr: 'Autorisez les notifications dans les paramètres du site.',
  }) : native ? {
    es: 'Para conciertos de Mi agenda.', en: 'For shows in My agenda.', fr: 'Pour les concerts de Mon agenda.',
  } : {
    es: 'Para conciertos de Mi agenda. Mantén la app abierta y en primer plano.',
    en: 'For shows in My agenda. Keep the app open and in the foreground.',
    fr: 'Pour les concerts de Mon agenda. Gardez l’application ouverte au premier plan.',
  };

  // Toggle stage visibility
  const handleToggleStageVisibility = (stage: string) => {
    setLocalVisibleStages((prev) =>
      prev.includes(stage) ? prev.filter((s) => s !== stage) : [...prev, stage]
    );
  };

  // Move stage up in the order
  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const newOrder = [...localStagesOrder];
    const temp = newOrder[index];
    newOrder[index] = newOrder[index - 1];
    newOrder[index - 1] = temp;
    setLocalStagesOrder(newOrder);
  };

  // Move stage down in the order
  const handleMoveDown = (index: number) => {
    if (index === localStagesOrder.length - 1) return;
    const newOrder = [...localStagesOrder];
    const temp = newOrder[index];
    newOrder[index] = newOrder[index + 1];
    newOrder[index + 1] = temp;
    setLocalStagesOrder(newOrder);
  };

  // Reset to default settings
  const handleReset = () => {
    setLocalVisibleStages([...defaultStages]);
    setLocalStagesOrder([...defaultStages]);
    setLocalSelectedCountries([]);
    setLocalSelectedGenres([]);
  };

  // Commit changes and close
  const handleSave = () => {
    // Prevent saving if no stages are visible
    if (localVisibleStages.length === 0) {
      alert(language === 'en' 
        ? "You must have at least one stage visible." 
        : language === 'fr' 
          ? "Vous devez avoir au moins une scène visible." 
          : "Debes tener al menos un escenario visible."
      );
      return;
    }
    onSave(localVisibleStages, localStagesOrder, localSelectedCountries, localSelectedGenres);
    onClose();
  };

  return createPortal(
    <div className="af-festival-agenda af-filter-overlay"
      style={{
        position: 'fixed',
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 10000,
        display: 'flex',
        justifyContent: 'flex-end',
        animation: 'fadeIn 0.2s ease-out forwards',
        background: 'rgba(0,0,0,0.6)',
        backdropFilter: 'blur(4px)',
      }}
      onClick={onClose}
    >
      {/* Drawer Panel */}
      <div role="dialog" aria-modal="true" aria-label={t(language, 'filterTitle')}
        style={{
          width: '100%',
          maxWidth: '440px',
          height: '100%',
          background: 'var(--agenda-canvas)',
          borderLeft: '1px solid var(--border-color)',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '-10px 0 30px rgba(0, 0, 0, 0.5)',
          animation: 'slideInRight 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards',
          paddingTop: 'var(--safe-top)',
          paddingBottom: 'var(--safe-bottom)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="af-filter-header"
          style={{
            padding: '8px 16px',
            borderBottom: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <h2 className="af-filter-title" style={{ fontSize: '1.1rem', fontWeight: '800', letterSpacing: '0.5px' }}>
            {t(language, 'filterTitle')}
          </h2>
          <button
            autoFocus onClick={onClose}
            aria-label={t(language, 'closeFilters')}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'white',
              padding: '6px',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Drawer Content */}
        <div className="af-filter-content" style={{ flex: 1, overflowY: 'auto', minHeight: 0, padding: '20px 16px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          {/* Preferences */}
          <div>
            <h3 style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '800', letterSpacing: '1px', marginBottom: '10px', textTransform: 'uppercase' }}>
              {language === 'en' ? "PREFERENCES" : language === 'fr' ? "PRÉFÉRENCES" : "PREFERENCIAS"}
            </h3>
            
            {!native && <CalendarReminders edition={edition} selected={selectedActs} language={language} ios={ios} />}
            {!native && pushConfigured && (!installFirst || pushEnabled()) ?
              <PushPreference language={language} /> :
            <div className="switch-container">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Bell size={16} color={favoriteRemindersEnabled ? 'var(--agenda-accent)' : 'var(--text-muted)'} />
                <div>
                  <span style={{ display: 'block', fontSize: '0.88rem', fontWeight: '600' }}>
                    {reminderLabel}
                  </span>
                  <span id="af-reminder-hint">{hint[language]}</span>
                </div>
              </div>
              <label className="switch">
                <input
                  type="checkbox"
                  aria-label={reminderLabel}
                  aria-describedby="af-reminder-hint"
                  checked={favoriteRemindersEnabled}
                  disabled={unavailable && !favoriteRemindersEnabled}
                  onChange={onToggleFavoriteReminders}
                />
                <span className="slider"></span>
              </label>
            </div>}

            {onShare && <button className="af-programme-option" onClick={onShare}>{t(language, 'shareFavs')}</button>}
            {onClearFavorites && (
              <button
                onClick={() => {
                  const confirmMsg = language === 'en'
                    ? "Remove this edition’s shows from My agenda? This cannot be undone."
                    : language === 'fr'
                      ? "Retirer les concerts de cette édition de Mon agenda ? Cette action est irréversible."
                      : "¿Quitar de Mi agenda los conciertos de esta edición? Esta acción no se puede deshacer.";
                  if (window.confirm(confirmMsg)) {
                    onClearFavorites();
                    onClose();
                  }
                }}
                style={{
                  marginTop: '14px',
                  width: '100%',
                  background: '#fff6f6',
                  border: '1px solid #efcdd2',
                  color: '#982537',
                  borderRadius: '12px',
                  padding: '10px 14px',
                  fontSize: '0.82rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  transition: 'background 0.2s',
                }}
                className="btn-interactive"
              >
                <RefreshCw size={12} />
                {language === 'en' ? 'Clear this edition’s schedule' : language === 'fr' ? 'Vider ma sélection de cette édition' : 'Vaciar mi selección de esta edición'}
              </button>
            )}
          </div>

          {/* Country Filter Section */}
          <div>
            <button
              onClick={() => setIsCountriesExpanded(!isCountriesExpanded)}
              style={{
                width: '100%',
                background: 'none',
                border: 'none',
                color: 'var(--text-primary)',
                padding: '0',
                margin: '0',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Globe size={16} color="var(--text-muted)" />
                <h3 style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '800', letterSpacing: '1px', textTransform: 'uppercase' }}>
                  {t(language, 'filterCountries')} {localSelectedCountries.length > 0 ? `(${localSelectedCountries.length})` : ''}
                </h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {localSelectedCountries.length > 0 && (
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      setLocalSelectedCountries([]);
                    }}
                    style={{
                      fontSize: '0.7rem',
                      color: 'var(--agenda-accent)',
                      fontWeight: '700',
                      cursor: 'pointer',
                    }}
                  >
                    {language === 'en' ? "Clear" : language === 'fr' ? "Effacer" : "Limpiar"}
                  </span>
                )}
                {isCountriesExpanded ? <ChevronUp size={16} color="var(--text-muted)" /> : <ChevronDown size={16} color="var(--text-muted)" />}
              </div>
            </button>
            
            {isCountriesExpanded && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px',
                  maxHeight: '150px',
                  overflowY: 'auto',
                  padding: '8px 4px',
                  background: 'var(--agenda-surface)',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                }}
              >
                {allCountries.map((country) => {
                  const isActive = localSelectedCountries.includes(country);
                  return (
                    <button
                      key={country}
                      aria-pressed={isActive}
                      onClick={() => {
                        setLocalSelectedCountries((prev) =>
                          prev.includes(country)
                            ? prev.filter((c) => c !== country)
                            : [...prev, country]
                        );
                      }}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '20px',
                        fontSize: '0.8rem',
                        fontWeight: '600',
                        cursor: 'pointer',
                        background: isActive ? 'var(--agenda-accent)' : 'white',
                        border: isActive ? '1px solid var(--agenda-accent)' : '1px solid var(--border-color)',
                        color: isActive ? '#ffffff' : 'var(--text-secondary)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {artistOriginLabel(country, language)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Genre Filter Section */}
          <div>
            <button
              onClick={() => setIsGenresExpanded(!isGenresExpanded)}
              style={{
                width: '100%',
                background: 'none',
                border: 'none',
                color: 'var(--text-primary)',
                padding: '0',
                margin: '0',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Music size={16} color="var(--text-muted)" />
                <h3 style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '800', letterSpacing: '1px', textTransform: 'uppercase' }}>
                  {t(language, 'filterGenres')} {localSelectedGenres.length > 0 ? `(${localSelectedGenres.length})` : ''}
                </h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {localSelectedGenres.length > 0 && (
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      setLocalSelectedGenres([]);
                    }}
                    style={{
                      fontSize: '0.7rem',
                      color: 'var(--agenda-accent)',
                      fontWeight: '700',
                      cursor: 'pointer',
                    }}
                  >
                    {language === 'en' ? "Clear" : language === 'fr' ? "Effacer" : "Limpiar"}
                  </span>
                )}
                {isGenresExpanded ? <ChevronUp size={16} color="var(--text-muted)" /> : <ChevronDown size={16} color="var(--text-muted)" />}
              </div>
            </button>
            
            {isGenresExpanded && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px',
                  maxHeight: '150px',
                  overflowY: 'auto',
                  padding: '8px 4px',
                  background: 'var(--agenda-surface)',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                }}
              >
                {allGenres.map((genre) => {
                  const isActive = localSelectedGenres.includes(genre);
                  return (
                    <button
                      key={genre}
                      aria-pressed={isActive}
                      onClick={() => {
                        setLocalSelectedGenres((prev) =>
                          prev.includes(genre)
                            ? prev.filter((g) => g !== genre)
                            : [...prev, genre]
                        );
                      }}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '20px',
                        fontSize: '0.8rem',
                        fontWeight: '600',
                        cursor: 'pointer',
                        background: isActive ? 'var(--agenda-accent)' : 'white',
                        border: isActive ? '1px solid var(--agenda-accent)' : '1px solid var(--border-color)',
                        color: isActive ? '#ffffff' : 'var(--text-secondary)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {displayArtistLabel(genre, language)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Stages Configuration Section (Visibility & Reordering) */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <h3 style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: '800', letterSpacing: '1px', textTransform: 'uppercase' }}>
                {t(language, 'filterStages')}
              </h3>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                {language === 'en' ? 'Use arrows to sort' : language === 'fr' ? 'Utiliser les flèches pour trier' : 'Usa las flechas para ordenar'}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {localStagesOrder.map((stage, idx) => {
                const isVisible = localVisibleStages.includes(stage);
                const stageObj = stagesConfig.find(s => s.name === stage);
                const stageColor = stageObj ? stageObj.color : '#075e64';

                return (
                  <div
                    key={stage}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      background: isVisible ? 'white' : 'var(--agenda-surface)',
                      border: '1px solid var(--border-color)',
                      borderLeft: `4px solid ${stageColor}`,
                      borderRadius: '12px',
                      opacity: isVisible ? 1 : 0.6,
                      transition: 'opacity 0.2s',
                    }}
                  >
                    {/* Checkbox / Eye toggle */}
                    <button
                      onClick={() => handleToggleStageVisibility(stage)}
                      aria-label={isVisible ? `Ocultar escenario ${stage}` : `Mostrar escenario ${stage}`}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: isVisible ? 'var(--agenda-accent)' : 'var(--text-muted)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '4px',
                      }}
                    >
                      {isVisible ? <Eye size={18} /> : <EyeOff size={18} />}
                    </button>

                    {/* Stage Name */}
                    <span
                      style={{
                        flex: 1,
                        marginLeft: '12px',
                        fontSize: '0.88rem',
                        fontWeight: '700',
                        color: isVisible ? 'var(--agenda-ink)' : 'var(--text-secondary)',
                      }}
                    >
                      {stage}
                    </span>

                    {/* Reordering Controls */}
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button
                        onClick={() => handleMoveUp(idx)}
                        disabled={idx === 0}
                        aria-label={`Mover ${stage} hacia arriba`}
                        style={{
                          background: 'rgba(255,255,255,0.03)',
                          border: 'none',
                          color: idx === 0 ? 'var(--text-muted)' : 'var(--text-secondary)',
                          padding: '6px',
                          borderRadius: '6px',
                          cursor: idx === 0 ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: idx === 0 ? 0.3 : 1,
                        }}
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        onClick={() => handleMoveDown(idx)}
                        disabled={idx === localStagesOrder.length - 1}
                        aria-label={`Mover ${stage} hacia abajo`}
                        style={{
                          background: 'rgba(255,255,255,0.03)',
                          border: 'none',
                          color: idx === localStagesOrder.length - 1 ? 'var(--text-muted)' : 'var(--text-secondary)',
                          padding: '6px',
                          borderRadius: '6px',
                          cursor: idx === localStagesOrder.length - 1 ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: idx === localStagesOrder.length - 1 ? 0.3 : 1,
                        }}
                      >
                        <ArrowDown size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Drawer Actions Footer */}
        <div
          style={{
            padding: '16px',
            borderTop: '1px solid var(--border-color)',
            display: 'flex',
            gap: '12px',
            background: 'white',
          }}
        >
          {/* Reset Button */}
          <button
            onClick={handleReset}
            style={{
              flex: 1,
              background: 'var(--agenda-surface)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-secondary)',
              borderRadius: '12px',
              padding: '12px',
              fontSize: '0.85rem',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              transition: 'background 0.2s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#d6ece9'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'var(--agenda-surface)'; }}
          >
            <RefreshCw size={14} />
            {language === 'en' ? 'Reset' : language === 'fr' ? 'Réinitialiser' : 'Restablecer'}
          </button>

          {/* Save Button */}
          <button
            onClick={handleSave}
            style={{
              flex: 1,
              background: 'var(--agenda-accent)',
              border: 'none',
              color: '#ffffff',
              borderRadius: '12px',
              padding: '12px',
              fontSize: '0.85rem',
              fontWeight: '700',
              cursor: 'pointer',
              boxShadow: '0 4px 15px rgba(7,94,100,.18)',
              transition: 'background-color 0.2s, transform 0.1s',
            }}
            className="btn-interactive"
            onMouseDown={(e) => { e.currentTarget.style.transform = 'scale(0.96)'; }}
            onMouseUp={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
          >
            {language === 'en' ? 'Save' : language === 'fr' ? 'Enregistrer' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>, document.body
  );
};
