import type { Act } from '../data/festivalData';

export const FAVORITE_REMINDER_MINUTES = 15;

export interface FavoriteReminder {
  act: Act;
  startsAt: Date;
}

const formatters = new Map<string, Intl.DateTimeFormat>();
const instants = new Map<string, number>();
const invalid = () => new Date(NaN);

// Convert an official civil time at the venue to an instant, without guessing
// at missing or repeated wall-clock times during daylight-saving transitions.
export function venueTime(date: string, time: string, zone?: string, nextDay = false): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return invalid();
  const [y, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  const civil = new Date(Date.UTC(y, m - 1, d));
  if (civil.toISOString().slice(0, 10) !== date) return invalid();
  if (nextDay) civil.setUTCDate(civil.getUTCDate() + 1);
  if (!zone) return new Date(civil.getUTCFullYear(), civil.getUTCMonth(), civil.getUTCDate(), h, min);
  const key = JSON.stringify([date, time, zone, nextDay]);
  const cached = instants.get(key);
  if (cached !== undefined) return new Date(cached);
  try {
    let formatter = formatters.get(zone);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
      formatters.set(zone, formatter);
    }
    const localAsUtc = (instant: number) => {
      const parts = Object.fromEntries(formatter.formatToParts(new Date(instant)).map(part => [part.type, Number(part.value)]));
      return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
    };
    const target = civil.getTime() + (h * 60 + min) * 60_000;
    const offsets = new Set([-36, 0, 36].map(hours => {
      const sample = target + hours * 3_600_000;
      return localAsUtc(sample) - sample;
    }));
    const matches = [...offsets].map(offset => target - offset).filter(instant => localAsUtc(instant) === target);
    const instant = matches.length === 1 ? matches[0] : NaN;
    if (instants.size >= 4096) instants.clear();
    instants.set(key, instant);
    return new Date(instant);
  } catch { return invalid(); }
}

export const getActStartTime = (act: Act, dayEndHour: number, zone?: string, day = act.id.substring(0, 10)): Date =>
  venueTime(day, act.start, zone, Number(act.start.split(':')[0]) < dayEndHour);

export const getActEndTime = (act: Act, dayEndHour: number, zone?: string, day = act.id.substring(0, 10)): Date => {
  const overnight = Number(act.start.split(':')[0]) < dayEndHour || act.end < act.start;
  const end = venueTime(day, act.end, zone, overnight);
  return end > getActStartTime(act, dayEndHour, zone, day) ? end : invalid();
};

export const findDueFavoriteReminders = (
  acts: Act[],
  getStartTime: (act: Act) => Date,
  now: Date,
  sentIds: ReadonlySet<string>,
  leadMinutes = FAVORITE_REMINDER_MINUTES,
): FavoriteReminder[] => {
  const nowMs = now.getTime();
  const leadMs = leadMinutes * 60 * 1000;

  return acts
    .filter((act) => !sentIds.has(act.id))
    .map((act) => ({ act, startsAt: getStartTime(act) }))
    .filter(({ startsAt }) => {
      const remainingMs = startsAt.getTime() - nowMs;
      return remainingMs >= 0 && remainingMs <= leadMs;
    })
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
};
