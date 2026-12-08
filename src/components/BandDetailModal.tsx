import React, { useState, useEffect } from 'react';
import { Clock, Calendar, MapPin, PenTool } from 'lucide-react';
import { BandDetailFrame } from './BandDetailFrame';
import { BandProfile } from './BandProfile';
import { applyArtistProfile, isArtistFieldSuppressed, loadArtistDirectory } from '../services/artistDirectory';
import type { ArtistRecord } from '../services/artistDirectory';

// Convert band name to standardized uppercase filename
const getBandImageName = (name: string): string => {
  return name
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, " ");
};
import type { Act, FestivalDay, StageConfig } from '../data/festivalData';
import { getArtistSocialLinks } from '../data/artistSocialLinks';
import { t } from '../utils/translations';
import type { Language } from '../utils/translations';

interface BandDetailModalProps {
  act: Act | null;
  isOpen: boolean;
  onClose: () => void;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  conflictActIds?: Set<string>;
  favorites?: string[];
  onLocateStage?: (stage: string) => void;
  days: FestivalDay[];
  editionStages: StageConfig[];
  festival: string;
  editionId?: string;
  suspended?: boolean;
  language: Language;
}

export const BandDetailModal: React.FC<BandDetailModalProps> = ({
  act,
  isOpen,
  onClose,
  isFavorite,
  onToggleFavorite,
  conflictActIds = new Set(),
  favorites = [],
  onLocateStage,
  days,
  editionStages,
  festival,
  editionId,
  suspended,
  language,
}) => {
  const imageName = act ? getBandImageName(act.band) : '';

  const [identity, setIdentity] = useState<{ act: Act; record?: ArtistRecord }>();
  useEffect(() => {
    if (!isOpen || !act) return;
    let active = true;
    void loadArtistDirectory().then(directory => {
      if (active) setIdentity({ act, record: directory.findScheduled(act.band, act.bio?.spotifyUrl, editionId, act.id) });
    }).catch(() => { if (active) setIdentity({ act }); });
    return () => { active = false; };
  }, [act, editionId, isOpen]);

  // Find other favorited acts that overlap with this one
  const conflictingActs = React.useMemo(() => {
    if (!act || !isFavorite || !conflictActIds || !favorites) return [];
    
    const dayId = act.id.substring(0, 10);
    const day = days.find(d => d.id === dayId);
    if (!day) return [];

    return day.acts.filter(a => {
      if (a.id === act.id) return false;
      if (!favorites.includes(a.id)) return false;
      
      const startOverlap = Math.max(act.startMinutes, a.startMinutes);
      const endOverlap = Math.min(act.endMinutes, a.endMinutes);
      return startOverlap < endOverlap;
    });
  }, [act, isFavorite, conflictActIds, favorites, days]);

  if (!isOpen || !act) return null;

  const fallback = { ...act.bio, ...getArtistSocialLinks(act.band) };
  const record = identity?.act === act ? identity.record : undefined;
  const ready = identity?.act === act;
  const profile = record ? applyArtistProfile(fallback, record) : fallback;
  const stageObj = editionStages.find(s => s.name === act.stage);
  const stageColor = stageObj ? stageObj.color : '#ffffff';

  // Helper to format localized day label
  const getLocalizedDayDescription = (id: string, lang: Language): string => {
    const datePart = id.substring(0, 10);
    const day = days.find(d => d.id === datePart);
    if (!day) return '';
    
    const [, month, date] = datePart.split('-').map(Number);
    
    const monthsMap: Record<number, Record<Language, string>> = {
      1: { es: 'Enero', en: 'January', fr: 'Janvier' },
      2: { es: 'Febrero', en: 'February', fr: 'Février' },
      3: { es: 'Marzo', en: 'March', fr: 'Mars' },
      4: { es: 'Abril', en: 'April', fr: 'Avril' },
      5: { es: 'Mayo', en: 'May', fr: 'Mai' },
      6: { es: 'Junio', en: 'June', fr: 'Juin' },
      7: { es: 'Julio', en: 'July', fr: 'Juillet' },
      8: { es: 'Agosto', en: 'August', fr: 'Août' },
      9: { es: 'Septiembre', en: 'September', fr: 'Septembre' },
      10: { es: 'Octubre', en: 'October', fr: 'Octobre' },
      11: { es: 'Noviembre', en: 'November', fr: 'Novembre' },
      12: { es: 'Diciembre', en: 'December', fr: 'Décembre' },
    };
    
    const weekdayTranslations: Record<string, Record<Language, string>> = {
      'miercoles': { es: 'Miércoles', en: 'Wednesday', fr: 'Mercredi' },
      'jueves': { es: 'Jueves', en: 'Thursday', fr: 'Jeudi' },
      'viernes': { es: 'Viernes', en: 'Friday', fr: 'Vendredi' },
      'sabado': { es: 'Sábado', en: 'Saturday', fr: 'Samedi' },
      'domingo': { es: 'Domingo', en: 'Sunday', fr: 'Dimanche' },
      'miércoles': { es: 'Miércoles', en: 'Wednesday', fr: 'Mercredi' },
      'sábado': { es: 'Sábado', en: 'Saturday', fr: 'Samedi' },
    };

    const wKey = day.weekdayEs.toLowerCase();
    const localizedWeekday = weekdayTranslations[wKey]?.[lang] || day.weekdayEs;
    const localizedMonth = monthsMap[month]?.[lang] || monthsMap[month]?.['es'] || '';

    if (lang === 'en') {
      return `${localizedWeekday}, ${localizedMonth} ${date}`;
    }
    const prep = t(lang, 'de');
    return `${localizedWeekday} ${date} ${prep} ${localizedMonth}`;
  };

  const localImage = imageName && `./images/${imageName}.jpg`;
  const artwork = ready && !isArtistFieldSuppressed(record, 'imageUrl') && (profile.imageUrl || localImage)
    ? <ScheduledArtistImage key={act.id + profile.imageUrl} primary={profile.imageUrl || localImage} fallback={localImage} /> : undefined;

  return (
    <BandDetailFrame name={record?.fields.displayName || act.band} festival={festival} language={language} onClose={onClose} suspended={suspended} artwork={artwork}>

          {/* Gig details row */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '14px',
              background: 'rgba(255,255,255,0.02)',
              padding: '14px',
              borderRadius: '12px',
              border: '1px solid var(--border-color)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.90rem', color: 'var(--text-secondary)' }}>
              <Calendar size={16} color="var(--accent-red)" />
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: '600' }}>{t(language, 'dayLabel')}</div>
                <div style={{ fontWeight: '800', color: '#fff', fontSize: '0.85rem' }}>{getLocalizedDayDescription(act.id, language)}</div>
              </div>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.90rem', color: 'var(--text-secondary)' }}>
              <Clock size={16} color="var(--accent-red)" />
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: '600' }}>{t(language, 'timeLabel')}</div>
                <div style={{ fontWeight: '800', color: '#fff', fontSize: '0.85rem' }}>
                  {act.start} - {act.end} <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 'normal' }}>({act.duration}m)</span>
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                fontSize: '0.90rem',
                color: 'var(--text-secondary)',
                gridColumn: 'span 2',
                marginTop: '4px',
                borderTop: '1px solid rgba(255, 255, 255, 0.04)',
                paddingTop: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <MapPin size={16} color={stageColor} />
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: '600' }}>{t(language, 'stageLabel')}</div>
                  <div style={{ fontWeight: '800', color: stageColor, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    {language === 'en' ? `${act.stage} Stage` : language === 'fr' ? `Scène ${act.stage}` : `Escenario ${act.stage}`}
                  </div>
                </div>
              </div>

              {onLocateStage && (
                <button
                  onClick={() => {
                    onLocateStage(act.stage);
                    onClose();
                  }}
                  style={{
                    background: 'rgba(255, 42, 133, 0.08)',
                    border: '1px solid rgba(255, 42, 133, 0.35)',
                    color: '#ff2a85',
                    borderRadius: '8px',
                    padding: '6px 12px',
                    fontSize: '0.72rem',
                    fontWeight: '800',
                    cursor: 'pointer',
                    transition: 'background 0.2s',
                  }}
                  className="btn-interactive"
                >
                  {language === 'en' ? '📍 Locate' : language === 'fr' ? '📍 Situer' : '📍 Ubicar'}
                </button>
              )}
            </div>
          </div>

          {/* Prominent Signing Session Banner */}
          {act.bio?.signingSession && (
            <div
              style={{
                marginTop: '16px',
                padding: '12px 16px',
                background: 'linear-gradient(135deg, rgba(230, 126, 34, 0.15) 0%, rgba(112, 0, 255, 0.08) 100%)',
                border: '1px solid rgba(230, 126, 34, 0.3)',
                borderRadius: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                boxShadow: '0 4px 15px rgba(230, 126, 34, 0.15)',
              }}
            >
              <div
                style={{
                  background: 'rgba(230, 126, 34, 0.2)',
                  borderRadius: '10px',
                  padding: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid rgba(230, 126, 34, 0.3)',
                }}
              >
                <PenTool size={18} color="#e67e22" />
              </div>
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    fontSize: '0.68rem',
                    color: '#e67e22',
                    fontWeight: '800',
                    letterSpacing: '1.2px',
                    textTransform: 'uppercase',
                  }}
                >
                  {language === 'en' ? '✍️ Official Signing Session' : language === 'fr' ? '✍️ Séance de Dédicaces' : '✍️ Pase de Firmas Oficial'}
                </div>
                <div
                  style={{
                    fontSize: '0.88rem',
                    color: '#ffffff',
                    fontWeight: '700',
                    marginTop: '2px',
                  }}
                >
                  {act.bio.signingSession.replace(/^SESIONES DE FIRMAS\s*[-–:]\s*/i, '')}
                </div>
              </div>
            </div>
          )}

          {/* Favorite CTA Button */}
          <button
            onClick={() => onToggleFavorite(act.id)}
            style={{
              width: '100%',
              background: isFavorite ? 'rgba(255, 42, 133, 0.08)' : 'var(--gradient-accent)',
              color: '#ffffff',
              border: isFavorite ? '1px solid rgba(255, 42, 133, 0.45)' : 'none',
              borderRadius: '14px',
              padding: '14px',
              fontSize: '1.05rem',
              fontWeight: '800',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              boxShadow: isFavorite ? 'none' : '0 4px 15px rgba(255, 42, 133, 0.3)',
              transition: 'background 0.2s, border-color 0.2s, transform 0.1s',
            }}
            className="btn-interactive"
            onMouseDown={(e) => { e.currentTarget.style.transform = 'scale(0.96)'; }}
            onMouseUp={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
          >
            <img 
              src="./images/favicon.png" 
              alt="" 
              style={{ 
                width: '18px', 
                height: '18px', 
                objectFit: 'contain',
                filter: isFavorite ? 'none' : 'grayscale(100%) opacity(0.5) brightness(2)' 
              }} 
            />
            {isFavorite ? t(language, 'removeFavorites') : t(language, 'addFavorites')}
          </button>

          {/* Timing Conflict Alert */}
          {isFavorite && conflictingActs.length > 0 && (
            <div
              className="glass"
              style={{
                background: 'rgba(255, 214, 0, 0.08)',
                border: '1px solid #ffd600',
                borderRadius: '12px',
                padding: '12px 16px',
                display: 'flex',
                gap: '12px',
                alignItems: 'flex-start',
                marginTop: '4px',
                boxShadow: '0 4px 15px rgba(255, 214, 0, 0.1)',
                animation: 'pulseYellow 2.5s infinite ease-in-out',
              }}
            >
              <span style={{ fontSize: '1.25rem', lineHeight: 1 }}>⚠️</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', textAlign: 'left' }}>
                <span style={{ color: '#ffd600', fontWeight: '900', fontSize: '0.82rem', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                  {t(language, 'conflictTitle')}
                </span>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-primary)', lineHeight: 1.35 }}>
                  {t(language, 'conflictDesc')}{' '}
                  {conflictingActs.map((c, idx) => (
                    <span key={c.id}>
                      <strong>{c.band}</strong> ({c.start} - {c.end} {language === 'en' ? 'on' : language === 'fr' ? 'sur' : 'en'} {c.stage})
                      {idx < conflictingActs.length - 1 ? ', ' : ''}
                    </span>
                  ))}
                </span>
              </div>
            </div>
          )}

      {ready && <BandProfile key={act.id} profile={profile} language={language} />}
    </BandDetailFrame>
  );
};

function ScheduledArtistImage({ primary, fallback }: { primary: string; fallback: string }) {
  const [url, setUrl] = useState(primary);
  return url ? <img src={url} alt="" decoding="async" onError={() => setUrl(url !== fallback ? fallback : '')} /> : null;
}
