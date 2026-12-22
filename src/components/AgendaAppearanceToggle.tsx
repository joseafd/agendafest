import { CalendarPlus, CalendarCheck } from 'lucide-react';
import type { Language } from '../utils/translations';
import { agendaSelectionKey, agendaStorageIssue, toggleAgendaAppearance } from '../services/agendaSelections';
import type { AgendaAppearance, AgendaSelection } from '../services/agendaSelections';
import './AgendaSelection.css';

export const agendaLabels = {
  es: { save: 'Guardar en Mi agenda', remove: 'Quitar de Mi agenda', selected: 'Mi selección', complete: 'Programa completo', day: 'Día pendiente', time: 'Horario pendiente', stage: 'Escenario pendiente', unavailable: 'Últimos datos guardados · sin confirmación actual', empty: 'Todavía no tienes actuaciones guardadas en esta edición.', official: 'Fuente oficial', session: 'No se ha podido guardar de forma permanente. Los cambios se mantienen solo en esta sesión.', invalid: 'No se pueden leer las selecciones guardadas. Se conservan sin modificarlas.', unknown: 'Selección sin datos disponibles' },
  en: { save: 'Save to My schedule', remove: 'Remove from My schedule', selected: 'My selection', complete: 'Full programme', day: 'Day pending', time: 'Set time pending', stage: 'Stage pending', unavailable: 'Last saved details · not currently confirmed', empty: 'You haven’t saved any shows for this edition yet.', official: 'Official source', session: 'Could not save permanently. Changes are kept for this session only.', invalid: 'Saved selections could not be read. They have been left unchanged.', unknown: 'Selection with no available data' },
  fr: { save: 'Ajouter à Mon agenda', remove: 'Retirer de Mon agenda', selected: 'Ma sélection', complete: 'Programme complet', day: 'Jour à confirmer', time: 'Horaire à confirmer', stage: 'Scène à confirmer', unavailable: 'Dernières données enregistrées · non confirmées actuellement', empty: 'Vous n’avez pas encore enregistré de concerts pour cette édition.', official: 'Source officielle', session: 'Enregistrement permanent impossible. Les modifications restent dans cette session uniquement.', invalid: 'Les sélections enregistrées sont illisibles. Elles sont conservées sans modification.', unknown: 'Sélection sans données disponibles' },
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
