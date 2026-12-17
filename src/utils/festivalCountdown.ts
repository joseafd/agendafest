export type FestivalCountdown =
  | { status: 'upcoming'; days: number }
  | { status: 'today' | 'ongoing' | 'finished' };

const millisecondsPerDay = 86_400_000;

function civilDay(date: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
  const timestamp = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== date) return NaN;
  return timestamp / millisecondsPerDay;
}

// Turn an official date (not a gate-opening time) into midnight at the venue.
export function festivalStartInstant(date: string, timeZone: string): string | undefined {
  const day = civilDay(date);
  if (!Number.isFinite(day) || !timeZone) return;
  const target = day * millisecondsPerDay;
  try {
    const clock = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    let instant = target;
    for (let attempt = 0; attempt < 4; attempt++) {
      const parts = clock.formatToParts(instant);
      const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find(part => part.type === type)?.value);
      const wall = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'), value('second'));
      if (target === wall) return new Date(instant).toISOString();
      instant += target - wall;
    }
  } catch { /* No countdown without a valid local date. */ }
}

export function getFestivalCountdown(start: string, end: string, timeZone: string, now: Date): FestivalCountdown | null {
  const first = civilDay(start);
  const last = civilDay(end);
  if (!timeZone || !Number.isFinite(first) || !Number.isFinite(last) || last < first) return null;

  let today: number;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value;
    today = civilDay(`${part('year')}-${part('month')}-${part('day')}`);
  } catch {
    return null;
  }
  if (!Number.isFinite(today)) return null;
  if (today < first) return { status: 'upcoming', days: first - today };
  if (today === first) return { status: 'today' };
  return { status: today <= last ? 'ongoing' : 'finished' };
}
