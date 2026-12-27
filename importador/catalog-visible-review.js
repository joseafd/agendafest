// Studio-only fallback for sites exposing edition/programme information as
// visible HTML rather than as schema.org events. No publishing or monitoring.
const clean = value => String(value ?? '').replace(/[\u200B-\u200D\uFEFF]/gu, '').replace(/\s+/gu, ' ').trim();
const fold = value => clean(value).toLocaleLowerCase('en');
const months = 'January February March April May June July August September October November December'.split(' ');
const month = value => months.findIndex(m => fold(m) === fold(value)) + 1;
const weekdays = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
const countries = { Norway: ['NO', 'Europe/Oslo'], Sweden: ['SE', 'Europe/Stockholm'], Finland: ['FI', 'Europe/Helsinki'], Denmark: ['DK', 'Europe/Copenhagen'], Germany: ['DE', 'Europe/Berlin'], France: ['FR', 'Europe/Paris'], Belgium: ['BE', 'Europe/Brussels'], Netherlands: ['NL', 'Europe/Amsterdam'], Spain: ['ES', 'Europe/Madrid'], 'United Kingdom': ['GB', 'Europe/London'] };

// Text in rich-text blocks may be separated by <br> rather than separate <p>.
function lines($) {
  const rows = [];
  const walk = (node, parts) => {
    if (node.type === 'text') parts.push(node.data);
    else if (node.name === 'br') parts.push('\n');
    else for (const child of node.children ?? []) walk(child, parts);
  };
  $('h1,h2,h3,h4,h5,h6,p,li,[role="heading"]').each((_, node) => {
    if ($(node).find('h1,h2,h3,h4,h5,h6,p,li,[role="heading"]').length) return;
    const parts = []; walk(node, parts);
    rows.push(...parts.join('').split(/\n/u).map(clean).filter(Boolean));
  });
  return rows;
}

function linkedPage($, base, label) {
  const matches = new Set();
  $('a[href]').each((_, node) => {
    const a = $(node);
    if (![a.text(), a.attr('aria-label')].some(value => label.test(clean(value)))) return;
    try {
      const url = new URL(a.attr('href'), base);
      if (url.origin === new URL(base).origin && !url.search && !url.username && !url.password) {
        url.hash = ''; if (url.href !== base) matches.add(url.href);
      }
    } catch { /* unreadable link */ }
  });
  return matches.size === 1 ? [...matches][0] : '';
}

function date(year, m, d) {
  const value = `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value ? value : '';
}

function header($) {
  const matches = new Map();
  const pattern = /^([\p{L}\p{M}][\p{L}\p{M} .'-]{0,69}?)\s+(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]+)\s+(?:to|[-–—])\s+(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]+)\s+(20\d{2})$/iu;
  for (const row of lines($)) {
    const m = pattern.exec(row); if (!m) continue;
    const startDate = date(m[6], month(m[3]), m[2]), endDate = date(m[6], month(m[5]), m[4]);
    const duration = (Date.parse(endDate) - Date.parse(startDate)) / 86400000;
    if (!startDate || !endDate || duration < 0 || duration > 6) continue;
    matches.set(JSON.stringify([fold(m[1]), startDate, endDate]), { locality: m[1], startDate, endDate });
  }
  return matches.size === 1 ? [...matches.values()][0] : null;
}

const sameHeader = (a, b) => b && fold(a.locality) === fold(b.locality) && a.startDate === b.startDate && a.endDate === b.endDate;
const clock = (h, m) => Number(h) < 24 && Number(m) < 60 ? `${h.padStart(2, '0')}:${m}` : '';

function readSchedule($, period, url) {
  if (!sameHeader(period, header($))) throw new Error('Horarios: la cabecera no coincide con la edición consultada.');
  const days = new Set(), artists = [], seen = new Set();
  let day = '', stage = '', started = false;
  for (const row of lines($)) {
    const heading = /^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s+(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]+)$/i.exec(row);
    if (heading) {
      day = date(period.startDate.slice(0, 4), month(heading[3]), heading[2]);
      if (!day || day < period.startDate || day > period.endDate || fold(weekdays[new Date(day).getUTCDay()]) !== fold(heading[1])) throw new Error('Horarios: día fuera de la edición o contradictorio.');
      days.add(day); stage = ''; started = true; continue;
    }
    if (!started) continue;
    const stageLabel = /^(.{1,70}?)\s+[-–—]\s+(?:main|small|second|outdoor|indoor) stage$/i.exec(row);
    if (stageLabel) { stage = clean(stageLabel[1]); continue; }
    const slot = /^(\d{1,2})[.:](\d{2})\s*[-–—]\s*(\d{1,2})[.:](\d{2})\s*[-–—]\s*(.+)$/u.exec(row);
    if (!slot) continue;
    const startTime = clock(slot[1], slot[2]), endTime = clock(slot[3], slot[4]), name = clean(slot[5]);
    const key = `${day}|${fold(name)}`;
    if (!stage || !startTime || !endTime || startTime === endTime || !name || name.length > 150 || seen.has(key)) throw new Error('Horarios: actuación duplicada o sin escenario/hora válidos.');
    seen.add(key); artists.push({ name, url, programme: { date: day, stage, startTime, endTime } });
  }
  const expectedDays = (Date.parse(period.endDate) - Date.parse(period.startDate)) / 86400000 + 1;
  if (!artists.length || days.size !== expectedDays || [...days].some(day => !artists.some(a => a.programme.date === day))) throw new Error('Horarios: no se han obtenido actuaciones de todos los días anunciados.');
  return artists;
}

async function reviewVisibleFestival(home, profile, getPage) {
  const period = header(home);
  const rawName = clean(home('meta[property="og:title"]').attr('content') || home('title').text());
  const name = rawName.replace(/\s*[-|–]?\s*20\d{2}$/, '').trim();
  const travelUrl = linkedPage(home, profile.source, /^(?:travel info|travel information|practical info|getting here|location)$/i);
  if (!period || !/\bfestival\b/i.test(name) || name.length > 150 || !travelUrl) return null;
  const travel = await getPage(travelUrl);
  if (!sameHeader(period, header(travel))) return null;
  // Require the location statement to link the festival name, locality and
  // country in the same paragraph; not merely infer from a domain suffix.
  const locations = lines(travel).filter(row => fold(row).includes(fold(name)) && fold(row).includes(fold(period.locality)) && /\b(?:takes place|is held|located|situated)\b/i.test(row));
  const nations = Object.keys(countries).filter(nation => locations.some(row => new RegExp(`\\b${nation}\\b`, 'i').test(row)));
  if (nations.length !== 1) return null;
  const [country, timezone] = countries[nations[0]];
  const locality = period.locality === period.locality.toUpperCase() ? locations[0].match(new RegExp(period.locality.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu'))?.[0] ?? period.locality : period.locality;
  const schedule = linkedPage(home, profile.source, /^(?:schedule|playing schedule|timetable|running order)$/i);
  const genres = ['metal','rock','punk','hardcore','jazz','blues'].filter(genre => new RegExp(`\\b${genre}\\b`, 'i').test(name));
  const edition = { id: `${profile.id}-${period.startDate.slice(0, 4)}`, festivalId: profile.id, name, ...period, locality, country, timezone, venue: '', region: '', genres, source: profile.source, lineup: schedule, reviewOnly: true, evidence: { dates: profile.source, location: travelUrl, ...(genres.length && { genres: profile.source }) } };
  if (schedule) {
    try { edition.lineupWatch = { artists: readSchedule(await getPage(schedule), period, schedule) }; }
    catch (error) { edition.intakeScheduleIssue = error.message; }
  }
  return { edition, home };
}

module.exports = { reviewVisibleFestival, readSchedule, header };
