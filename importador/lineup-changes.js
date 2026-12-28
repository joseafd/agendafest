const reviewed = require('../src/data/reviewedLineupChanges.json');
const { announcedArtistKey, normalizeArtistName } = require('../src/data/artistIdentity.mjs');

// Only an explicit edition-specific headline plus an exact roster change
// can become an automatic event. Ambiguous changes stay in the review list.
function reconcileLineup(entry, observed, news, failures) {
  const watch = entry.lineupWatch;
  if (!watch || !observed?.length) return;
  const active = new Set(observed.map(a => announcedArtistKey(a.name, a.url)));
  const changes = new Map((watch.changes || []).map(c => [announcedArtistKey(c.name,c.url), c]));
  const festival = normalizeArtistName(entry.name) + ' ' + entry.startDate.slice(0,4);
  for (const artist of watch.artists) {
    const { name, url } = artist;
    const key = announcedArtistKey(name,url);
    const prior = changes.get(key);
    const missing = !active.has(key);
    const reviewedEvent = reviewed.find(c => c.editionId === entry.id && announcedArtistKey(c.name,c.url) === key);
    if (reviewedEvent && (!prior || reviewedEvent.date >= prior.date)) changes.set(key, reviewedEvent);
    const current = changes.get(key);
    if (missing === !!current?.cancelled) continue;
    const band = normalizeArtistName(name);
    const phrases = missing ? [' cancels appearance at ', ' will no longer perform at ', ' cancela su actuación en ']
      : [' returns to ', ' vuelve a '];
    const candidates = (news?.items || []).filter(item =>
      (!current || item.date > current.date) && phrases.some(p => normalizeArtistName(item.title) === band + p + festival));
    if (candidates.length === 1 && watch.artists.filter(a => normalizeArtistName(a.name) === band).length === 1 &&
        !observed.some(a => a.url === url && a.name !== name || missing && normalizeArtistName(a.name) === band)) {
      changes.set(key,{ editionId:entry.id, name, url, source:candidates[0].url, date:candidates[0].date, cancelled:missing });
    } else {
      failures.push({source:url, message:name + (missing ? ' · Ausencia sin baja confirmada. Se mantiene la actuación.' :
        ' · Posible reincorporación. Se mantiene la baja hasta confirmarla.'), needsReview:true});
    }
  }
  if (changes.size) watch.changes = [...changes.values()];
}

module.exports = { reconcileLineup };
