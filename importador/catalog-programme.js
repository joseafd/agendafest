// Confirmed day/stage only, taken from the same official roster as the artist.
// No synthetic set times, no extra requests and no matching by artist name alone.
const dayMs = 86400000;
const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const normalized = value => clean(value).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const validDay = date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
const validStage = stage => typeof stage === 'string' && stage.length <= 100 &&
  /^[\p{L}\p{M}\p{N}\s&()+.'’/–-]+$/u.test(stage) && Boolean(stage.trim());

function editionDays(edition) {
  if (!validDay(edition.startDate) || !validDay(edition.endDate)) return [];
  const count = (Date.parse(edition.endDate) - Date.parse(edition.startDate)) / dayMs + 1;
  // Weekday-only labels cannot disambiguate events spanning more than a week.
  if (!Number.isInteger(count) || count < 1 || count > 7) return [];
  return Array.from({ length: count }, (_, index) =>
    new Date(Date.parse(edition.startDate) + index * dayMs).toISOString().slice(0, 10));
}

const weekdays = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
const label = (day, locale) => new Intl.DateTimeFormat(locale, {
  weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
}).format(new Date(day)).replace(/,/g, '');

function linkUrl(link, base) {
  try {
    const url = new URL(link.attr('href'), base);
    if (url.origin !== new URL(base).origin || url.username || url.password) return '';
    url.search = ''; url.hash = '';
    url.pathname = url.pathname.replace(/\/$/, '');
    return url.href;
  } catch { return ''; }
}

function collect(artists, base) {
  const known = new Map(artists.map(artist => [artist.url, artist]));
  const slots = new Map();
  return {
    add(link, name, date, stage) {
      const url = linkUrl(link, base);
      const artist = known.get(url);
      if (!artist || normalized(artist.name) !== normalized(name)) return;
      const slot = { date, ...(stage && validStage(stage) ? { stage } : {}) };
      const candidates = slots.get(url) ?? new Map();
      candidates.set(JSON.stringify(slot), slot);
      slots.set(url, candidates);
    },
    finish() {
      // Conflicting assignments are not resolved by list order or by name.
      return artists.map(artist => {
        const choices = slots.get(artist.url);
        return choices?.size === 1 ? { ...artist, programme: choices.values().next().value } : artist;
      });
    },
  };
}

function withGraspopProgramme($, edition, artists) {
  const days = editionDays(edition);
  if (!days.length) return artists;
  const byWeekday = new Map(days.map(date => [weekdays[new Date(date).getUTCDay()], date]));
  const result = collect(artists, edition.lineup);
  $('a.artist__link[href]').each((_, node) => {
    const link = $(node);
    const timing = link.find('.artist__timing');
    if (timing.length !== 1) return;
    const match = /^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)(?:\s*•\s*(.+))?$/i.exec(clean(timing.text()));
    const day = match && byWeekday.get(match[1].toLowerCase());
    if (!day || (match[2] && !validStage(match[2]))) return;
    result.add(link, link.find('.artist__name').first().text(), day, match[2]);
  });
  return result.finish();
}

function withHellfestProgramme($, edition, artists) {
  const days = editionDays(edition);
  const container = $('.lineup__stages-container');
  if (!days.length || container.length !== 1) return artists;
  const headings = container.children('.lineup__stages_days').children('div').toArray();
  if (headings.length !== days.length || !days.every((date, index) =>
    ['fr-FR', 'en-GB'].some(locale => normalized($(headings[index]).text()) === normalized(label(date, locale))))) return artists;
  const stages = container.children('.lineup__stage');
  if (!stages.length || stages.length > 30 || stages.toArray().some(node =>
    $(node).children('.lineup__stage-day').length !== days.length)) return artists;
  const result = collect(artists, edition.lineup);
  stages.each((_, stageNode) => {
    $(stageNode).children('.lineup__stage-day').each((index, row) => {
      const block = $(row);
      const title = block.children('.lineup__stage-title').children('span');
      const stage = clean(title.text());
      if (title.length !== 1 || !validStage(stage)) return;
      block.find('a.lineup__stage-artist-img[href], a.lineup__stage-artist-name[href]').each((_, node) => {
        const link = $(node);
        result.add(link, link.find('img[alt]').first().attr('alt') || link.text(), days[index], stage);
      });
    });
  });
  return result.finish();
}

function mergeProgramme(previous, observed, today) {
  if (!observed || !validDay(observed.date) || (observed.stage !== undefined && !validStage(observed.stage)) ||
      !validDay(today) || (previous?.updatedOn && previous.updatedOn > today)) return previous;
  const stage = observed.stage || (previous?.date === observed.date ? previous.stage : undefined);
  if (previous?.date === observed.date && previous.stage === stage && validDay(previous.updatedOn)) return previous;
  return { date: observed.date, ...(stage && { stage }), updatedOn: today };
}

module.exports = { withGraspopProgramme, withHellfestProgramme, mergeProgramme };
