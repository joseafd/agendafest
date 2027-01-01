import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import type { FestivalEdition } from '../data/festivalData';
import type { Language } from '../utils/translations';
import { concertCalendar } from '../services/concertCalendar';

const labels = {
  es: {
    title: 'Avisos con el móvil bloqueado', download: 'Descargar para Calendario',
    intro: 'Guarda conciertos de esta edición en Mi agenda para exportarlos con un aviso 15 minutos antes.',
    how: 'Importa el archivo .ics y comprueba la alerta y los permisos de Calendario. Si cambia el programa, elimina la copia anterior antes de volver a importar.',
    ios: 'Si el iPhone no ofrece importar, abre el archivo como adjunto en Mail.',
    empty: 'No hay conciertos con horario confirmado a más de 15 minutos.',
    skipped: 'Sin exportar por falta de horario o de antelación', error: 'No se pudo preparar el archivo.',
  },
  en: {
    title: 'Alerts with the phone locked', download: 'Download for Calendar',
    intro: 'Save shows from this edition to My agenda to export them with a 15-minute alert.',
    how: 'Import the .ics file and check the alert and Calendar permissions. If times change, remove the old copy before importing again.',
    ios: 'If iPhone does not offer import, open the attachment in Mail.',
    empty: 'No confirmed shows more than 15 minutes away.',
    skipped: 'Skipped due to missing times or short notice', error: 'Could not prepare the file.',
  },
  fr: {
    title: 'Alertes sur écran verrouillé', download: 'Télécharger pour Calendrier',
    intro: 'Ajoutez des concerts de cette édition à Mon agenda pour les exporter avec une alerte 15 minutes avant.',
    how: 'Importez le fichier .ics et vérifiez l’alerte et les autorisations de Calendrier. Si les horaires changent, supprimez la copie avant de réimporter.',
    ios: 'Si l’iPhone ne propose pas l’importation, ouvrez la pièce jointe dans Mail.',
    empty: 'Aucun concert confirmé dans plus de 15 minutes.',
    skipped: 'Exclus faute d’horaire ou de délai suffisant', error: 'Impossible de préparer le fichier.',
  },
};

const shortcut = {
  es: 'Descargar para Calendario · Toda la edición',
  en: 'Download for Calendar · All festival days',
  fr: 'Télécharger pour Calendrier · Toute l’édition',
};

export function downloadCalendar(content:string,suffix:string){
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([content], {type:'text/calendar;charset=utf-8'}));
  try {
    link.href = url;
    link.download = 'AgendaFest-' + suffix + '.ics';
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}

export function CalendarReminders({edition, selected, language, ios, compact}: {
  edition: FestivalEdition; selected: readonly string[]; language: Language; ios: boolean; compact?: boolean;
}) {
  const copy = labels[language];
  const [message,setMessage] = useState('');
  function download() {
    try {
      const { content, count, skipped } = concertCalendar(edition,selected);
      if (!count) { setMessage(copy.empty); return; }
      downloadCalendar(content,edition.config.edicionId);
      setMessage([copy.how, ios && copy.ios, skipped && copy.skipped + ' (' + skipped + ').'].filter(Boolean).join(' '));
    } catch { setMessage(copy.error); }
  }
  if (compact) return <div className="af-calendar-shortcut">
    <button type="button" onClick={download}>
      <CalendarClock size={20} aria-hidden="true" />
      {shortcut[language]} (.ics)
    </button>
    {message && <p role="status">{message}</p>}
  </div>;
  return <section style={{background:'var(--agenda-surface)',padding:'14px',borderRadius:12,marginBottom:12}}>
    <strong style={{display:'flex',gap:8,alignItems:'center',fontSize:'.9rem'}}><CalendarClock size={18} aria-hidden="true"/>{copy.title}</strong>
    <p style={{fontSize:'.84rem',lineHeight:1.45,marginTop:6}}>{copy.intro}</p>
    {!!selected.length && <button type="button" onClick={download} style={{width:'100%',marginTop:10,background:'var(--agenda-accent)',color:'white',border:0,borderRadius:10,fontWeight:700,fontSize:'.85rem'}}>{copy.download} (.ics)</button>}
    {message && <p role="status" style={{fontSize:'.84rem',lineHeight:1.45,marginTop:8}}>{message}</p>}
  </section>;
}
