// Optional enrichment: only direct, explicitly identified official aftermovies.
// No scraping of video platforms, no browser video embeds, no administrator uploads.
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { load } = require('./html-reader');
const { secureDownload } = require('./scraper');
const exec = promisify(execFile);
const maxClip = 750_000;
const profiles = {
  'graspop-metal-meeting': {
    home: 'https://www.graspop.be/en/',
    articles: ['https://press.graspop.be/gmm26-aftermovie-afp18g'],
    origins: ['https://www.graspop.be', 'https://press.graspop.be'],
  },
  'wacken-open-air': {
    home: 'https://www.wacken.com/en/',
    articles: ['https://www.wacken.com/en/news-details/woa-2026-the-official-aftermovie-is-here/'],
    origins: ['https://www.wacken.com'],
  },
};
const movie = /\bafter[\s-]*movie\b/i;
const safeUrl = (value, page, origins) => {
  try {
    const url = new URL(value, page);
    return value && origins.includes(url.origin) && !url.username && !url.password && !url.hash ? url.href : null;
  } catch { return null; }
};
function articleLinks(html, page, origins) {
  const $ = load(html);
  return [...new Set($('a[href]').toArray().filter(node => movie.test($(node).text() + ' ' + $(node).attr('href')))
    .map(node => safeUrl($(node).attr('href'), page, origins)).filter(Boolean))].slice(0, 3);
}
function directAftermovie(html, page, origins, editionYear) {
  const $ = load(html);
  const title = [$('title').text(), $('h1').first().text(), page].join(' ');
  // Evidence must identify an aftermovie of an earlier edition, not a future trailer.
  const earlier = [...title.matchAll(/\b(20\d{2})\b/g)].some(match => +match[1] >= 2000 && +match[1] < editionYear);
  if (!movie.test(title) || !earlier) return null;
  const urls = [...new Set($('video[src], video source[src], meta[property="og:video"][content], a[href]').toArray()
    .map(node => {
      const element = $(node);
      if (node.name === 'a' && !movie.test(element.text() + ' ' + element.attr('href'))) return null;
      return safeUrl(element.attr('src') || element.attr('content') || element.attr('href'), page, origins);
    }).filter(url => url && /\.mp4$/i.test(new URL(url).pathname)))];
  return urls.length === 1 ? urls[0] : null;
}
function validClip(info, bytes) {
  const stream = info.streams?.[0];
  return bytes > 0 && bytes < maxClip && Math.abs(Number(info.format?.duration) - 10) <= 0.1 &&
    info.streams?.length === 1 && stream.codec_type === 'video' && stream.codec_name === 'h264' &&
    stream.pix_fmt === 'yuv420p' && stream.width > 0 && stream.width <= 640 && stream.height > 0 && stream.height <= 360;
}

async function clip(body, target) {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'af-hero-'));
  try {
    const input = path.join(tmp, 'input.mp4');
    const output = path.join(tmp, 'output.mp4');
    await fs.writeFile(input, body);
    const probe = async file => JSON.parse((await exec('ffprobe', ['-v', 'error', '-protocol_whitelist', 'file,pipe',
      '-f', 'mov', '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height,pix_fmt', '-of', 'json', file],
    { timeout: 15000 })).stdout);
    const info = await probe(input);
    if (+info.format?.duration < 10 || !Number.isFinite(+info.format?.duration) ||
      !info.streams?.some(stream => stream.codec_type === 'video' && stream.width >= 480 && stream.height >= 240)) return false;
    await exec('ffmpeg', ['-nostdin', '-v', 'error', '-protocol_whitelist', 'file,pipe', '-f', 'mov', '-i', input,
      '-t', '10', '-map', '0:v:0', '-an', '-sn', '-dn', '-map_metadata', '-1', '-map_chapters', '-1', '-vf', 'scale=640:360:force_original_aspect_ratio=decrease:force_divisible_by=2,fps=24',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-maxrate', '440k', '-bufsize', '440k',
      '-threads', '2', '-movflags', '+faststart', output], { timeout: 45000 });
    const final = await probe(output);
    if (!validClip(final, (await fs.stat(output)).size)) return false;
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.copyFile(output, target);
    return true;
  } finally { await fs.rm(tmp, { recursive: true, force: true }); }
}
async function refreshHeroMedia(file, mediaDir, { download = secureDownload, encode = clip } = {}) {
  const state = JSON.parse(await fs.readFile(file, 'utf8'));
  const readPage = async url => {
    const result = await download(url, 2 * 1024 * 1024, 0, new URL(url).origin);
    if (result.statusCode !== 200 || !/^text\/html\b/i.test(result.contentType)) throw new Error('Página no disponible');
    return result.body.toString('utf8');
  };
  const latest = new Map();
  for (const entry of [...state.editions, ...(state.wacken2027 ? [state.wacken2027] : [])]) {
    if (!Object.hasOwn(profiles, entry.festivalId) || entry.id <= (latest.get(entry.festivalId)?.id ?? '')) continue;
    latest.set(entry.festivalId, entry);
  }
  for (const edition of latest.values()) {
    const profile = Object.hasOwn(profiles, edition.festivalId) && profiles[edition.festivalId];
    if (!profile || !new RegExp('^' + edition.festivalId + '-20[0-9]{2}$').test(edition.id)) continue;
    const target = path.join(mediaDir, edition.id + '.mp4');
    // Keep an already verified clip, even on a failed later consultation.
    const exists = await fs.stat(target).catch(() => null);
    if (exists?.isFile() && exists.size > 0 && exists.size <= maxClip && edition.heroClip === true &&
      safeUrl(edition.heroClipSource?.page, profile.home, profile.origins) &&
      safeUrl(edition.heroClipSource?.video, profile.home, profile.origins)) continue;
    delete edition.heroClip;
    delete edition.heroClipSource;
    const year = +edition.id.slice(-4);
    let links = [];
    try { links = articleLinks(await readPage(profile.home), profile.home, profile.origins); } catch { /* optional */ }
    for (const page of [...new Set([...links, ...profile.articles])].slice(0, 4)) {
      try {
        const url = directAftermovie(await readPage(page), page, profile.origins, year);
        if (!url) continue;
        const response = await download(url, 60 * 1024 * 1024, 0, new URL(url).origin);
        if (response.statusCode !== 200 || !/^video\/mp4\b/i.test(response.contentType)) continue;
        if (await encode(response.body, target)) {
          edition.heroClip = true;
          edition.heroClipSource = { page, video: url };
          break;
        }
      } catch (error) { console.log(edition.id + ': clip no disponible (' + error.message + ')'); }
    }
    console.log(edition.id + ': ' + (edition.heroClip ? 'clip verificado' : 'logotipo'));
  }
  const next = file + '.hero-next';
  await fs.writeFile(next, JSON.stringify(state, null, 2) + '\n');
  await fs.rename(next, file);
}
if (require.main === module) refreshHeroMedia(process.argv[2], process.argv[3]).catch(error => {
  console.error(error.message); process.exitCode = 1;
});
module.exports = { articleLinks, directAftermovie, refreshHeroMedia, clip, validClip };
