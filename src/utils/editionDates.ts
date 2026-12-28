type Period = { year: number; startDate: string; endDate: string };

export function hasEnded(period: Period, today: string) {
  return period.endDate ? period.endDate < today : period.year < Number(today.slice(0,4));
}

export function dateOrder(a: Period, b: Period) {
  return a.year - b.year || Number(!a.startDate) - Number(!b.startDate) || a.startDate.localeCompare(b.startDate);
}
