const { approvedRow, cleanText, styles } = require('./artist-metadata');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { storeTemporaryResource } = require('./resources');

function checkDate(date) {
  return /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date;
}

function progress(edition, lineup, limit = 500) {
  const clean = value => String(value ?? '').trim();
  const e = Object.fromEntries(['name','year','startDate','endDate','location','timezone'].map(k => [k, clean(edition?.[k])]));
  if (!e.name || !/^20\d\d$/.test(e.year) || Object.values(e).some(v => v.length > 200))
    throw Error('Indica el nombre y el año de la edición. Máximo 200 caracteres por campo.');
  e.year = Number(e.year);
  if (!Array.isArray(lineup) || lineup.length > limit) throw Error('Cartel no válido o demasiado extenso.');
  const { startDate, endDate } = e;
  if ((startDate && (!checkDate(startDate) || !startDate.startsWith(String(e.year)))) ||
      (endDate && !checkDate(endDate)) || (startDate && endDate && startDate > endDate))
    throw Error('Revisa el calendario y el año de inicio de la edición.');
  if (e.timezone) {
    try { new Intl.DateTimeFormat('es', { timeZone: e.timezone }); }
    catch { throw Error('Zona horaria no válida. Usa, por ejemplo, Europe/Madrid.'); }
  }
  for (const key of ['name', 'location']) e[key] = cleanText(e[key], key, e.name);
  const rows = lineup.map((row, i) => {
    const item = { ...row };
    for (const k of ['artistName','day','stage','startTime','endTime']) item[k] = clean(item[k]);
    const { day, startTime, endTime } = item;
    if (!item.artistName || (day && (!checkDate(day) || (startDate && day < startDate) || (endDate && day > endDate))) ||
        [startTime, endTime].some(t => t && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t)) || (startTime && startTime === endTime))
      throw Error('Revisa el nombre, fecha u horas de la fila ' + (i + 1) + '. Deja vacío lo que aún no se conozca.');
    item.artistName = cleanText(item.artistName, 'artista', 'Fila ' + (i + 1));
    item.stage = cleanText(item.stage, 'escenario', item.artistName);
    if (item.genre) item.genre = styles(item.genre, item.artistName, true).join(', ');
    delete item.validationIssues;
    return approvedRow(item);
  });
  const pending = [];
  if (!startDate || !endDate) pending.push('fechas');
  if (!e.location) pending.push('localidad');
  if (!e.timezone) pending.push('zona horaria');
  if (!rows.length) pending.push('bandas');
  for (const [label, fields] of [['días',['day']],['escenarios',['stage']],['horarios',['startTime','endTime']]]) {
    const count = rows.filter(r => fields.some(f => !r[f])).length;
    if (count) pending.push(label + ' (' + count + ')');
  }
  return { edition:e, lineup:rows, pending };
}

// Names can flag a possible return for review, never establish artist identity.
function matchesWithdrawal(row, prior) {
  return Boolean(row.artistId && row.artistId === prior.artistId) ||
    row.artistName.normalize('NFKC').trim().toLowerCase() === prior.artistName.normalize('NFKC').trim().toLowerCase();
}

// Each saved revision is independent of temporary uploads. A previous version
// remains recoverable even if a later extraction or Excel operation fails.
function createStore(root = path.join(__dirname, 'drafts')) {
  const file = id => {
    if (!/^[a-f0-9]{32}$/.test(id)) throw Error('Identificador de avance no válido.');
    return path.join(root, id + '.json');
  };
  function read(id) {
    const saved = JSON.parse(fs.readFileSync(file(id),'utf8'));
    // The existing editor accepts a text field. Old revisions already use that format.
    for (const row of saved.lineup) {
      if (Array.isArray(row.genre)) row.genre = row.genre.join(', ');
    }
    return saved;
  }
  function list() {
    if (!fs.existsSync(root)) return [];
    return fs.readdirSync(root).filter(n => /^[a-f0-9]{32}\.json$/.test(n)).map(n => {
      const { id, revision, edition, pending, lineup, url } = read(n.slice(0,-5));
      return { id, revision, name:edition.name, year:edition.year, pending, count:lineup.length, url };
    });
  }
  function current(ref) {
    if (!ref) return null;
    const saved = read(ref.id);
    if (saved.revision !== ref.revision) throw Error('Existe otra revisión guardada. Vuelve a abrir la edición.');
    return saved;
  }
  function save(tx, edition, lineup) {
    const data = progress(edition, lineup);
    const old = current(tx.draft);
    const id = old?.id || crypto.randomBytes(16).toString('hex');
    const revision = (old?.revision || 0) + 1;
    if (old && old.edition.year !== data.edition.year) throw Error('El año corresponde a otra edición. Crea un alta independiente.');
    if (list().some(d => d.id !== id && d.year === data.edition.year && d.name.toLowerCase() === data.edition.name.toLowerCase() && d.url === tx.url))
      throw Error('Ya existe un avance de esta edición y fuente. Ábrelo para continuar.');
    fs.mkdirSync(root, {recursive:true, mode:0o700});
    const resources = tx.resourceUploads.map(r => {
      const dest = path.join(root,r.sha256);
      if (!fs.existsSync(dest)) fs.copyFileSync(r.tempPath,dest,fs.constants.COPYFILE_EXCL);
      return { type:r.type, originalName:r.originalName, mimeType:r.mimeType, sha256:r.sha256 };
    });
    // A row retains its own announcement when a later source adds more bands.
    for (const row of data.lineup) {
      const earlier = old?.lineup.find(r => r.appearanceKey && r.appearanceKey === row.appearanceKey && r.artistName === row.artistName);
      row.appearanceKey = earlier?.appearanceKey || crypto.randomUUID();
      row.announcedAt = earlier?.announcedAt || (tx.catalog && row.sourceUrl) || tx.url;
    }
    // A confirmed manual removal must survive later imports of an older poster.
    // Keep only identifiers within this draft. A manual reinstatement clears the guard.
    const withdrawn = [...(old?.withdrawn || [])];
    if (old && !tx.catalog) {
      for (const prior of old.lineup) {
        const otherPass=row=>row.artistId===prior.artistId && row.artistName===prior.artistName &&
          row.sourceUrl && row.sourceUrl!==prior.sourceUrl && row.day && prior.day && row.day!==prior.day;
        if (prior.artistId && prior.sourceUrl && data.lineup.some(otherPass) &&
            !data.lineup.some(row=>row.appearanceKey===prior.appearanceKey || row.announcedAt===prior.announcedAt)) {
          withdrawn.push({artistName:prior.artistName,artistId:prior.artistId,passSource:prior.announcedAt});
        } else if (!data.lineup.some(row => matchesWithdrawal(row, prior)) &&
            !withdrawn.some(row => matchesWithdrawal(row, prior)))
          withdrawn.push({artistName:prior.artistName, artistId:prior.artistId});
      }
    }
    const remaining = withdrawn.filter(prior => !data.lineup.some(row => prior.passSource
      ? row.announcedAt===prior.passSource && row.artistName===prior.artistName : matchesWithdrawal(row, prior)));
    const saved = { id, revision, ...data, ...(remaining.length && {withdrawn:remaining}), resources, url:tx.url, aftermovieUrl:tx.aftermovieUrl,
      sources:[...new Set([...(old?.sources || []),tx.url])] };
    const tmp = file(id) + '.' + crypto.randomUUID();
    const stored = saved.lineup.map(row => row.genre
      ? { ...row, genre: styles(row.genre, row.artistName, true) } : row);
    fs.writeFileSync(tmp, JSON.stringify({ ...saved, lineup: stored }), {flag:'wx',mode:0o600});
    if (old) fs.copyFileSync(file(id), file(id) + '.' + old.revision);
    fs.renameSync(tmp,file(id));
    tx.draft = { id, revision };
    return saved;
  }
  function restore(tx, saved) {
    const replacements = new Set(tx.resourceUploads.map(r=>r.type));
    for (const r of saved.resources) {
      if (replacements.has(r.type)) continue;
      if (!/^[a-f0-9]{64}$/.test(r.sha256)) throw Error('Referencia de recurso inválida.');
      const buffer = fs.readFileSync(path.join(root,r.sha256));
      if (crypto.createHash('sha256').update(buffer).digest('hex') !== r.sha256) throw Error('Recurso dañado.');
      tx.resourceUploads = storeTemporaryResource({ importId:tx.id, type:r.type, originalName:r.originalName,
        declaredMimeType:r.mimeType, buffer, existingResources:tx.resourceUploads });
    }
  }
  return { list, current, save, restore };
}
module.exports = { createStore, progress, matchesWithdrawal };
