import { pilotEnabled, state as accountState } from '../services/pilotAccount';
import React, { useEffect, useRef, useState } from 'react';
import {
  UserRound,
  CalendarDays,
  Heart,
  Music,
  Ticket,
  Info,
  Menu,
  Newspaper,
  Search,
  Send,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import { t } from '../utils/translations';
import type { Language } from '../utils/translations';
import { LanguageFlag } from './LanguageFlag';
import { platform } from '../services/platform';

interface HomeHeaderProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onOpenPwaGuide: () => void;
  onScrollToSection: (sectionId: string) => void;
  onFocusSearch: () => void;
  onOpenBands: (view: 'saved' | 'discover') => void;
  onOpenQuickAgenda: () => void;
  onOpenLastNews: () => void;
  onOpenCredits: () => void;
}

interface MenuActionProps {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}

const MenuAction: React.FC<MenuActionProps> = ({ icon, label, onClick }) => (
  <button className="af-drawer-action" onClick={onClick}>
    <span className="af-drawer-action-icon" aria-hidden="true">{icon}</span>
    <span>{label}</span>
  </button>
);

export const HomeHeader: React.FC<HomeHeaderProps> = ({
  language,
  onChangeLanguage,
  onOpenPwaGuide,
  onScrollToSection,
  onFocusSearch,
  onOpenBands,
  onOpenQuickAgenda,
  onOpenLastNews,
  onOpenCredits,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (isMenuOpen) closeButton.current?.focus(); }, [isMenuOpen]);
  const closeMenu = () => {
    setIsMenuOpen(false);
    menuButton.current?.focus();
  };
  const handleDrawerKeys = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') { event.preventDefault(); closeMenu(); }
    if (event.key !== 'Tab') return;
    const buttons = drawer.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])');
    if (!buttons?.length) return;
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  };
  const menuCopy = language === 'es'
    ? { open: 'Abrir menú', close: 'Cerrar menú', festivals: 'Explorar festivales', artists: 'Explorar bandas', savedArtists: 'Mis bandas' }
    : language === 'en'
      ? { open: 'Open menu', close: 'Close menu', festivals: 'Explore festivals', artists: 'Explore artists', savedArtists: 'My artists' }
      : { open: 'Ouvrir le menu', close: 'Fermer le menu', festivals: 'Explorer les festivals', artists: 'Explorer les groupes', savedArtists: 'Mes groupes' };

  const cycleLanguage = () => {
    if (language === 'es') onChangeLanguage('en');
    else if (language === 'en') onChangeLanguage('fr');
    else onChangeLanguage('es');
  };

  const handleMenuClick = (action: () => void) => {
    closeMenu();
    action();
  };

  const languageLabel = language === 'es' ? 'Idioma: Español' : language === 'en' ? 'Language: English' : 'Langue : Français';

  return (
    <header className="af-home-header">
      <div className="af-home-topbar">
        <div className="af-brand" aria-label="AgendaFest">
          <span className="af-brand-bolt" aria-hidden="true" />
          <span className="af-wordmark">Agenda<span>Fest</span></span>
        </div>

        <div className="af-home-actions">
          <button
            className="af-language-button"
            onClick={cycleLanguage}
            aria-label={language === 'es' ? 'Cambiar idioma' : language === 'en' ? 'Change language' : 'Changer de langue'}
          >
            <LanguageFlag language={language} />
          </button>
          <button className="af-install-button" onClick={onOpenPwaGuide}>
            <Smartphone size={17} />
            <span>{language === 'es' ? 'Instalar' : language === 'en' ? 'Install' : 'Installer'}</span>
          </button>
          <button ref={menuButton} className="af-icon-button" onClick={() => setIsMenuOpen(true)} aria-label={menuCopy.open} aria-expanded={isMenuOpen} aria-haspopup="dialog">
            <Menu size={20} />
          </button>
        </div>
      </div>

      {isMenuOpen && (
        <div className="af-drawer-overlay" onClick={closeMenu}>
          <aside ref={drawer} role="dialog" aria-modal="true" className="af-drawer" onClick={(event) => event.stopPropagation()} onKeyDown={handleDrawerKeys} aria-label={t(language, 'menuTitle')}>
            <div className="af-drawer-header">
              <h2>{t(language, 'menuTitle')}</h2>
              <button ref={closeButton} className="af-icon-button" onClick={closeMenu} aria-label={menuCopy.close}>
                <X size={20} />
              </button>
            </div>

            <div className="af-drawer-actions">
              {pilotEnabled && <MenuAction icon={<UserRound size={20} />} label={accountState().email?'Mi cuenta':'Entrar con correo'}
                onClick={()=>handleMenuClick(()=>window.dispatchEvent(new Event('af-open-account')))} />}
              <MenuAction icon={<Search size={20} />} label={menuCopy.festivals}
                onClick={() => handleMenuClick(onFocusSearch)} />
              <MenuAction icon={<Music size={20} />} label={menuCopy.artists}
                onClick={() => handleMenuClick(() => onOpenBands('discover'))} />
              <div className="af-drawer-separator" />
              <MenuAction icon={<Ticket size={20} />} label={t(language, 'myFestivals')}
                onClick={() => handleMenuClick(() => onScrollToSection('my-festivals-section'))} />
              <MenuAction icon={<Heart size={20} />} label={menuCopy.savedArtists}
                onClick={() => handleMenuClick(() => onOpenBands('saved'))} />
              <MenuAction icon={<CalendarDays size={20} />} label={t(language, 'createYourAgenda')}
                onClick={() => handleMenuClick(onOpenQuickAgenda)} />
              <MenuAction
                icon={<Newspaper size={20} />}
                label={language === 'es' ? 'Noticias' : language === 'en' ? 'News' : 'Actualités'}
                onClick={() => handleMenuClick(onOpenLastNews)}
              />

              <div className="af-drawer-separator" />

              <MenuAction
                icon={<Smartphone size={20} />}
                label={language === 'es' ? 'Instalar app' : language === 'en' ? 'Install app' : 'Installer l’app'}
                onClick={() => handleMenuClick(onOpenPwaGuide)}
              />
              <MenuAction
                icon={<Share2 size={20} />}
                label={language === 'es' ? 'Compartir' : language === 'en' ? 'Share' : 'Partager'}
                onClick={() => handleMenuClick(() => {
                  void platform.share({
                    title: 'AgendaFest',
                    text: language === 'es'
                      ? 'Monta tu agenda de festivales de rock y metal con AgendaFest'
                      : language === 'en'
                        ? 'Build your rock & metal festival schedule with AgendaFest'
                        : 'Créez votre agenda de festivals rock et métal avec AgendaFest',
                    url: window.location.origin + window.location.pathname,
                  });
                })}
              />
              <MenuAction icon={<LanguageFlag language={language} />} label={languageLabel} onClick={cycleLanguage} />
              <MenuAction
                icon={<Send size={20} />}
                label={t(language, 'suggestions')}
                onClick={() => handleMenuClick(() => platform.openExternalUrl('mailto:joseafd@gmail.com?subject=AgendaFest%20Sugerencia'))}
              />
              <MenuAction
                icon={<Info size={20} />}
                label={language === 'es' ? 'Créditos' : language === 'en' ? 'Credits' : 'Crédits'}
                onClick={() => handleMenuClick(onOpenCredits)}
              />
            </div>

            <p className="af-drawer-footer">AgendaFest © 2026</p>
          </aside>
        </div>
      )}
    </header>
  );
};
