// Offline only: local snapshots in, JSON report on stdout. No monitors or writes to project data.
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { collectAppearances } = require('../importador/artist-identity-review.js');
const { reviewOpenMetadata } = require('../importador/open-metadata.js');
const { readCopenhellProfile } = require('../importador/copenhell-profile-review.js');
const [catalogPath, roadburnPath, reviewedOn, manifestPath, ...extra] = process.argv.slice(2);
if (!catalogPath || !roadburnPath || !reviewedOn || !/^\d{4}-\d{2}-\d{2}$/.test(reviewedOn) || extra.length) {
  console.error('Uso: node tools/review-artist-coverage.mjs catálogo.json roadburn.json AAAA-MM-DD [fixtures.json]');
  process.exitCode = 1;
} else {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
  const [catalog, roadburn, directory] = await Promise.all([readJson(catalogPath), readJson(roadburnPath), readJson(root + 'src/data/artistProfiles.json')]);
  const appearances = await collectAppearances(catalog, roadburn, reviewedOn);
  const manifest = manifestPath ? await readJson(manifestPath) : [];
  if (!Array.isArray(manifest) || manifest.length > 61) throw new Error('Manifiesto Copenhell no válido');
  const seen = new Set(), observations = [], openMetadata = [];
  for (const entry of manifest) {
    const appearance = appearances.find(a => a.edition === 'copenhell-2027' && a.url === entry?.url);
    if (!appearance || seen.has(entry.url)) throw new Error('Referencia Copenhell ausente o duplicada en el cartel guardado');
    seen.add(entry.url);
    const observation = {url: entry.url, ...await readCopenhellProfile(appearance, entry.html)};
    observations.push(observation);
    if (entry.openMetadata) openMetadata.push(await reviewOpenMetadata({ appearance, directory, observation, responses: entry.openMetadata, reviewedOn }));
  }
  // Vite is used only to load the actual TypeScript profile resolution logic, without serving HTTP.
  const cacheDir = await mkdtemp(join(tmpdir(), 'af-coverage-'));
  let server;
  try {
    server = await createServer({ root, cacheDir, logLevel: 'silent', optimizeDeps: { noDiscovery: true, include: [] }, configFile: false, appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null } });
    const { reviewArtistCoverage } = await server.ssrLoadModule('/tools/artist-coverage.ts');
    const report = reviewArtistCoverage(appearances, directory, observations, reviewedOn);
    // An external contradiction can only retain a local proposal for review, never promote it.
    for (const result of openMetadata) for (const external of result.proposals.filter(p => p.status === 'conflict')) {
      for (const proposal of report.proposals.filter(p => p.url === result.appearance.url && p.edition === result.appearance.edition && p.field === external.field && ['candidate', 'candidate-review'].includes(p.status))) {
        proposal.status = 'conflict';
        proposal.externalConflict = true;
      }
    }
    console.log(JSON.stringify({ ...report, ...(openMetadata.length && { openMetadata }) }, null, 2));
  } finally { await server?.close(); await rm(cacheDir, { recursive: true, force: true, maxRetries: 3 }); }
}
