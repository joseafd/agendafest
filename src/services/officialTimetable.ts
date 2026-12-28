import type { FestivalEdition } from '../data/festivalData';
import { storage } from './storage';
import acts from '../../importador/karmoy-acts.json';

const key = 'agendafest:official-timetable:v1';
const editionId = 'karm-ygeddon-metal-festival-2027';
const ids = new Set(Object.values(acts));
type Row = {id:string; day:string; stage:string; start:string; end:string};
type Table = {editionId:string; source:string; updatedAt:string; rows:Row[]};

function minutes(value:string) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return NaN;
  const [h,m] = value.split(':').map(Number);
  return ((h+12)%24)*60+m;
}

function valid(value:unknown): value is Table {
  const t = value as Table;
  if (t?.editionId !== editionId || t.source !== 'https://www.karmoygeddon.no/schedule' ||
      typeof t.updatedAt !== 'string' || !Number.isFinite(Date.parse(t.updatedAt)) ||
      !Array.isArray(t.rows) || t.rows.length !== ids.size) return false;
  const seen = new Set<string>();
  return t.rows.every((r,i) => {
    if (!ids.has(r?.id) || seen.has(r.id) || !['Gassco Stage','Ovenpaa'].includes(r.stage) ||
        !['2027-04-29','2027-04-30','2027-05-01'].includes(r.day)) return false;
    seen.add(r.id);
    const start = minutes(r.start), end = minutes(r.end);
    return start < end && end <= 960 && !t.rows.slice(0,i).some(other =>
      other.day === r.day && other.stage === r.stage && minutes(other.start) < end && minutes(other.end) > start);
  });
}

export function initialTimetable() {
  const saved:unknown = storage.getJson(key,null);
  return valid(saved) ? saved : null;
}

export function cacheTimetable(value:unknown) {
  const previous = initialTimetable();
  if (!valid(value) || previous && Date.parse(previous.updatedAt) >= Date.parse(value.updatedAt)) return previous;
  storage.setJson(key,value);
  return value;
}

export function applyTimetable(data:Record<string,FestivalEdition> | null, table:Table | null) {
  if (!data || !table) return data;
  const pair = Object.entries(data).find(([,e]) => e.config.edicionId === editionId);
  if (!pair) return data;
  const [id,edition] = pair;
  const original = new Map(edition.days.flatMap(d => d.acts.map(a => [a.id,a] as const)));
  if (original.size !== ids.size || table.rows.some(r => !original.has(r.id) ||
      !edition.days.some(d => d.id === r.day && d.stages.includes(r.stage)))) return data;
  const days = edition.days.map(day => ({...day, acts:table.rows.filter(r => r.day === day.id).map(r => {
    const startMinutes = minutes(r.start), endMinutes = minutes(r.end);
    return {...original.get(r.id)!,stage:r.stage,start:r.start,end:r.end,startMinutes,endMinutes,duration:endMinutes-startMinutes};
  }).sort((a,b) => a.startMinutes-b.startMinutes)}));
  return {...data,[id]:{...edition,days}};
}
