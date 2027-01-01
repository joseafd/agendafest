import {useEffect,useState} from 'react';
import {pilotEnabled,state,subscribeAccount} from '../services/pilotAccount';
import { CalendarDays, House, UserRoundCheck, LogIn, Music, Ticket, Users } from 'lucide-react';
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
function AccountButton({language}:{language:Language}){
  const [signed,setSigned]=useState(()=>!!state().email);
  useEffect(()=>subscribeAccount(()=>setSigned(!!state().email)),[]);
  const labels={es:['Entrar','Sesión activa'],en:['Sign in','Signed in'],fr:['Connexion','Connecté']}[language];
  const Icon=signed?UserRoundCheck:LogIn;
  return <button type="button" className="af-session" data-signed={signed}
    onClick={()=>window.dispatchEvent(new Event('af-open-account'))}>
    <Icon size={22} aria-hidden="true"/><span>{labels[Number(signed)]}</span>
  </button>;
}
export function AppShell({ language, active, onNavigate, children }: { language: Language; active: Pillar; onNavigate: (destination: Pillar) => void; children: ReactNode }) {
  const copy = pillarCopy[language];
  return <div className="af-shell">
    <nav className="af-pillar-nav" aria-label={copy.nav}>
      {destinations.map(({ id, Icon }) => <button key={id} type="button" aria-label={copy[id][1]} aria-current={active === id ? 'page' : undefined}
        onClick={() => onNavigate(id)}><Icon size={22} aria-hidden="true" /><span>{copy[id][0]}</span></button>)}
      {pilotEnabled&&<AccountButton language={language}/>}
    </nav>
    <div className="af-shell-body">{children}</div>
  </div>;
}
