import { useMemo, useSyncExternalStore } from 'react';
import { announcedArtistKey, canonicalArtistSource } from '../data/artistIdentity.mjs';
import type { FestivalEdition } from '../data/festivalData';
import type { CatalogProgramme } from './festivalCatalog';
import { storage } from './storage';

export const announcedAgendaKey = 'af_agenda_announced_v1';
const changeEvent = 'af-agenda-selection-change';
export type AgendaReference = { editionId: string; name: string; url: string };
export type AgendaAppearance = AgendaReference & { festival: string; programme?: CatalogProgramme };
export type AgendaSelection = AgendaReference & { festival: string; date?: string; stage?: string; savedAt: number };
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
          (item.stage !== undefined && !validText(item.stage, 400))) return null;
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
function subscribe(refresh: () => void) {
  const onStorage = (event: StorageEvent) => { if (!event.key || event.key === announcedAgendaKey || /^af_.+_favorites$/.test(event.key)) refresh(); };
  window.addEventListener(changeEvent, refresh);
  window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(changeEvent, refresh); window.removeEventListener('storage', onStorage); };
}
export function readAnnouncedAgenda() { return parse(snapshot()) ?? []; }
export function useAnnouncedAgenda() {
  const raw = useSyncExternalStore(subscribe, snapshot, emptySnapshot);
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
  if (items.some(item => agendaSelectionKey(item) === key)) return save(items.filter(item => agendaSelectionKey(item) !== key));
  const { editionId, name, url, festival, programme } = appearance;
  return save([...items, { editionId, name, url, festival, savedAt: Date.now(),
    ...(validDate(programme?.date) ? { date: programme.date, ...(validText(programme.stage, 400) ? { stage: programme.stage } : {}) } : {}) }]);
}
export function removeAgendaAppearance(ref: AgendaReference) {
  const items = parse(snapshot());
  if (!items) return 'invalid';
  const key = agendaSelectionKey(ref);
  if (!items.some(item => agendaSelectionKey(item) === key)) return 'saved';
  return save(items.filter(item => agendaSelectionKey(item) !== key));
}
export function resolveAgendaSelections(items: readonly AgendaSelection[], appearances: readonly AgendaAppearance[]): ResolvedSelection[] {
  const byKey = new Map(appearances.map(appearance => [agendaSelectionKey(appearance), appearance]));
  return items.map(item => {
    const current = byKey.get(agendaSelectionKey(item));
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

// Existing timed selections remain canonical in their original edition keys.
// No destructive copy or second source of truth; old links and reminders continue to work.
export function readScheduledAgenda(editionId: string): string[] {
  const raw = storage.getJson<unknown>(`af_${editionId}_favorites`, []);
  return Array.isArray(raw) ? [...new Set(raw.filter((id): id is string => typeof id === 'string'))] : [];
}
export function removeScheduledAgenda(editionId: string, actId: string) {
  const key = `af_${editionId}_favorites`;
  const raw = storage.getJson<unknown>(key, []);
  if (!Array.isArray(raw)) return false;
  const persisted = storage.setJson(key, raw.filter(id => id !== actId));
  notify();
  return persisted;
}
export function hasEditionAgenda(edition: FestivalEdition, selected: readonly AgendaSelection[]) {
  return readScheduledAgenda(edition.config.edicionId).length > 0 || selected.some(item => item.editionId === edition.config.edicionId);
}
