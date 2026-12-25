import { CalendarPlus, CalendarCheck } from 'lucide-react';
import type { Language } from '../utils/translations';
import { agendaSelectionKey, agendaStorageIssue, toggleAgendaAppearance } from '../services/agendaSelections';
import type { AgendaAppearance, AgendaSelection } from '../services/agendaSelections';
import './AgendaSelection.css';

export const agendaLabels = {
  es: { save: 'Guardar en Mi agenda', remove: 'Quitar de Mi agenda', selected: 'Mi selección', complete: 'Horarios completos', day: 'Día pendiente', time: 'Horario pendiente', stage: 'Escenario pendiente', unavailable: 'Últimos datos guardados · sin confirmación actual', empty: 'Todavía no tienes actuaciones guardadas en esta edición.', official: 'Fuente oficial', session: 'No se ha podido guardar de forma permanente. Los cambios se mantienen solo en esta sesión.', invalid: 'No se pueden leer las selecciones guardadas. Se conservan sin modificarlas.', unknown: 'Selección sin datos disponibles', cancelled: 'Actuación cancelada', previous: 'Último horario guardado · pendiente de confirmación', choose: 'Elige la actuación correspondiente', uncertain: 'Identidad no verificada; comprueba la coincidencia', changed: 'Horario o escenario actualizado', pendingConflicts: 'Solapes pendientes de comprobar para las actuaciones sin horario confirmado', overlaps: 'Solapamientos', venueTime: 'Hora local del recinto' },
  en: { save: 'Save to My schedule', remove: 'Remove from My schedule', selected: 'My selection', complete: 'Full schedule', day: 'Day pending', time: 'Set time pending', stage: 'Stage pending', unavailable: 'Last saved details · not currently confirmed', empty: 'You haven’t saved any shows for this edition yet.', official: 'Official source', session: 'Could not save permanently. Changes are kept for this session only.', invalid: 'Saved selections could not be read. They have been left unchanged.', unknown: 'Selection with no available data', cancelled: 'Cancelled show', previous: 'Last saved schedule · confirmation pending', choose: 'Choose the corresponding show', uncertain: 'Unverified identity; check the match', changed: 'Time or stage updated', pendingConflicts: 'Overlap checks pending for shows without confirmed times', overlaps: 'Overlaps', venueTime: 'Venue local time' },
  fr: { save: 'Ajouter à Mon agenda', remove: 'Retirer de Mon agenda', selected: 'Ma sélection', complete: 'Horaires complets', day: 'Jour à confirmer', time: 'Horaire à confirmer', stage: 'Scène à confirmer', unavailable: 'Dernières données enregistrées · non confirmées actuellement', empty: 'Vous n’avez pas encore enregistré de concerts pour cette édition.', official: 'Source officielle', session: 'Enregistrement permanent impossible. Les modifications restent dans cette session uniquement.', invalid: 'Les sélections enregistrées sont illisibles. Elles sont conservées sans modification.', unknown: 'Sélection sans données disponibles', cancelled: 'Concert annulé', previous: 'Dernier horaire enregistré · à confirmer', choose: 'Choisissez le concert correspondant', uncertain: 'Identité non vérifiée ; vérifiez la correspondance', changed: 'Horaire ou scène mis à jour', pendingConflicts: 'Chevauchements à vérifier pour les concerts sans horaire confirmé', overlaps: 'Chevauchements', venueTime: 'Heure locale du festival' },
};

export function AgendaAppearanceToggle({ appearance, selected, language, compact = false }: {
  appearance: AgendaAppearance; selected: readonly AgendaSelection[]; language: Language; compact?: boolean;
}) {
  const key = agendaSelectionKey(appearance);
  if (!key) return null;
  const saved = selected.some(item => agendaSelectionKey(item) === key);
  const label = agendaLabels[language][saved ? 'remove' : 'save'];
  const Icon = saved ? CalendarCheck : CalendarPlus;
  return <button type="button" className={compact ? 'af-agenda-toggle af-agenda-compact' : 'af-agenda-toggle'}
    aria-pressed={saved} aria-label={`${label}: ${appearance.name} · ${appearance.festival}`} title={label}
    disabled={agendaStorageIssue() === 'invalid'} onClick={() => toggleAgendaAppearance(appearance)}>
    <Icon size={20} aria-hidden="true" />{!compact && <span>{label}</span>}
  </button>;
}
export function AgendaStorageNotice({ language, sessionOnly = false }: { language: Language; sessionOnly?: boolean }) {
  const issue = agendaStorageIssue() ?? (sessionOnly ? 'session' : undefined);
  return issue ? <p className="af-agenda-storage-notice" role="status">{agendaLabels[language][issue]}</p> : null;
}
