import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

// Review data is local, temporary and expressly excluded from the build.
function spotifyReviewPreview() {
  return {
    name: 'spotify-review-preview',
    apply: 'serve' as const,
    configureServer(server: import('vite').ViteDevServer) {
      server.middlewares.use('/__agendafest_local_spotify_review', async (req, res) => {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        if (req.method !== 'GET' || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) {
          res.statusCode = 403; res.end('{}'); return;
        }
        try {
          const raw = JSON.parse(await readFile(resolve(server.config.root, 'importador/temp/spotify-photo-review.json'), 'utf8'));
          if (!Array.isArray(raw.rows) || raw.rows.length > 1000 || !Number.isFinite(Date.parse(raw.createdAt)) || Date.now() - Date.parse(raw.createdAt) >= 86400000) {
            res.statusCode = 410; res.end('{}'); return;
          }
          res.end(JSON.stringify(raw));
        } catch { res.statusCode = 404; res.end('{}'); }
      });
    },
  };
}

// Keep the curated JSON intact in Studio. In production, lists need the
// identities and artwork, but biographies are only read in the detail view.
function splitArtistProfiles(): import('vite').Plugin {
  return {
    name: 'artist-profile-details',
    apply: 'build',
    enforce: 'pre',
    async load(id) {
      const [file, query] = id.split('?');
      if (!file.endsWith('/src/data/artistProfiles.json') || (query && query !== 'biographies')) return;
      this.addWatchFile(file);
      const directory = JSON.parse(await readFile(file, 'utf8'));
      const biographies: Record<string, string> = {};
      for (const artist of directory.artists) {
        if (!artist.fields.description) continue;
        biographies[artist.id] = artist.fields.description;
        artist.biographyId = artist.id;
        delete artist.fields.description;
      }
      if (query) return { code: 'export default ' + JSON.stringify(biographies), moduleType: 'js' };
      return JSON.stringify(directory);
    },
  };
}

export default defineConfig({
  plugins: [react(), spotifyReviewPreview(), splitArtistProfiles()],
  // Keep the stable React runtime reusable across changes to application code.
  build: { rolldownOptions: { output: { codeSplitting: { groups: [
    { name: 'react-runtime', test: /[\\/]node_modules[\\/](?:react|react-dom|scheduler)[\\/]/ },
  ] } } } },
  base: './',
})
