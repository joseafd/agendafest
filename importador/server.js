const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');
const { exec, execFile } = require('child_process');
const { promisify } = require('node:util');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const {
  validateUrl,
  resolveAndValidateIp,
  generatePairingCode,
  verifyPairingCodeAndGenerateToken,
  verifySessionToken,
  validateOrigin
} = require('./security');

const { officialSource, readOfficialSource } = require('./official-source');
const { previewFestivalIntake, sourceProfile } = require('./festival-catalog');
const { isRockImperiumReviewUrl } = require('./catalog-rock-imperium-review');
const { createSpotifyIntakeReviewer, resolveSpotifyPhoto } = require('./catalog-spotify-photos');
const reviewIntakePhotos = createSpotifyIntakeReviewer();
const { readSnapshot } = require('./artist-directory-storage');
const { findArtists, getArtist, saveArtist, reviewIntakeIdentities } = require('./artist-directory');
const { reviewIntakeQuality, reviewLegacyQuality } = require('./artist-quality');
const { extractLineupWithAi, enrichArtistsWithAi, normalizeSpanishArtistMetadata } = require('./gemini');
const spotifyIdentity = require('./spotify-identity');
const {report,transformations} = require('./import-report');
const { findSpotifyArtistCandidates, isSpotifyConfigured } = require('./spotify');
const { enrichArtistsWithOpenMetadata } = require('./open-metadata');
const { incomingProfile } = require('./artist-metadata');
const { saveImportToExcel, buildImportPreview, protectExistingPhotos } = require('./excel');
const publish = require('./publish');
const {
  MAX_RESOURCE_BYTES,
  publicResource,
  storeTemporaryResource,
  applyResourceNamesToEdition,
  commitTemporaryResources,
  rollbackResourceCommit,
  finalizeResourceCommit,
  cleanupImportResources
} = require('./resources');

const PUBLISH_ENABLED = process.env.PUBLISH_ENABLED === 'true';
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || '';
const CATALOG_GITHUB_TOKEN = (process.env.CATALOG_GITHUB_TOKEN || '').trim();
const JSON_BODY_LIMIT = '2mb';
const MAX_IMPORT_ROWS = 500;
async function reviewProposals(lineup,tx) {
  const directory=readSnapshot(path.join(__dirname, '../src/data/artistProfiles.json')).data.artists;
  return spotifyIdentity.validateAssignments(lineup,await reviewLegacyQuality(lineup,directory),tx.checks,directory);
}
const runFile = promisify(execFile);
const catalogWorkflow = 'festival-catalog.yml';
const catalogRepo = 'joseafd/agendafest';
const catalogWorkflowUrl = 'https://github.com/' + catalogRepo + '/actions/workflows/' + catalogWorkflow;

async function canPublishCatalog() {
  if (!PUBLISH_ENABLED) return false;
  if (CATALOG_GITHUB_TOKEN) return true;
  try {
    await runFile('gh', ['auth', 'status', '--hostname', 'github.com'], { timeout: 5000, windowsHide: true });
    return true;
  } catch { return false; }
}

let activePublicationPlan = null;
const crypto = require('crypto');

function getFileSha256(filePath) {
  if (!fs.existsSync(filePath)) return '';
  const content = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(content).digest('hex');
}

const activeImports = {};
const { createStore, progress } = require('./progressive');
const advances = createStore(process.env.NODE_ENV === 'test' ? process.env.AF_TEST_ADVANCES : undefined);
const savingAdvances = new Set();

function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function normalizeAftermovieUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('La URL del aftermovie no es válida.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error('La URL del aftermovie debe ser una URL pública de YouTube.');
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  let videoId = '';
  if (host === 'youtu.be') {
    videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
  } else if (['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'].includes(host)) {
    if (parsed.pathname === '/watch') {
      videoId = parsed.searchParams.get('v') || '';
    } else {
      const match = /^\/(?:embed|shorts|live)\/([^/]+)/.exec(parsed.pathname);
      videoId = match ? match[1] : '';
    }
  }
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
    throw new Error('La URL del aftermovie debe identificar un vídeo válido de YouTube.');
  }
  return `https://www.youtube.com/watch?v=${videoId}`;
}

function normalizeAndValidateImport(result, sourceUrl) {
  if (!result || !result.edition || !Array.isArray(result.lineup) || result.lineup.length === 0) {
    throw new Error('Gemini no devolvió una edición con actuaciones verificables.');
  }
  if (result.lineup.length > MAX_IMPORT_ROWS) {
    throw new Error(`La importación contiene ${result.lineup.length} actuaciones; el máximo permitido es ${MAX_IMPORT_ROWS}.`);
  }
  const edition = result.edition;
  edition.name = String(edition.name || '').trim();
  edition.year = Number(edition.year);
  edition.url = sourceUrl;
  if (!edition.name || !Number.isInteger(edition.year)) {
    throw new Error('Faltan el nombre o el año de la edición.');
  }
  for (const field of ['startDate', 'endDate']) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(edition[field] || ''))) {
      throw new Error(`La edición no contiene ${field} en formato YYYY-MM-DD.`);
    }
  }
  const start = Date.parse(`${edition.startDate}T00:00:00Z`);
  const end = Date.parse(`${edition.endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    throw new Error('El intervalo de fechas de la edición no es válido.');
  }
  if (!String(edition.location || '').trim() || !String(edition.timezone || '').trim()) {
    throw new Error('Faltan la localidad o la zona horaria de la edición.');
  }
  edition.festivalId = slugify(edition.name.replace(new RegExp(`\\s*${edition.year}\\s*$`), ''));
  edition.id = `${edition.festivalId}-${edition.year}`;
  if (!edition.festivalId) throw new Error('No se pudo generar el identificador del festival.');

  const validationIssues = [];
  result.lineup.forEach((item, index) => {
    const rowIssues = [];
    const validTime = value => {
      const match = /^(\d{2}):(\d{2})$/.exec(String(value || ''));
      return Boolean(match && Number(match[1]) <= 23 && Number(match[2]) <= 59);
    };
    if (!item.artistName || !item.stage || !validTime(item.startTime) || !validTime(item.endTime)) {
      rowIssues.push('faltan artista, escenario u horas válidas');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(item.day || ''))) {
      rowIssues.push('la fecha no usa YYYY-MM-DD');
    } else {
      const actDate = Date.parse(`${item.day}T00:00:00Z`);
      if (!Number.isFinite(actDate) || actDate < start || actDate > end) {
        rowIssues.push(`fecha ${item.day} fuera del intervalo ${edition.startDate}–${edition.endDate}`);
      }
    }
    item.validationIssues = rowIssues;
    if (rowIssues.length > 0) {
      validationIssues.push({
        row: index + 1,
        artistName: item.artistName || '(sin artista)',
        day: item.day || '',
        stage: item.stage || '',
        reasons: rowIssues
      });
    }
  });
  result.validationIssues = validationIssues;
  return result;
}

const app = express();
const PORT = process.env.PORT || 3030;
const HOST = '127.0.0.1'; // Escuchar exclusivamente en localhost IPv4

// Middleware
// 100 KB (valor predeterminado de Express) no basta para carteles grandes con
// biografías y URLs. Se amplía de forma acotada y se limita también el número
// de actuaciones para evitar consumo de memoria sin límites.
app.use(express.json({ limit: JSON_BODY_LIMIT, strict: true }));
app.use(cookieParser());
app.use(validateOrigin);

// Generate pairing code on boot (valid for 60 seconds)
const pairingCode = generatePairingCode();

// Middleware to verify session cookie
function requireAuth(req, res, next) {
  const cookieToken = req.cookies.af_session_token;
  if (cookieToken && verifySessionToken(cookieToken)) {
    next();
  } else {
    if (req.path.startsWith('/api/')) {
      return res.status(401).json({ error: 'No autorizado. Sesión inválida o expirada.' });
    }
    // Serve clean pairing page instead of redirecting to login.html
    res.status(403).send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>AgendaFest - Emparejamiento</title>
          <style>
            body { background: #0d0d0f; color: #f3f4f6; font-family: sans-serif; text-align: center; padding: 100px 20px; }
            .card { background: #151518; border: 1px solid #2a2a30; border-radius: 12px; padding: 32px; max-width: 400px; margin: 0 auto; box-shadow: 0 8px 24px rgba(0,0,0,0.5); }
            input { width: 100%; box-sizing: border-box; background: #1e1e24; border: 1px solid #2a2a30; border-radius: 6px; color: #f3f4f6; padding: 12px; font-size: 16px; text-align: center; margin-bottom: 20px; }
            button { width: 100%; background: #d3133c; color: white; border: none; border-radius: 6px; padding: 12px; font-size: 16px; font-weight: bold; cursor: pointer; }
            button:hover { background: #b00f31; }
            .error { color: #ef4444; margin-top: 15px; display: none; }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>🤘 AgendaFest</h2>
            <p style="color:#9ca3af; font-size:14px; margin-bottom:20px;">
              Introduce el código de emparejamiento temporal generado en la consola.
            </p>
            <input type="text" id="code" placeholder="CÓDIGO (6 caracteres)">
            <button onclick="submitCode()">Vincular Sesión</button>
            <div id="error" class="error"></div>
          </div>
          <script>
            async function submitCode() {
              const code = document.getElementById('code').value;
              const errorDiv = document.getElementById('error');
              errorDiv.style.display = 'none';

              try {
                const res = await fetch('/api/login-pairing', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ code })
                });
                const data = await res.json();
                if (res.ok && data.success) {
                  window.location.reload();
                } else {
                  errorDiv.textContent = data.error || 'Código incorrecto o expirado.';
                  errorDiv.style.display = 'block';
                }
              } catch (e) {
                errorDiv.textContent = 'Error de conexión.';
                errorDiv.style.display = 'block';
              }
            }
          </script>
        </body>
      </html>
    `);
  }
}

// Pairing API endpoint
app.post('/api/login-pairing', (req, res) => {
  const { code } = req.body;
  const token = verifyPairingCodeAndGenerateToken(code);
  
  if (token) {
    // Set HttpOnly, SameSite=Strict cookie (Without secure attribute because we are on HTTP local connection)
    res.cookie('af_session_token', token, {
      httpOnly: true,
      sameSite: 'strict',
      path: '/'
    });
    res.json({ success: true });
  } else {
    res.status(401).json({ error: 'Código inválido, ya utilizado o expirado (límite 60s).' });
  }
});

// Auth Logout API
app.post('/api/logout', (req, res) => {
  res.clearCookie('af_session_token');
  res.json({ success: true });
});

// App Dashboard Page (Protected)
app.get('/', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

function artistEndpoint(handler) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try { res.json(await handler(req)); }
    catch (error) {
      res.status(error.status || 500).json({ error: error.status ? error.message : 'No se pudo acceder al directorio local de bandas.' });
    }
  };
}

app.get('/api/artists', requireAuth, artistEndpoint(req => findArtists(req.query.q ?? '')));
app.get('/api/artists/:id', requireAuth, artistEndpoint(req => getArtist(req.params.id)));
app.put('/api/artists/:id', requireAuth, artistEndpoint(req => saveArtist(req.params.id, req.body)));
app.post('/api/catalog/spotify-artist', requireAuth, artistEndpoint(async req => {
  const profile=await resolveSpotifyPhoto(req.body?.url,{enabled:isSpotifyConfigured()});
  const entry=localReviews.get(req.body.reviewId);
  if (!entry) return profile;
  const e=entry.edition;
  const row=(e.lineupWatch?.artists ?? e.posterLineup?.artists ?? []).find(r=>r.name===req.body.name && (r.url ?? e.posterLineup?.source)===req.body.source);
  if (!row) throw Object.assign(Error('Revisa la aparición de la banda.'),{status:400});
  profile.check=await spotifyIdentity.reviewer()({...row.profile,name:row.name},profile);
  entry.manual.set(JSON.stringify([row.name,req.body.source,profile.spotifyUrl]),profile);
  return profile;
}));

// Status API
app.get('/api/status', requireAuth, (req, res) => {
  res.json({
    status: 'online',
    version: '1.0.0',
    aiProvider: process.env.AI_PROVIDER || 'mock',
    modelConfig: { model: process.env.IA_MODEL || 'mock-model', inputCostPm: 0.0, outputCostPm: 0.0 },
    spotifyConfigured: isSpotifyConfigured(),
    youtubeConfigured: Boolean(process.env.YOUTUBE_API_KEY)
  });
});

const localReviews = new Map();
app.post('/api/catalog/confirm', requireAuth, async (req,res)=>{
  const {reviewId,choices}=req.body;
  const entry=localReviews.get(reviewId);
  if(!entry || entry.busy) return res.status(409).json({error:'Consulta caducada o ya procesada. Vuelve a consultar la fuente.'});
  entry.busy=true;
  try {
    const test=process.env.NODE_ENV==='test' && process.env.AF_TEST_ADVANCES;
    const directory=test ? path.join(test,'artistProfiles.json') : path.join(__dirname,'../src/data/artistProfiles.json');
    const result=await require('./catalog-local').importLocal(entry,choices,directory,test || path.join(__dirname,'drafts'));
    localReviews.delete(reviewId);
    res.json({...result,report:entry.report});
  } catch(error){entry.busy=false;res.status(422).json({error:error.message});}
});

// The one-URL catalog does not write to Excel or touch verified artist links.
app.post('/api/catalog/preview', requireAuth, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const input = officialSource(req.body?.url);
    if (input.kind !== 'web') return res.json({ assistedSource: input.url, publishEnabled: false });
    let directory;
    const snapshot = () => directory ??= readSnapshot(path.join(__dirname, '../src/data/artistProfiles.json')).data.artists;
    const { edition, spotifyPhotoReview, intakeReview, identities, quality, officialSiteReview, report:audit } = await previewFestivalIntake(req.body?.url, {
      checkCompleteness: true,
      identityReview: (candidate, options) => reviewIntakeIdentities(candidate, snapshot(), options),
      qualityReview: (candidate, identities, photos) => reviewIntakeQuality(candidate, snapshot(), identities, photos),
      photoReview: async (candidate, options) => spotifyIdentity.checkRoster(candidate,
        await reviewIntakePhotos(candidate, snapshot(), { ...options, enabled: isSpotifyConfigured(), search: findSpotifyArtistCandidates }),isSpotifyConfigured()),
    });
    if (edition.endDate < new Date().toISOString().slice(0, 10)) {
      return res.status(422).json({ error: 'La fuente apunta a una edición ya finalizada.' });
    }
    // Review only: neither the response nor Spotify URLs are sent to GitHub.
    const reviewId=crypto.randomUUID();
    if(localReviews.size>=10) localReviews.delete(localReviews.keys().next().value);
    const localDraft=advances.list().find(d=>d.url===edition.source && d.year===Number(edition.startDate.slice(0,4)));
    localReviews.set(reviewId,{edition,identities,quality,spotifyPhotoReview,localDraft,report:audit,manual:new Map()});
    return res.json({ report:audit,reviewId, localDraft, edition, intakeReview, identities, quality, officialSiteReview, spotifyPhotoReview: spotifyPhotoReview ?? { unavailable: true }, publishEnabled: edition.reviewOnly ? false : await canPublishCatalog() });
  } catch (error) {
    return res.status(422).json({ error: error.message });
  }
});

app.post('/api/catalog/follow', requireAuth, async (req, res) => {
  if (isRockImperiumReviewUrl(req.body?.url)) return res.status(422).json({ error: 'Rock Imperium 2027 está en revisión local. No se puede publicar ni activar seguimiento desde esta prueba.' });
  if (!PUBLISH_ENABLED) {
    return res.status(503).json({ error: 'La publicación automática del catálogo no está configurada en Studio.' });
  }
  let source;
  try {
    if (officialSource(req.body?.url).kind !== 'web') throw new Error('Esta fuente requiere revisión en el asistente de alta.');
    ({ source } = sourceProfile(req.body?.url));
  }
  catch (error) { return res.status(422).json({ error: error.message }); }
  try {
    if (!CATALOG_GITHUB_TOKEN) {
      const { stdout } = await runFile('gh', ['workflow', 'run', catalogWorkflow, '--repo', catalogRepo,
        '--ref', 'main', '--raw-field', 'source_url=' + source], { timeout: 10000, windowsHide: true });
      const runId = /github\.com\/joseafd\/agendafest\/actions\/runs\/(\d+)/.exec(stdout)?.[1];
      return res.status(202).json({ runUrl: runId ? 'https://github.com/' + catalogRepo + '/actions/runs/' + runId : catalogWorkflowUrl });
    }
    const response = await fetch('https://api.github.com/repos/joseafd/agendafest/actions/workflows/festival-catalog.yml/dispatches', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: 'Bearer ' + CATALOG_GITHUB_TOKEN,
        'X-GitHub-Api-Version': '2026-03-10',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ref: 'main', inputs: { source_url: source }, return_run_details: true }),
    });
    if (!response.ok) return res.status(502).json({ error: 'GitHub no aceptó el alta (HTTP ' + response.status + '). Comprueba el permiso de Actions del catálogo.' });
    const details = response.status === 200 ? await response.json() : null;
    const runId = details?.workflow_run_id;
    res.status(202).json({
      runUrl: Number.isSafeInteger(runId) ? 'https://github.com/joseafd/agendafest/actions/runs/' + runId
        : catalogWorkflowUrl,
    });
  } catch {
    res.status(502).json({ error: 'No se pudo confirmar el alta en GitHub. Comprueba las ejecuciones antes de volver a enviarla.' });
  }
});

// SSRF Secure Fetch test logic
function secureFetchTest(targetUrl, redirectCount = 0, callback) {
  let isFinished = false;
  const done = (err, result) => {
    if (isFinished) return;
    isFinished = true;
    callback(err, result);
  };

  if (redirectCount > 3) {
    return done(new Error('Demasiadas redirecciones (máx 3).'));
  }

  try {
    validateUrl(targetUrl);
  } catch (err) {
    return done(err);
  }

  const parsed = new URL(targetUrl);
  const hostname = parsed.hostname;
  const port = parsed.port ? parseInt(parsed.port, 10) : (parsed.protocol === 'https:' ? 443 : 80);

  // Resolve and Pin IP address to prevent DNS rebinding
  resolveAndValidateIp(hostname, port)
    .then((pinnedIp) => {
      const isHttps = parsed.protocol === 'https:';

      const options = {
        hostname: pinnedIp, // DNS Pinning
        port: port,
        path: parsed.pathname + parsed.search,
        method: 'GET',
        headers: {
          'Host': hostname, // Host header mapping
          'User-Agent': 'AgendaFest-Importador-SSRF-Test/1.0.0',
          'Accept': 'text/html,application/xhtml+xml,text/plain'
        },
        rejectUnauthorized: true
      };

      const client = isHttps ? https : http;

      const clientReq = client.request(options, (clientRes) => {
        const statusCode = clientRes.statusCode;

        // Manual redirection handling to revalidate IP on each hop
        if (statusCode >= 300 && statusCode < 400 && clientRes.headers.location) {
          const redirectUrl = new URL(clientRes.headers.location, targetUrl).toString();
          clientReq.destroy();
          return secureFetchTest(redirectUrl, redirectCount + 1, done);
        }

        // Limit MIME Type
        const contentType = clientRes.headers['content-type'] || '';
        const allowedMime = ['text/html', 'application/xhtml+xml', 'text/plain'];
        const isAllowedMime = allowedMime.some(mime => contentType.toLowerCase().includes(mime));
        if (!isAllowedMime && contentType) {
          clientReq.destroy();
          return done(new Error('Tipo MIME no permitido. Solo se admite HTML o Texto.'));
        }

        let body = '';
        let isBinary = false;

        clientRes.on('data', (chunk) => {
          // Binary content sniffing to detect fake MIME types
          if (Buffer.isBuffer(chunk)) {
            for (let i = 0; i < Math.min(chunk.length, 512); i++) {
              const byte = chunk[i];
              if (byte === 0x00 || (byte < 0x09 && byte !== 0x0c && byte !== 0x0b) || (byte > 0x0e && byte < 0x20)) {
                isBinary = true;
                break;
              }
            }
          }

          if (isBinary) {
            clientReq.destroy();
            return done(new Error('Contenido binario detectado (MIME falso).'));
          }

          body += chunk.toString('utf8');
          // Limit preview download size to 50KB to prevent excessive memory/data consumption
          if (body.length > 50 * 1024) {
            clientReq.destroy();
            return done(new Error('Tamaño máximo de descarga superado para prueba (50KB).'));
          }
        });

        clientRes.on('end', () => {
          // Sanitize body output to prevent injection of malicious JavaScript or tags
          const sanitizedBody = body
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');

          done(null, {
            status: statusCode,
            contentType: contentType,
            body: sanitizedBody
          });
        });
      });

      clientReq.on('error', (err) => {
        done(new Error('Error de conexión: ' + err.message));
      });

      clientReq.setTimeout(5000, () => {
        clientReq.destroy();
        done(new Error('Timeout de conexión (5s).'));
      });

      clientReq.end();
    })
    .catch((err) => {
      done(new Error('SSRF / DNS Rebinding bloqueado: ' + err.message));
    });
}

// Fetch URL (SSRF verification endpoint)
app.post('/api/fetch-url', requireAuth, (req, res) => {
  const { url } = req.body;
  
  secureFetchTest(url, 0, (err, result) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    res.json(result);
  });
});

// Check Git Status API
app.get('/api/check-git', requireAuth, (req, res) => {
  exec('git status --porcelain', { cwd: path.join(__dirname, '..') }, (err, stdout) => {
    if (err) {
      return res.status(500).json({ error: 'Error al comprobar Git: ' + err.message });
    }
    const isClean = stdout.trim() === '';
    res.json({
      isClean,
      porcelain: stdout,
      canPublishV3: isClean
    });
  });
});

async function importReport(tx,rows,pending=[],quality,extra=[]) {
  return report(rows,quality || await reviewProposals(rows,tx),[...(tx.transformations || []),...extra],tx.checks,pending);
}

async function reviewAdvance(tx, data) {
  const edition = { ...data.edition, aftermovieUrl:tx.aftermovieUrl, url:tx.url };
  if (edition.name && edition.year) {
    edition.festivalId = slugify(edition.name.replace(new RegExp('\\s*' + Number(edition.year) + '\\s*$'), ''));
    edition.id = edition.festivalId + '-' + edition.year;
    tx.resourceUploads = applyResourceNamesToEdition(edition, tx.resourceUploads);
  }
  tx.result = { edition, lineup:data.lineup, pending:data.pending, sources:data.sources || [tx.url] };
  tx.result.report=await importReport(tx,data.lineup,data.pending);
  tx.state = 'PENDIENTE_REVISION';
}

app.get('/api/import/advances', requireAuth, (_req,res) => {
  try { res.set('Cache-Control','no-store').json(advances.list()); }
  catch { res.status(500).json({error:'No se pudieron leer los avances locales.'}); }
});
app.post('/api/import/advance', requireAuth, async (req,res) => {
  const tx = activeImports[req.body.importId];
  if (tx?.state !== 'PENDIENTE_REVISION' || tx.saving || savingAdvances.has(tx.draft?.id)) return res.status(409).json({error:'Abre una revisión activa.'});
  try {
    const saved = advances.save(tx, req.body.edition, req.body.lineup);
    tx.transformations=[...(tx.transformations || []),...transformations(req.body.lineup,saved.lineup)];
    await reviewAdvance(tx, saved);
    res.json({draft:tx.draft, result:tx.result, resources:tx.resourceUploads.map(publicResource)});
  } catch (error) { res.status(400).json({error:error.message}); }
});

app.post('/api/import/announcement', requireAuth, (req,res) => {
  const tx = activeImports[req.body.importId];
  if (!tx?.draft || tx.state !== 'PENDIENTE_REVISION' || tx.result.proposal ||
      req.body.revision !== tx.draft.revision || req.body.reviewed !== true)
    return res.status(409).json({error:'Guarda y revisa el avance antes de preparar la ficha.'});
  try {
    const saved = advances.current(tx.draft);
    if (saved.url !== tx.url) throw Error('Guarda el cambio de fuente antes de preparar la ficha.');
    const file = process.env.NODE_ENV === 'test' && process.env.AF_TEST_ADVANCES
      ? path.join(process.env.AF_TEST_ADVANCES,'announcements.json') : undefined;
    res.json(require('./announcement').prepareAnnouncement(saved,slugify,file,req.body.decisions));
  } catch(error) { if(error.missing) return res.status(409).json({error:error.message,missing:error.missing}); res.status(400).json({error:error.message}); }
});

// POST /api/import/init
app.post('/api/import/init', requireAuth, (req, res) => {
  const { url, name, edition, aftermovieUrl } = req.body;
  if (!url) {
    return res.status(400).json({ error: 'Falta la URL del festival.' });
  }

  let normalizedAftermovieUrl, source;
  try {
    source = officialSource(url, req.body.announcement);
    normalizedAftermovieUrl = normalizeAftermovieUrl(aftermovieUrl);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }

  const importId = 'IMP-' + crypto.randomUUID();
  activeImports[importId] = {
    id: importId,
    source,
    url: source.url,
    name: name || '',
    edition: edition || '',
    aftermovieUrl: normalizedAftermovieUrl,
    state: 'CREADA',
    logs: [`[${new Date().toISOString()}] Transacción de importación iniciada para URL: ${source.url}`],
    resourceUploads: [],
    result: null,
    publicationFiles: [],
    error: null
  };

  res.json({ success: true, importId });
});

// POST /api/import/resources - one raw raster image per request. Files remain
// in importador/temp until the administrator confirms the reviewed import.
app.post(
  '/api/import/resources',
  requireAuth,
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream'], limit: MAX_RESOURCE_BYTES }),
  (req, res) => {
    const { importId, type } = req.query;
    const transaction = activeImports[importId];
    if (!transaction) return res.status(404).json({ error: 'Transacción no encontrada.' });
    if (transaction.state !== 'CREADA') {
      return res.status(409).json({ error: 'Los recursos solo pueden adjuntarse antes de iniciar el procesamiento.' });
    }
    let originalName = 'imagen';
    try {
      originalName = decodeURIComponent(String(req.get('X-File-Name') || 'imagen'));
    } catch {
      return res.status(400).json({ error: 'El nombre del archivo no es válido.' });
    }
    try {
      transaction.resourceUploads = storeTemporaryResource({
        importId,
        type,
        originalName,
        declaredMimeType: req.get('Content-Type'),
        buffer: req.body,
        existingResources: transaction.resourceUploads
      });
      const uploaded = transaction.resourceUploads[transaction.resourceUploads.length - 1];
      transaction.logs.push(`[${new Date().toISOString()}] Recurso adjuntado: ${uploaded.type} (${uploaded.originalName}, ${uploaded.size} bytes).`);
      res.json({ success: true, resources: transaction.resourceUploads.map(publicResource) });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  }
);

app.post('/api/import/cancel', requireAuth, (req, res) => {
  const { importId } = req.body;
  const transaction = activeImports[importId];
  if (!transaction) return res.status(404).json({ error: 'Transacción no encontrada.' });
  if (['REVISADA', 'PUBLICADA'].includes(transaction.state)) {
    return res.status(409).json({ error: 'La importación ya fue confirmada y no puede cancelarse.' });
  }
  cleanupImportResources(importId, transaction.resourceUploads);
  delete activeImports[importId];
  res.json({ success: true });
});

// POST /api/import/process
app.post('/api/import/process', requireAuth, async (req, res) => {
  const { importId } = req.body;
  const transaction = activeImports[importId];

  if (!transaction) {
    return res.status(404).json({ error: 'Transacción no encontrada.' });
  }

  if (transaction.state !== 'CREADA') return res.status(409).json({error:'La consulta ya está iniciada.'});
  let previous;
  try {
    previous = advances.current(req.body.draft);
    if (previous) {
      transaction.draft = {id:previous.id, revision:previous.revision};
      transaction.aftermovieUrl ||= previous.aftermovieUrl;
    }
    if (req.body.manual === true) {
      if (previous) advances.restore(transaction, previous);
      await reviewAdvance(transaction, previous || {edition:{},lineup:[],pending:['nombre y año']});
      return res.json({success:true,state:transaction.state});
    }
  } catch(error) { return res.status(400).json({error:error.message}); }
  // Set state to EXTRAYENDO
  transaction.state = 'EXTRAYENDO';
  transaction.logs.push(`[${new Date().toISOString()}] Leyendo la fuente oficial y los recursos aportados...`);

  // Run asynchronously
  (async () => {
    try {
      const scrapedData = await readOfficialSource(transaction);
      if (scrapedData.requireEvidence) transaction.logs.push('Comprueba la autoría, las fechas y las actuaciones con el anuncio original antes de confirmar.');
      transaction.logs.push(`[${new Date().toISOString()}] Descubrimiento completado. Recursos clasificados.`);
      
      if (scrapedData.pdfs.length > 0) {
        transaction.logs.push(`[${new Date().toISOString()}] Detección de ${scrapedData.pdfs.length} archivo(s) PDF. Texto extraído.`);
      }
      const uploadedSchedules = transaction.resourceUploads.filter(resource => resource.type === 'horario').length;
      transaction.logs.push(`[${new Date().toISOString()}] Enlaces internos relevantes: ${Math.max(0, scrapedData.pages.length - 1)}. Imágenes enviadas a Gemini: ${scrapedData.images.filter(image => image.data).length}${uploadedSchedules ? ` (${uploadedSchedules} horario(s) adjunto(s))` : ''}.`);
      
      // 2. Structuring with Gemini AI
      transaction.logs.push(`[${new Date().toISOString()}] Analizando contenidos con inteligencia artificial (Gemini)...`);
      const lineupResult = await extractLineupWithAi({...scrapedData, requireEvidence:true});
      const partial = progress(lineupResult.edition, lineupResult.lineup.map(row =>
        incomingProfile(row, row.artistName, message => transaction.logs.push(message))));
      transaction.transformations=transformations(lineupResult.lineup,partial.lineup);
      if (previous && partial.edition.year !== previous.edition.year) throw Error('La fuente corresponde a otro año. El avance se conserva.');
      if (!partial.lineup.length) {
        if (previous) advances.restore(transaction,previous);
        await reviewAdvance(transaction, previous || partial);
        if (previous) transaction.result.proposal = partial;
        return;
      }
      Object.assign(lineupResult, partial, {validationIssues:[]});
      if (!partial.pending.length) normalizeAndValidateImport(lineupResult, transaction.url);
      lineupResult.edition.aftermovieUrl = transaction.aftermovieUrl;
      if (!partial.pending.length && !previous) transaction.resourceUploads = applyResourceNamesToEdition(lineupResult.edition, transaction.resourceUploads);
      if (lineupResult.validationIssues.length > 0) {
        const firstIssue = lineupResult.validationIssues[0];
        transaction.logs.push(`[${new Date().toISOString()}] ${lineupResult.validationIssues.length} actuación(es) requieren corrección manual. Primera: fila ${firstIssue.row}, ${firstIssue.artistName}, ${firstIssue.reasons.join('; ')}.`);
      }
      if (!Array.isArray(lineupResult.lineup) || lineupResult.lineup.length === 0) {
        transaction.logs.push(`[${new Date().toISOString()}] No se detectaron actuaciones. El borrador requiere más fuentes o revisión.`);
      } else {
        transaction.logs.push(`[${new Date().toISOString()}] ${lineupResult.lineup.length} actuaciones estructuradas. Procesando artistas...`);
      }

      transaction.logs.push(`[${new Date().toISOString()}] Investigando país, género y biografía en español, además de vídeo, imagen y redes sociales...`);
      lineupResult.lineup = await enrichArtistsWithAi(lineupResult.lineup, lineupResult.edition,
        (before,after)=>transaction.transformations.push(...transformations(before,after)));
      transaction.logs.push(`[${new Date().toISOString()}] Metadatos artísticos investigados. Completando identificadores musicales...`);

      const rawArtists=structuredClone(lineupResult.lineup);
      const enabled = isSpotifyConfigured();
      transaction.logs.push(enabled ? 'Contrastando candidatos de Spotify.' : 'Importación sin API de Spotify. Se conservan las referencias acreditadas.');
      transaction.checks=await spotifyIdentity.enrich(lineupResult.lineup,{enabled,
        directory:readSnapshot(path.join(__dirname, '../src/data/artistProfiles.json')).data.artists});
      if (lineupResult.lineup.some(row=>['auth_error','forbidden','rate_limited','dns_error','api_error'].includes(row.spotifyStatus)))
        transaction.logs.push('Se han detenido las consultas de Spotify para este lote. La importación continúa con las demás fuentes.');

      transaction.logs.push(`[${new Date().toISOString()}] Buscando vídeos y RRSS en fuentes abiertas verificables...`);
      lineupResult.lineup = await enrichArtistsWithOpenMetadata(lineupResult.lineup, {
        requireIdentity:true,
        logger: message => transaction.logs.push(`[${new Date().toISOString()}] ${message}`)
      });
      const { promotionalPhotos, photoNetwork } = require('./promotional-photos');
      const festivalImages = new Set(scrapedData.images.filter(image=>image.data).map(image=>image.url));
      const candidates = lineupResult.lineup.map(row=>({
        name:row.artistName,
        profile:{officialWebsite:row.officialWebsite,
          imageUrl:festivalImages.has(row.imageUrl) ? row.imageUrl : undefined}
      }));
      const photos = await promotionalPhotos(candidates,photoNetwork(require('./scraper').secureDownload));
      lineupResult.lineup.forEach((row,i)=>{
        delete row.imageUrl;
        delete row.thumbnailUrl;
        if(!photos[i]) return;
        const {url,source,kind,credit}=photos[i];
        row.imageUrl=url;
        row.sourceUrls=[...new Set([...(Array.isArray(row.sourceUrls)?row.sourceUrls:[]),kind==='festival'?transaction.url:source])];
        transaction.logs.push([row.artistName,kind==='festival'?'Foto del festival':'Foto oficial de la banda',source,credit].filter(Boolean).join(' · '));
      });
      lineupResult.lineup = lineupResult.lineup.map(row =>
        incomingProfile(normalizeSpanishArtistMetadata(row), row.artistName, message => transaction.logs.push(message)));
      if (!previous && !partial.pending.length)
        await protectExistingPhotos(lineupResult.lineup, message => transaction.logs.push(message));
      transaction.transformations.push(...transformations(rawArtists,lineupResult.lineup));
      if (previous || partial.pending.length) {
        if (previous) advances.restore(transaction,previous);
        await reviewAdvance(transaction, previous || lineupResult);
        if (previous) {
          transaction.result.proposal = {edition:partial.edition, lineup:lineupResult.lineup};
          transaction.result.report=await importReport(transaction,lineupResult.lineup,partial.pending);
        }
        return;
      }
      lineupResult.quality = await reviewProposals(lineupResult.lineup,transaction);

      transaction.logs.push(`[${new Date().toISOString()}] Comparando la propuesta con los artistas existentes en AgendaFest.xlsx...`);
      lineupResult.excelPreview = await buildImportPreview(lineupResult);
      lineupResult.excelPreview.quality = lineupResult.quality;
      lineupResult.excelPreview.report=await importReport(transaction,lineupResult.lineup,[],lineupResult.quality);
      for (const issue of lineupResult.validationIssues) lineupResult.excelPreview.report.errors.push({name:issue.artistName,row:issue.row,message:issue.reasons.join(', ')});

      transaction.logs.push(`[${new Date().toISOString()}] Proceso completado. Listo para revisión del administrador.`);
      transaction.result = lineupResult;
      transaction.state = 'PENDIENTE_REVISION';

    } catch (err) {
      transaction.state = 'FALLIDA';
      transaction.error = err.message;
      transaction.logs.push(`[${new Date().toISOString()}] ERROR CRÍTICO durante el procesamiento: ${err.message}`);
    }
  })();

  res.json({ success: true, state: 'EXTRAYENDO' });
});

app.get('/api/import/status/:id', requireAuth, (req, res) => {
  const transaction = activeImports[req.params.id];
  if (!transaction) {
    return res.status(404).json({ error: 'Transacción no encontrada.' });
  }
  const { resourceUploads, publicationFiles: _publicationFiles, ...publicTransaction } = transaction;
  res.json({ ...publicTransaction, resources: resourceUploads.map(publicResource) });
});

// POST /api/import/preview - read-only comparison; never writes the workbook.
app.post('/api/import/preview', requireAuth, async (req, res) => {
  const { importId, lineup } = req.body;
  const transaction = activeImports[importId];
  if (!transaction) return res.status(404).json({ error: 'Transacción no encontrada.' });
  if (!Array.isArray(lineup) || lineup.length === 0) {
    return res.status(400).json({ error: 'Datos de cartel inválidos.' });
  }
  try {
    advances.current(transaction.draft);
    if (transaction.result.proposal || transaction.result.pending?.length) throw Error('Guarda primero el avance con todos los datos.');
    const candidate = { ...transaction.result, lineup: progress(transaction.result.edition, lineup).lineup };
    normalizeAndValidateImport(candidate, transaction.url);
    if (candidate.validationIssues.length > 0) {
      const issue = candidate.validationIssues[0];
      throw new Error(`No se puede comparar: fila ${issue.row}, ${issue.artistName}: ${issue.reasons.join('; ')}.`);
    }
    const preview = await buildImportPreview(candidate);
    preview.quality = await reviewProposals(candidate.lineup,transaction);
    preview.report=await importReport(transaction,candidate.lineup,[],preview.quality,transformations(lineup,candidate.lineup));
    res.json({ success: true, preview });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/import/save
app.post('/api/import/save', requireAuth, async (req, res) => {
  const { importId, lineup, previewHash } = req.body;
  const transaction = activeImports[importId];

  if (!transaction) {
    return res.status(404).json({ error: 'Transacción no encontrada.' });
  }

  if (!lineup || !Array.isArray(lineup) || lineup.length === 0) {
    return res.status(400).json({ error: 'Datos de cartel inválidos.' });
  }

  if (transaction.state !== 'PENDIENTE_REVISION' || transaction.saving || savingAdvances.has(transaction.draft?.id))
    return res.status(409).json({error:'Esta revisión no está disponible para confirmar.'});
  transaction.saving = true;
  if (transaction.draft) savingAdvances.add(transaction.draft.id);
  try {
    transaction.logs.push(`[${new Date().toISOString()}] Aplicando revisión manual e iniciando escritura transaccional...`);
    
    advances.current(transaction.draft);
    if (transaction.result.proposal || transaction.result.pending?.length) throw Error('Completa y guarda el avance antes de confirmar.');
    transaction.result.lineup = progress(transaction.result.edition, lineup).lineup;
    normalizeAndValidateImport(transaction.result, transaction.url);
    if (transaction.result.validationIssues.length > 0) {
      const issue = transaction.result.validationIssues[0];
      throw new Error(`No se puede guardar: fila ${issue.row}, ${issue.artistName}: ${issue.reasons.join('; ')}.`);
    }

    if (!previewHash) {
      throw new Error('Debes generar y revisar la comparación con Excel antes de confirmar.');
    }
    const currentPreview = await buildImportPreview(transaction.result);
    if (currentPreview.previewHash !== previewHash) {
      throw new Error('La comparación ha caducado porque cambiaron los datos o el Excel. Vuelve a generarla antes de confirmar.');
    }
    const quality = await reviewProposals(transaction.result.lineup,transaction);
    const rejected = quality.find(row => row.issues.some(issue => issue.severity === 'error'));
    if (rejected) throw new Error(`No se puede guardar: fila ${rejected.row}, ${rejected.name}: ${rejected.issues.filter(issue => issue.severity === 'error').map(issue => issue.message).join(' ')} Corrige o deja vacío el dato dudoso y actualiza la comparación.`);

    // Save resources and Excel as one recoverable operation. If Excel fails,
    // every created/replaced resource is rolled back.
    let resourceCommit = null;
    const publicationFiles = publish.buildImportPublicationFiles(transaction.resourceUploads);
    try {
      resourceCommit = commitTemporaryResources(transaction.resourceUploads, transaction.result.edition);
      await saveImportToExcel(transaction.result, 'joseafd', importId);
      finalizeResourceCommit(resourceCommit, importId, transaction.resourceUploads);
    } catch (saveError) {
      if (resourceCommit) rollbackResourceCommit(resourceCommit);
      throw saveError;
    }

    transaction.state = 'REVISADA';
    transaction.publicationFiles = publicationFiles;
    transaction.resourceUploads = [];
    transaction.logs.push(`[${new Date().toISOString()}] Transacción finalizada y guardada con éxito en AgendaFest.xlsx.`);
    res.json({ success: true, state: 'REVISADA',report:await importReport(transaction,transaction.result.lineup,[],quality,transformations(lineup,transaction.result.lineup)) });

  } catch (err) {
    transaction.logs.push(`[${new Date().toISOString()}] ERROR al guardar en Excel: ${err.message}`);
    res.status(400).json({ error: err.message });
  } finally {
    transaction.saving = false;
    if (transaction.draft) savingAdvances.delete(transaction.draft.id);
  }
});

// GET /api/publish/config
app.get('/api/publish/config', requireAuth, (req, res) => {
  res.json({ publishEnabled: process.env.PUBLISH_ENABLED === 'true' });
});

// POST /api/publish/plan
app.post('/api/publish/plan', requireAuth, async (req, res) => {
  const { importId } = req.body;
  try {
    const gitState = await publish.validateGitStatus();
    const transaction = importId ? activeImports[importId] : null;
    if (importId && !transaction) {
      throw new Error('La importación asociada al plan no existe o ha caducado.');
    }
    if (transaction && transaction.state !== 'REVISADA') {
      throw new Error('La importación debe estar confirmada antes de generar el plan.');
    }
    const expectedFiles = transaction
      ? transaction.publicationFiles
      : [...publish.FIXED_PUBLICATION_FILES];
    const scopedFiles = publish.selectImportPublicationFiles(gitState.changedFiles, expectedFiles);

    const projectRoot = path.join(__dirname, '..');
    const planFiles = scopedFiles.map((name) => {
      const filePath = path.resolve(projectRoot, name);
      if (!filePath.startsWith(path.resolve(projectRoot) + path.sep)) {
        throw new Error(`Ruta de publicación no válida: "${name}"`);
      }
      return { name, sha256: getFileSha256(filePath), path: filePath };
    });

    const planId = 'PLAN-' + crypto.randomBytes(8).toString('hex').toUpperCase();
    const expiresAt = Date.now() + 600000; // 10 minutes

    const targetUrl = 'https://joseafd.github.io/agendafest/';
    let edicionId = 'resurrection-fest-2026';
    if (importId && activeImports[importId]) {
      if (activeImports[importId].result && activeImports[importId].result.edition) {
        edicionId = activeImports[importId].result.edition.id;
      }
    }

    activePublicationPlan = {
      planId,
      importId,
      state: 'PENDING',
      expiresAt,
      files: planFiles,
      commitMessage: `feat: importacion festival [${importId || 'MANUAL'}]`,
      targetUrl,
      edicionId,
      logs: [`[${new Date().toISOString()}] Plan de publicación generado exitosamente.`]
    };

    res.json({ success: true, plan: activePublicationPlan });
  } catch (err) {
    res.status(400).json({ error: 'Fallo al generar el plan de publicación: ' + err.message });
  }
});

// GET /api/publish/status/:planId
app.get('/api/publish/status/:planId', requireAuth, (req, res) => {
  const { planId } = req.params;
  if (!activePublicationPlan || activePublicationPlan.planId !== planId) {
    return res.status(404).json({ error: 'Plan de publicación no encontrado.' });
  }
  res.json({ success: true, plan: activePublicationPlan });
});

// POST /api/publish/build
app.post('/api/publish/build', requireAuth, async (req, res) => {
  try {
    const logs = await publish.runLocalBuild();
    res.json({ success: true, logs });
  } catch (err) {
    res.status(500).json({ error: 'Fallo al compilar localmente: ' + err.message });
  }
});

// POST /api/publish/deploy
app.post('/api/publish/deploy', requireAuth, async (req, res) => {
  if (process.env.PUBLISH_ENABLED !== 'true') {
    return res.status(503).json({ error: 'Publicación real desactivada. Configure PUBLISH_ENABLED=true.' });
  }

  const { planId } = req.body;
  if (!planId || !activePublicationPlan || activePublicationPlan.planId !== planId) {
    return res.status(400).json({ error: 'Plan de publicación inválido o no encontrado.' });
  }

  if (activePublicationPlan.used) {
    return res.status(400).json({ error: 'Este plan de publicación ya ha sido utilizado.' });
  }

  activePublicationPlan.used = true;

  if (Date.now() > activePublicationPlan.expiresAt) {
    activePublicationPlan.state = 'ERROR_DESPLIEGUE';
    activePublicationPlan.logs.push('Plan caducado después de 10 minutos.');
    return res.status(400).json({ error: 'El plan de publicación ha caducado.' });
  }

  // Verify file hashes did not change
  for (const f of activePublicationPlan.files) {
    const currentSha = getFileSha256(f.path);
    if (currentSha !== f.sha256) {
      activePublicationPlan.state = 'ERROR_DESPLIEGUE';
      activePublicationPlan.logs.push(`El archivo ${f.name} cambió después de generar el plan.`);
      return res.status(400).json({ error: `El archivo ${f.name} fue modificado después de generar el plan.` });
    }
  }

  let gitState;
  try {
    gitState = await publish.validateGitStatus();
  } catch (err) {
    activePublicationPlan.state = 'ERROR_DESPLIEGUE';
    activePublicationPlan.logs.push('El estado de Git cambió: ' + err.message);
    return res.status(400).json({ error: 'El estado de Git ha cambiado desde la generación del plan: ' + err.message });
  }

  const plannedFiles = activePublicationPlan.files.map(file => file.name).sort();
  const currentFiles = [...gitState.changedFiles].sort();
  if (plannedFiles.length !== currentFiles.length || plannedFiles.some((file, index) => file !== currentFiles[index])) {
    activePublicationPlan.state = 'ERROR_DESPLIEGUE';
    activePublicationPlan.logs.push('La lista de archivos cambió después de generar el plan.');
    return res.status(400).json({ error: 'La lista de archivos cambió después de generar el plan. Genere un plan nuevo.' });
  }

  try {
    activePublicationPlan.state = 'DEPLOYING';
    activePublicationPlan.logs.push('Iniciando commit y push Git...');

    const deployResult = await publish.runGitDeploy(
      activePublicationPlan.importId || 'MANUAL',
      gitState.branch,
      activePublicationPlan.files.map(file => file.name)
    );
    
    activePublicationPlan.commitSha = deployResult.sha;
    activePublicationPlan.state = 'PUSHED';
    activePublicationPlan.logs.push(deployResult.logs);

    // Trigger async background monitoring of the workflow
    monitorWorkflow(activePublicationPlan);

    res.json({ success: true, plan: activePublicationPlan });
  } catch (err) {
    activePublicationPlan.state = 'ERROR_DESPLIEGUE';
    activePublicationPlan.logs.push('Fallo en el despliegue Git: ' + err.message);
    res.status(500).json({ error: 'Fallo al desplegar en Git: ' + err.message });
  }
});

// POST /api/publish/validate
app.post('/api/publish/validate', requireAuth, async (req, res) => {
  const { url, edicionId } = req.body;
  if (!url || !edicionId) {
    return res.status(400).json({ error: 'Faltan parámetros URL o edicionId para validar.' });
  }
  try {
    const results = await publish.runV3Validation(url, edicionId);
    res.json({ success: true, results });
  } catch (err) {
    res.status(500).json({ error: 'Error durante la verificación V3: ' + err.message });
  }
});

async function monitorWorkflow(plan) {
  try {
    plan.logs.push(`Iniciando seguimiento de GitHub Actions para commit ${plan.commitSha.substring(0, 7)}...`);
    const runResult = await publish.pollGitHubAction(plan.commitSha, GITHUB_TOKEN);
    plan.logs.push(`GitHub Action finalizada con estado: ${runResult.status}, conclusión: ${runResult.conclusion}`);
    
    if (runResult.conclusion === 'success') {
      plan.state = 'VALIDATING';
      plan.logs.push(`Iniciando prueba de humo remota V3 en ${plan.targetUrl}...`);
      const v3Results = await publish.runV3Validation(plan.targetUrl, plan.edicionId);
      plan.v3Results = v3Results;
      
      const allPassed = v3Results.webStatus.passed &&
                        v3Results.manifest.passed &&
                        v3Results.serviceWorker.passed &&
                        v3Results.editionCheck.passed;
      if (allPassed) {
        plan.state = 'PUBLICADA';
        plan.logs.push('¡Publicación exitosa! Todos los checks V3 han pasado.');
        if (plan.importId && activeImports[plan.importId]) {
          activeImports[plan.importId].state = 'PUBLICADA';
          activeImports[plan.importId].logs.push(`Publicación finalizada con éxito.`);
        }
      } else {
        plan.state = 'ERROR_DESPLIEGUE';
        plan.logs.push('Fallo de validación remota V3.');
      }
    } else {
      plan.state = 'ERROR_DESPLIEGUE';
      plan.logs.push(`Error de despliegue en CI/CD: ${runResult.conclusion}`);
    }
  } catch (err) {
    plan.state = 'ERROR_DESPLIEGUE';
    plan.logs.push(`Excepción en el workflow de seguimiento: ${err.message}`);
  }
}

// Serve public static files securely
app.use(express.static(path.join(__dirname, 'public')));

// Global Fallback Error Handler (prevents stack traces from leaking)
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    if (req.path === '/api/import/resources') {
      return res.status(413).json({ error: 'El recurso supera el máximo permitido de 8 MB.' });
    }
    return res.status(413).json({ error: 'La importación supera el límite seguro de 2 MB. Reduce el cartel o los textos y vuelve a intentarlo.' });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'La petición contiene JSON inválido.' });
  }
  res.status(500).json({ error: 'Error interno del servidor' });
});

// Start server on 127.0.0.1 only
const server = app.listen(PORT, HOST, () => {
  console.log(`==================================================`);
  console.log(`🤘 AgendaFest - Importador Local Iniciado Correctamente`);
  console.log(`--------------------------------------------------`);
  console.log(`AVISO: Conexión local HTTP no cifrada`);
  console.log(`(Acceso restringido a loopback mediante token de`);
  console.log(`emparejamiento de un solo uso, caduca en 60s)`);
  console.log(`--------------------------------------------------`);
  if (pairingCode) {
    console.log(`Código de Emparejamiento: ${pairingCode}`);
    console.log(`Abre en tu navegador: http://127.0.0.1:${PORT}/`);
  } else {
    console.log(`Código expirado o ya utilizado. Reinicia el servidor.`);
  }
  console.log(`==================================================`);
});

module.exports = {
  server,
  getPairingCode: () => pairingCode,
  getSessionToken: () => require('./security').getSessionToken(),
  getActivePlan: () => activePublicationPlan,
  setActivePlan: (val) => { activePublicationPlan = val; },
  normalizeAftermovieUrl,
  normalizeAndValidateImport,
  JSON_BODY_LIMIT,
  MAX_IMPORT_ROWS
};
