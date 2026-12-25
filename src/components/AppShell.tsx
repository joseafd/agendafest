import { CalendarDays, House, Music, Ticket, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Language } from '../utils/translations';
import './AppShell.css';

export type Pillar = 'home' | 'festivals' | 'bands' | 'agenda' | 'friends';
const destinations = [
  { id: 'home', Icon: House }, { id: 'festivals', Icon: Ticket }, { id: 'bands', Icon: Music },
  { id: 'agenda', Icon: CalendarDays }, { id: 'friends', Icon: Users },
] as const;
export const pillarCopy = {
  es: { nav: 'Navegación principal', home: ['Inicio', 'Inicio'], festivals: ['Festivales', 'Mis festivales'], bands: ['Bandas', 'Mis bandas'], agenda: ['Mi agenda', 'Mi agenda'], friends: ['Amigos', 'Mis amigos'] },
  en: { nav: 'Main navigation', home: ['Home', 'Home'], festivals: ['Festivals', 'My festivals'], bands: ['Artists', 'My artists'], agenda: ['My schedule', 'My schedule'], friends: ['Friends', 'My friends'] },
  fr: { nav: 'Navigation principale', home: ['Accueil', 'Accueil'], festivals: ['Festivals', 'Mes festivals'], bands: ['Groupes', 'Mes groupes'], agenda: ['Mon agenda', 'Mon agenda'], friends: ['Amis', 'Mes amis'] },
};
export function AppShell({ language, active, onNavigate, children }: { language: Language; active: Pillar; onNavigate: (destination: Pillar) => void; children: ReactNode }) {
  const copy = pillarCopy[language];
  return <div className="af-shell">
    <nav className="af-pillar-nav" aria-label={copy.nav}>
      {destinations.map(({ id, Icon }) => <button key={id} type="button" aria-label={copy[id][1]} aria-current={active === id ? 'page' : undefined}
        onClick={() => onNavigate(id)}><Icon size={22} aria-hidden="true" /><span>{copy[id][0]}</span></button>)}
    </nav>
    <div className="af-shell-body">{children}</div>
  </div>;
}
