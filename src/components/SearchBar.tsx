import React from 'react';
import { Search, X } from 'lucide-react';
import { t } from '../utils/translations';
import type { Language } from '../utils/translations';

interface SearchBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  searchGlobal: boolean;
  onNow: () => void;
  children: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  resultCount: number;
  language: Language;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  searchQuery,
  onSearchChange,
  searchGlobal,
  onNow,
  children,
  open, onToggle, resultCount,
  language,
}) => {
  const label = open
    ? { es: 'Cerrar búsqueda', en: 'Close search', fr: 'Fermer la recherche' }[language]
    : t(language, 'searchBarPlaceholder');
  return (
    <>
      <div className="af-schedule-tools">
        <button type="button" className="af-search-toggle" aria-label={label} title={label}
          aria-expanded={open} onClick={onToggle}>
          {open ? <X size={21} /> : <Search size={21} />}
        </button>
        {children}
        <button type="button" className="af-schedule-now" onClick={onNow}>
          {{ es: 'Ahora', en: 'Now', fr: 'Maintenant' }[language]}
        </button>
      </div>
      {open && <div className="af-schedule-search">
        <div className="responsive-content" style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%' }}>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search
              size={16}
              color="var(--text-muted)"
              style={{
                position: 'absolute',
                left: '12px',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text" autoFocus aria-label={t(language, 'searchBarPlaceholder')}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchGlobal
                ? (language === 'en' ? "Search band in all days..." : language === 'fr' ? "Rechercher groupe dans tout le festival..." : "Buscar banda en todo el festival...")
                : t(language, 'searchBarPlaceholder')
              }
              style={{
                width: '100%',
                background: '#fff',
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                padding: '10px 36px 10px 36px',
                color: 'var(--text-primary)',
                fontSize: '1rem',
                outline: 'none',
                transition: 'border-color 0.2s',
              }}
              onFocus={(e) => { e.currentTarget.style.borderColor = '#075e64'; }}
              onBlur={(e) => { e.currentTarget.style.borderColor = 'var(--border-color)'; }}
            />
            {searchQuery && (
              <button
                onClick={() => onSearchChange('')}
                aria-label={language === 'en' ? "Clear search" : language === 'fr' ? "Effacer la recherche" : "Limpiar búsqueda"}
                style={{
                  position: 'absolute',
                  right: '12px',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={16} />
              </button>
            )}
        </div>

        {(searchGlobal || searchQuery.trim()) && (
          <span role="status" style={{ fontSize: '.84rem', fontWeight: 600, color: 'var(--agenda-petrol)' }}>
            {{ es: 'Resultados', en: 'Results', fr: 'Résultats' }[language]} · {resultCount}
            {searchGlobal && { es: ' · Todos los días', en: ' · All days', fr: ' · Tous les jours' }[language]}
          </span>
        )}
        </div>
      </div>}
    </>
  );
};
