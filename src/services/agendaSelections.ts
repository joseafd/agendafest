import { currentActId } from '../data/scheduledActAliases';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { announcedArtistKey, canonicalArtistSource } from '../data/artistIdentity.mjs';
import type { FestivalEdition } from '../data/festivalData';
import type { CatalogProgramme } from './festivalCatalog';
import { storage } from './storage';

export const announcedAgendaKey = 'af_agenda_announced_v1';
const changeEvent = 'af-agenda-selection-change';
export type AgendaReference = { editionId: string; name: string; url: string };
export type AgendaAppearance = AgendaReference & { festival: string; programme?: CatalogProgramme };
export type ScheduledLink = { actId: string; day: string; band: string; stage: string; start: string; end: string; manual: boolean; changed?: boolean; suspended?: boolean };
export type AgendaSelection = AgendaReference & { festival: string; date?: string; stage?: string; savedAt: number; link?: ScheduledLink; cancelled?: string };
export type ResolvedSelection = AgendaSelection & { unavailable: boolean };

export function agendaSelectionKey(ref: AgendaReference) {
  const appearance = announcedArtistKey(ref.name, ref.url);
  return ref.editionId && appearance ? JSON.stringify([ref.editionId, appearance]) : '';
}
const validDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const validText = (value: unknown, limit: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= limit;

const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
function validLink(value: unknown): value is ScheduledLink {
  const link = value as ScheduledLink | undefined;
  return !!link && validText(link.actId, 500) && validDate(link.day) && validText(link.band, 400) &&
    validText(link.stage, 400) && clock.test(link.start) && clock.test(link.end) && typeof link.manual === 'boolean' &&
    (link.changed === undefined || typeof link.changed === 'boolean') && (link.suspended === undefined || typeof link.suspended === 'boolean');
}
function decode(raw: string | null): AgendaSelection[] | null {
  if (raw === null) return [];
  try {
    const value = JSON.parse(raw);
    if (value?.version !== 1 || !Array.isArray(value.items)) return null;
    const items = new Map<string, AgendaSelection>();
    for (const item of value.items) {
      if (!item || !validText(item.editionId, 200) || !validText(item.name, 400) ||
          !validText(item.festival, 400) || !canonicalArtistSource(item.url) ||
          !Number.isFinite(item.savedAt) || (item.date !== undefined && !validDate(item.date)) ||
          (item.stage !== undefined && !validText(item.stage, 400)) ||
          (item.link !== undefined && !validLink(item.link)) || (item.cancelled !== undefined && !canonicalArtistSource(item.cancelled))) return null;
      const key = agendaSelectionKey(item);
      if (!key || items.has(key)) return null;
      items.set(key, item);
    }
    return [...items.values()];
  } catch { return null; }
}
let lastRaw: string | null | undefined;
let lastParsed: AgendaSelection[] | null = null;
function parse(raw: string | null) {
  if (raw !== lastRaw) { lastRaw = raw; lastParsed = decode(raw); }
  return lastParsed;
}
const snapshot = () => storage.getString(announcedAgendaKey);
const emptySnapshot = () => null;
function notify() { if (typeof window !== 'undefined') window.dispatchEvent(new Event(changeEvent)); }
export function subscribeAgenda(refresh: () => void) {
  const onStorage = (event: StorageEvent) => { if (!event.key || event.key === announcedAgendaKey || /^af_.+_favorites$/.test(event.key)) refresh(); };
  window.addEventListener(changeEvent, refresh);
  window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(changeEvent, refresh); window.removeEventListener('storage', onStorage); };
}
export function readAnnouncedAgenda() { return parse(snapshot()) ?? []; }
export function useAnnouncedAgenda() {
  const raw = useSyncExternalStore(subscribeAgenda, snapshot, emptySnapshot);
  return useMemo(() => parse(raw) ?? [], [raw]);
}
export function agendaStorageIssue() {
  return parse(snapshot()) === null ? 'invalid' : storage.isSessionOnly(announcedAgendaKey) ? 'session' : undefined;
}
function save(items: AgendaSelection[]) {
  const persisted = storage.setJson(announcedAgendaKey, { version: 1, items });
  notify();
  return persisted ? 'saved' : 'session';
}
export function toggleAgendaAppearance(appearance: AgendaAppearance) {
  const key = agendaSelectionKey(appearance);
  const items = parse(snapshot());
  if (!key || !items || !validText(appearance.name, 400) || !validText(appearance.editionId, 200) || !validText(appearance.festival, 400)) return 'invalid';
  if (items.some(item => agendaSelectionKey(item) === key)) return removeAgendaAppearance(appearance);
  const { editionId, name, url, festival, programme } = appearance;
  return save([...items, { editionId, name, url, festival, savedAt: Date.now(),
    ...(validDate(programme?.date) ? { date: programme.date, ...(validText(programme.stage, 400) ? { stage: programme.stage } : {}) } : {}) }]);
}
export function removeAgendaAppearance(ref: AgendaReference) {
  const items = parse(snapshot());
  if (!items) return 'invalid';
  const key = agendaSelectionKey(ref);
  const item = items.find(item => agendaSelectionKey(item) === key);
  if (!item) return 'saved';
  if (item.link) {
    // Remove the logical scheduled selection from both representations, if it
    // was also saved independently before the appearance was linked.
    const persisted = removeScheduledAgenda(item.editionId, item.link.actId, true);
    return persisted ? 'saved' : 'session';
  }
  return save(items.filter(item => agendaSelectionKey(item) !== key));
}
export function resolveAgendaSelections(items: readonly AgendaSelection[], appearances: readonly AgendaAppearance[]): ResolvedSelection[] {
  const byKey = new Map(appearances.map(appearance => [agendaSelectionKey(appearance), appearance]));
  return items.map(item => {
    const current = byKey.get(agendaSelectionKey(item));
    if (item.cancelled || item.link) return { ...item, unavailable: !current && !item.cancelled };
    if (!current) return { ...item, unavailable: true };
    const programme = current.programme;
    const date = validDate(programme?.date) ? programme.date : item.date;
    const stage = validDate(programme?.date)
      ? (validText(programme.stage, 400) ? programme.stage : programme.date === item.date ? item.stage : undefined)
      : item.stage;
    return { ...item, date, stage, unavailable: false };
  });
}
// Keep the last confirmed assignment only for exact linked appearances.
// Never erase a selection because a source is missing or incomplete.
export function refreshAgendaSnapshots(appearances: readonly AgendaAppearance[]) {
  const entries = parse(snapshot());
  if (!entries || !entries.length) return;
  const resolved = resolveAgendaSelections(entries, appearances).map(({ unavailable: _unavailable, ...item }) => item);
  if (resolved.some((item, index) => item.date !== entries[index].date || item.stage !== entries[index].stage)) save(resolved);
}

// Keep the original announcement as the canonical selection even after linking
// a verified show. Ordinary timed favorites retain their original legacy keys.
// The union is the single effective view for programme, global agenda and reminders.
function legacyKey(editionId: string) { return `af_${editionId}_favorites`; }
function readLegacy(editionId: string): string[] | null {
  const raw = storage.getString(legacyKey(editionId));
  if (raw === null) return [];
  try {
    const ids: unknown = JSON.parse(raw);
    return Array.isArray(ids) && ids.every(id => typeof id === 'string') ? [...new Set(ids.map(id => currentActId(editionId, id)))] : null;
  } catch { return null; }
}

export function readScheduledAgenda(editionId: string): string[] {
  const entries = readAnnouncedAgenda().filter(item => item.editionId === editionId && item.link);
  const cancelled = new Set(entries.filter(item => item.cancelled || item.link?.suspended).map(item => item.link!.actId));
  return [...new Set([...(readLegacy(editionId) ?? []), ...entries.filter(item => !item.cancelled && !item.link?.suspended).map(item => item.link!.actId)])]
    .filter(id => !cancelled.has(id));
}
export function writeScheduledAgenda(editionId: string, ids: string[], removeCancelled = false): boolean {
  const legacy = readLegacy(editionId);
  const entries = parse(snapshot());
  if (!legacy || !entries) return false;
  const desired = new Set(ids);
  const linked = entries.filter(item => item.editionId === editionId && item.link);
  const linkedIds = new Set(linked.map(item => item.link!.actId));
  // Do not duplicate a linked selection in legacy storage. Retain independently
  // saved legacy selections until the user actually removes them.
  const nextLegacy = [...new Set([...ids.filter(id => !linkedIds.has(id) || legacy.includes(id)),
    ...legacy.filter(id => !removeCancelled && linked.some(item => (item.cancelled || item.link?.suspended) && item.link!.actId === id))])];
  const nextEntries = entries.filter(item => item.editionId !== editionId || !item.link ||
    ((item.cancelled || item.link.suspended) && !removeCancelled) || desired.has(item.link.actId));
  const legacySaved = JSON.stringify(nextLegacy) === JSON.stringify(legacy) || storage.setJson(legacyKey(editionId), nextLegacy);
  const linkedSaved = nextEntries.length === entries.length || save(nextEntries) === 'saved';
  notify();
  return legacySaved && linkedSaved;
}
export function removeScheduledAgenda(editionId: string, actId: string, removeCancelled = false) {
  // Retain every other cancelled record; removal applies only to the exact ID.
  if (removeCancelled) {
    const entries = parse(snapshot());
    const legacy = readLegacy(editionId);
    if (!entries || !legacy) return false;
    const remaining = entries.filter(item => item.editionId !== editionId || item.link?.actId !== actId);
    const legacySaved = !legacy.includes(actId) || storage.setJson(legacyKey(editionId), legacy.filter(id => id !== actId));
    const linkedSaved = remaining.length === entries.length || save(remaining) === 'saved';
    notify();
    return legacySaved && linkedSaved;
  }
  return writeScheduledAgenda(editionId, readScheduledAgenda(editionId).filter(id => id !== actId));
}
export function useScheduledAgenda(editionId: string): [string[], (value: string[] | ((current: string[]) => string[])) => void] {
  const getSnapshot = useCallback(() => JSON.stringify(readScheduledAgenda(editionId)), [editionId]);
  const raw = useSyncExternalStore(subscribeAgenda, getSnapshot, () => '[]');
  const ids = useMemo(() => JSON.parse(raw) as string[], [raw]);
  const set = useCallback((value: string[] | ((current: string[]) => string[])) => {
    writeScheduledAgenda(editionId, typeof value === 'function' ? value(readScheduledAgenda(editionId)) : value);
  }, [editionId]);
  return [ids, set];
}

export function linkAgendaSelection(ref: AgendaReference, link: ScheduledLink) {
  if (!validLink(link)) return 'invalid';
  const entries = parse(snapshot());
  if (!entries) return 'invalid';
  const key = agendaSelectionKey(ref);
  const original = entries.find(item => agendaSelectionKey(item) === key);
  if (!original || original.cancelled) return 'invalid';
  // A re-assigned identifier does not erase the previous selection; it updates
  // its linked snapshot only after validation by the reconciliation service.
  const next = { ...original, link, date: link.day, stage: link.stage };
  return JSON.stringify(original) === JSON.stringify(next) ? 'saved' : save(entries.map(item => agendaSelectionKey(item) === key ? next : item));
}
export function markAgendaCancellation(ref: AgendaReference, source?: string) {
  if (source !== undefined && !canonicalArtistSource(source)) return;
  const entries = parse(snapshot());
  if (!entries) return;
  const key = agendaSelectionKey(ref);
  const item = entries.find(entry => agendaSelectionKey(entry) === key);
  if (!item || item.cancelled === source) return;
  const next = { ...item };
  if (source) next.cancelled = source;
  else delete next.cancelled;
  save(entries.map(entry => agendaSelectionKey(entry) === key ? next : entry));
}
export function hasEditionAgenda(edition: FestivalEdition, selected: readonly AgendaSelection[]) {
  return readScheduledAgenda(edition.config.edicionId).length > 0 || selected.some(item => item.editionId === edition.config.edicionId);
}

export { decode as decodeAnnouncedAgenda };
