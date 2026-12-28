const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { progress } = require('./progressive');
const seed = require('../src/data/festivalCatalogSeed.json');

// Only reviewed public fields enter the build. No draft IDs, resource paths,
// artist metadata, timing guesses or private review notes are exported.
function prepareAnnouncement(saved, slugify, file = path.join(__dirname,'../src/data/studioAnnouncements.json')) {
  const { edition:e, lineup } = progress(saved.edition, saved.lineup);
  const festivalId = slugify(e.name.replace(new RegExp('\\s*' + e.year + '\\s*$'), ''));
  const id = festivalId + '-' + e.year;
  const source = new URL(saved.url);
  if (!festivalId || source.protocol !== 'https:' || source.username || source.password)
    throw Error('Se requiere un identificador de festival válido y una fuente oficial HTTPS pública.');
  if (seed.editions.some(item => item.id === id)) throw Error('La edición ya figura en el catálogo inicial.');
  const entries = JSON.parse(fs.readFileSync(file, 'utf8'));
  const key = crypto.createHash('sha256').update(saved.id).digest('hex').slice(0,24);
  const old = entries.find(item => item.key === key);
  if ((old && old.id !== id) || entries.some(item => item.key !== key && item.id === id))
    throw Error('La identidad de la edición no coincide. Revisa el nombre y año sin sustituir otra ficha.');
  if (old && old.revision > saved.revision) throw Error('La revisión del catálogo es más reciente.');
  const dated = Boolean(e.startDate && e.endDate);
  const publicSource = value => {
    const link = new URL(value);
    if (link.protocol !== 'https:' || link.username || link.password ||
        [...link.searchParams.keys()].some(k => /token|signature|secret|password|credential|api[_-]?key/i.test(k)))
      throw Error('Usa un enlace público sin credenciales ni firmas temporales.');
    return link.href;
  };
  publicSource(saved.url);
  const artists = lineup.map(row => ({
    name:row.artistName, source:publicSource(row.announcedAt || saved.url),
    ...(row.day && { day:row.day, ...(row.stage && {stage:row.stage}) })
  }));
  const entry = { key, revision:saved.revision, id, festivalId, name:e.name, year:e.year,
    startDate:dated ? e.startDate : '', endDate:dated ? e.endDate : '',
    location:e.location, timezone:e.timezone, source:source.href,
    artists,
    reviewedOn:new Date().toISOString().slice(0,10) };
  if (old && ((old.startDate && !dated) || (old.location && !e.location) ||
      old.artists.some(a=>!artists.some(b=>a.name===b.name && (!a.day || b.day) && (!a.stage || b.stage)))))
    throw Error('La nueva revisión perdería datos publicados. Revisa la diferencia antes de retirar información.');
  if (old) entries[entries.indexOf(old)] = entry;
  else entries.push(entry);
  const tmp = file + '.' + crypto.randomUUID();
  fs.writeFileSync(tmp,JSON.stringify(entries,null,2) + '\n',{flag:'wx'});
  fs.renameSync(tmp,file);
  return { id, count:artists.length };
}

module.exports = { prepareAnnouncement };

