const fs = require('node:fs/promises');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { load } = require('./html-reader');
const { secureDownload } = require('./scraper');

const source = 'https://roadburn.com/';
const edition = 'roadburn-2027';
const defaultStatePath = path.join(__dirname, 'temp', `${edition}.json`);

function readRoadburnSnapshot(html) {
  const $ = load(html);
  const pageText = $('body').text().replace(/\s+/g, ' ');
  if (!/April 15\s*[-–]\s*18,\s*2027(?!\d)/i.test(pageText)) {
    throw new Error('La página de Roadburn no confirma la edición esperada.');
  }

  const artists = new Map();
  const announcements = new Map();
  $('h2 a[href], h3 a[href]').each((_, link) => {
    const url = new URL($(link).attr('href'), source);
    if (url.origin !== new URL(source).origin) return;
    const title = $(link).text().replace(/\s+/g, ' ').trim();
    if (!title) return;

    url.search = '';
    url.hash = '';
    url.pathname = url.pathname.replace(/\/$/, '');
    const entry = { title, url: url.href };
    if (/^\/band\/[^/]+$/.test(url.pathname)) {
      artists.set(entry.url, entry);
    } else if (/(joins|added to) the line-up/i.test(title)) {
      announcements.set(entry.url, entry);
    }
  });

  if (!artists.size) throw new Error('Roadburn no devolvió un cartel reconocible.');
  return { artists, announcements };
}

async function readState(statePath) {
  try {
    const state = JSON.parse(await fs.readFile(statePath, 'utf8'));
    if (state.version !== 1 || state.edition !== edition ||
        !Array.isArray(state.artists) || !Array.isArray(state.announcements)) {
      throw new Error('El estado del piloto de Roadburn tiene un formato inesperado.');
    }
    return state;
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function compareEntries(previous, current) {
  const seenUrls = new Set(previous.map(entry => entry.url));
  const additions = [...current.values()].filter(entry => !seenUrls.has(entry.url));
  // Keep entries that temporarily disappear: an omission is not a cancellation.
  const seen = [...additions, ...previous.map(entry => current.get(entry.url) ?? entry)];
  return { seen, additions };
}

// Only repeat transient transport/availability failures. Validation errors and
// security restrictions must still stop the monitor without updating state.
const retryDelays = [1000, 3000];
const retryableStatus = new Set([502, 503, 504]);

function isTransient(error) {
  return /^(Error de conexión: (?:socket hang up|read ECONNRESET|connect ETIMEDOUT|read ETIMEDOUT)|Timeout de conexión \(30s\)\.)$/i.test(error.message);
}

async function downloadRoadburn(download, wait) {
  for (let attempt = 0; ; attempt++) {
    let response;
    try {
      response = await download(source, 500 * 1024);
    } catch (error) {
      if (!isTransient(error) || attempt >= retryDelays.length) throw error;
      await wait(retryDelays[attempt]);
      continue;
    }
    const status = response.statusCode;
    if (status >= 200 && status < 300) return response.body;
    if (!retryableStatus.has(status) || attempt >= retryDelays.length) {
      throw new Error(`Roadburn devolvió HTTP ${status}.`);
    }
    await wait(retryDelays[attempt]);
  }
}

async function checkRoadburn({
  statePath = defaultStatePath,
  download = secureDownload,
  wait = delay,
} = {}) {
  await fs.mkdir(path.dirname(statePath), { recursive: true });
  const lockPath = `${statePath}.lock`;
  const nextPath = `${statePath}.next`;
  const lock = await fs.open(lockPath, 'wx');
  try {
    const previous = await readState(statePath);
    const body = await downloadRoadburn(download, wait);
    const snapshot = readRoadburnSnapshot(body);
    const artists = compareEntries(previous?.artists ?? [], snapshot.artists);
    const announcements = compareEntries(previous?.announcements ?? [], snapshot.announcements);
    const checkedAt = new Date().toISOString();
    const changes = {
      artists: previous ? artists.additions : [],
      announcements: previous ? announcements.additions : [],
    };

    await fs.writeFile(nextPath, JSON.stringify({
      version: 1,
      edition,
      source,
      checkedAt,
      artists: artists.seen,
      announcements: announcements.seen,
      changes,
    }, null, 2) + '\n', 'utf8');
    await fs.rename(nextPath, statePath);

    return {
      baselineCreated: previous === null,
      checkedAt,
      counts: { artists: snapshot.artists.size, announcements: snapshot.announcements.size },
      changes,
    };
  } finally {
    await lock.close();
    await fs.unlink(lockPath);
  }
}

if (require.main === module) {
  checkRoadburn().then(result => console.log(JSON.stringify(result, null, 2))).catch(error => {
    console.error(`Piloto de Roadburn: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { checkRoadburn };
