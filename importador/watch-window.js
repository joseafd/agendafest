// Calendar days in the venue's time zone, including the last festival day.
const pilots = {
  'roadburn-2027': ['2027-04-15','2027-04-18','Europe/Amsterdam'],
  'resurrection-fest-2027': ['2027-06-30','2027-07-03','Europe/Madrid'],
  'karm-ygeddon-metal-festival-2027': ['2027-04-29','2027-05-01','Europe/Oslo'],
};

function localDay(now, zone) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: zone || 'Europe/Madrid' }).format(now);
}

function due(entry, mode, now) {
  if (mode === 'daily') return true;
  const [start, end, zone] = pilots[entry.id] || [entry.startDate, entry.endDate, entry.timezone];
  const day = localDay(now, zone);
  return day <= end && (Date.parse(start) - Date.parse(day)) / 86400000 <= (mode === 'half' ? 30 : 5);
}

module.exports = { due, localDay };
