const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { progress } = require('./progressive');
const seed = require('../src/data/festivalCatalogSeed.json');

// Only reviewed public fields enter the build. No draft IDs, resource paths,
// artist metadata, timing guesses or private review notes are exported.
const { announcedArtistKey, canonicalArtistSource } = require("../src/data/artistIdentity.mjs");
function prepareAnnouncement(saved, slugify, file = path.join(__dirname,'../src/data/studioAnnouncements.json'), decisions = []) {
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
  const identity = a => announcedArtistKey(a.name,a.source);
  const changes = new Map((old?.changes || []).map(c=>[announcedArtistKey(c.name,c.url),c]));
  if (artists.some(a=>!identity(a)) || new Set(artists.map(identity)).size!==artists.length) throw Error("Revisa las fuentes y los pases duplicados del anuncio.");
  if (old) {
    const missing = [];
    const previous = new Set(old.artists.map(identity));
    const active = new Set(artists.map(identity));
    if (previous.size !== old.artists.length || active.size !== artists.length ||
        (old.startDate && !dated) || (old.location && !e.location))
      throw Error('La nueva revisión perdería datos publicados o contiene pases ambiguos.');
    for (const a of old.artists) {
      const current = artists.find(b=>identity(b)===identity(a));
      if (current) {
        if ((a.day && !current.day) || (a.stage && !current.stage))
          throw Error('La nueva revisión perdería datos publicados.');
        continue;
      }
      if (!saved.withdrawn?.some(w=>w.artistName===a.name && (!w.passSource || w.passSource===a.source)))
        throw Error('La nueva revisión perdería datos publicados. Comprueba la baja manual.');
      missing.push({name:a.name,url:a.source,cancelled:true});
    }
    for (const a of artists) if (changes.get(identity(a))?.cancelled)
      missing.push({name:a.name,url:a.source,cancelled:false});
    if (missing.length && !decisions.length)
      throw Object.assign(Error('La nueva revisión perdería datos publicados o recuperaría una baja. Confirma los cambios.'),{missing});
    if (!Array.isArray(decisions) || decisions.length!==missing.length) throw Error('Revisa las bajas.');
    for (const event of missing) {
      const d=decisions.find(x=>x.name===event.name && x.url===event.url && x.cancelled===event.cancelled);
      const k=announcedArtistKey(event.name,event.url);
      if (!d || typeof d.date!=='string' || !/^20\d\d-\d\d-\d\d$/.test(d.date) ||
          !Number.isFinite(Date.parse(d.date)) || new Date(d.date).toISOString().slice(0,10)!==d.date ||
          d.date>entry.reviewedOn || (changes.has(k) && changes.get(k).date>=d.date) ||
          !canonicalArtistSource(d.source) || new URL(publicSource(d.source)).origin!==source.origin)
        throw Error('Indica una fecha válida posterior al cambio anterior y un comunicado del mismo origen oficial.');
      changes.set(k,{...event,editionId:id,date:d.date,source:publicSource(d.source)});
    }
  }
  if (changes.size) entry.changes=[...changes.values()];
  if (old) entries[entries.indexOf(old)] = entry;
  else entries.push(entry);
  const tmp = file + '.' + crypto.randomUUID();
  fs.writeFileSync(tmp,JSON.stringify(entries,null,2) + '\n',{flag:'wx'});
  fs.renameSync(tmp,file);
  return { id, count:artists.length };
}

module.exports = { prepareAnnouncement };

