import { useEffect, useRef } from 'react';
import { Clock, Plus, CalendarCheck } from 'lucide-react';
import { ScheduledArtworkForAct } from './ScheduledArtistArtwork';
import './FavoriteConflictDialog.css';
import type { Act } from '../data/festivalData';
import type { ScheduleConflict } from '../services/scheduleConflicts';
import type { Language } from '../utils/translations';

interface FavoriteConflictDialogProps {
  editionId: string;
  candidate: Act;
  conflicts: ScheduleConflict[];
  language: Language;
  onReplace: () => void;
  onKeepAll: () => void;
  onCancel: () => void;
}

const labels = {
  es: {
    title: 'Solape de horarios',
    intro: 'En tu agenda', add: 'Quieres añadir',
    overlap: 'minutos de solape', single: 'minuto de solape',
    replace: 'Sustituir las bandas en conflicto',
    keep: 'Mantener todas',
    cancel: 'Cancelar',
  },
  en: {
    title: 'Schedule clash',
    intro: 'In your schedule', add: 'Adding',
    overlap: 'minutes overlapping', single: 'minute overlapping',
    replace: 'Replace conflicting bands',
    keep: 'Keep all',
    cancel: 'Cancel',
  },
  fr: {
    title: 'Conflit d’horaires',
    intro: 'Dans votre agenda', add: 'À ajouter',
    overlap: 'minutes de chevauchement', single: 'minute de chevauchement',
    replace: 'Remplacer les groupes en conflit',
    keep: 'Tout conserver',
    cancel: 'Annuler',
  },
} satisfies Record<Language, Record<string, string>>;

export const FavoriteConflictDialog = ({
  editionId,
  candidate,
  conflicts,
  language,
  onReplace,
  onKeepAll,
  onCancel,
}: FavoriteConflictDialogProps) => {
  const copy = labels[language];
  const modal = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const node = modal.current!;
    if (node.showModal) node.showModal();
    else node.open = true;
    cancel.current?.focus({ preventScroll: true });
    return () => node.close?.();
  }, []);

  const show = (act: Act, minutes?: number) => (
    <div className="af-clash-show" key={act.id}>
      <ScheduledArtworkForAct act={act} editionId={editionId} />
      <div>
        <strong>{act.band}</strong>
        <div><b>{act.start}–{act.end}</b> · {act.stage}</div>
        {minutes !== undefined && <span>{minutes} {minutes === 1 ? copy.single : copy.overlap}</span>}
      </div>
    </div>
  );

  return (
    <dialog ref={modal} className="af-clash" aria-labelledby="favorite-conflict-title"
      onCancel={event => { event.preventDefault(); onCancel(); }}
      onClick={event => { if (event.target === event.currentTarget) onCancel(); }}>
      <div className="af-clash-body">
        <h2 id="favorite-conflict-title"><Clock size={22} aria-hidden="true" />{copy.title}</h2>
        <div className="af-clash-list">
          <h3><Plus size={16} aria-hidden="true" />{copy.add}</h3>
          {show(candidate)}
          <h3><CalendarCheck size={16} aria-hidden="true" />{copy.intro}</h3>
          {conflicts.map(({ second, overlapMinutes }) => show(second, overlapMinutes))}
        </div>
        <div className="af-clash-actions">
          <button type="button" onClick={onKeepAll}>{copy.keep}</button>
          <button type="button" onClick={onReplace}>{copy.replace}</button>
          <button type="button" ref={cancel} onClick={onCancel}>{copy.cancel}</button>
        </div>
      </div>
    </dialog>
  );
};
