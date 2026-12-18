const fs = require('node:fs');
const { createHash, randomUUID } = require('node:crypto');

const hash = text => createHash('sha256').update(text).digest('hex');
const conflict = message => Object.assign(new Error(message), { status: 409 });

function readSnapshot(file) {
  const text = fs.readFileSync(file, 'utf8');
  const data = JSON.parse(text);
  if (data.version !== 1 || !Array.isArray(data.artists)) throw Error('El directorio no es válido.');
  return { text, data, revision: hash(text) };
}

function writeExclusive(file, text) {
  const fd = fs.openSync(file, 'wx');
  try { fs.writeFileSync(fd, text, 'utf8'); fs.fsyncSync(fd); }
  finally { fs.closeSync(fd); }
}

// Studio and batch reconciliation share the same exclusive writer. Never
// replace a directory that changed while the official evidence was checked.
function replaceDirectory(file, revision, text, beforeReplace = () => {}) {
  const lock = file + '.lock';
  let fd;
  try { fd = fs.openSync(lock, 'wx'); }
  catch (error) {
    if (error.code === 'EEXIST') throw conflict('El directorio está ocupado; no se ha guardado ningún cambio.');
    throw error;
  }
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    const current = readSnapshot(file);
    if (current.revision !== revision) throw conflict('El directorio cambió desde que empezó la revisión. Vuelve a comprobarlo.');
    if (current.text === text) return false;
    beforeReplace(current);
    writeExclusive(tmp, text);
    if (readSnapshot(file).revision !== revision) throw conflict('El directorio cambió mientras guardabas. No se ha sustituido.');
    fs.renameSync(tmp, file);
    return true;
  } finally {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); }
    finally {
      try { fs.closeSync(fd); }
      finally { fs.unlinkSync(lock); }
    }
  }
}

module.exports = { hash, readSnapshot, writeExclusive, replaceDirectory };
