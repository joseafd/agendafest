const { validateUrl } = require('./security');
const { secureDownload, scrapeFestival } = require('./scraper');
const { load } = require('./html-reader');
const { detectImage, MAX_RESOURCE_BYTES, mergeScheduleImages } = require('./resources');

const networks = ['instagram.com', 'facebook.com', 'fb.me', 'tiktok.com', 'x.com', 'twitter.com', 'threads.net', 'threads.com', 'bsky.app', 'youtube.com', 'youtu.be', 't.me'];
const guidance = 'Abre «Aportar recursos manualmente» y pega el anuncio oficial o adjunta el cartel o los horarios.';

function officialSource(value, announcement = '') {
  if (typeof value !== 'string' || value.length > 2048) throw new Error('URL de la fuente no válida.');
  validateUrl(value);
  const url = new URL(value);
  if (url.username || url.password || url.port) throw new Error('Usa un enlace público sin credenciales ni puerto especial.');
  if (typeof announcement !== 'string' || announcement.length > 12000) throw new Error('El anuncio debe tener como máximo 12.000 caracteres.');
  url.hash = '';
  const host = url.hostname.replace(/\.$/, '');
  const social = networks.some(domain => host === domain || host.endsWith('.' + domain));
  const kind = social ? 'social' : /\.pdf$/i.test(url.pathname) ? 'pdf' : /\.(jpe?g|png|webp)$/i.test(url.pathname) ? 'image' : 'web';
  if (kind !== 'web' && url.protocol !== 'https:') throw new Error('Usa un enlace HTTPS para esta fuente.');
  if (social) {
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_.*|igsh|igshid|fbclid|mibextid|si)$/i.test(key)) url.searchParams.delete(key);
    }
    if (url.pathname === '/' && !url.search) throw new Error('Indica el perfil, evento o publicación del festival.');
  }
  return { url: url.href, kind, announcement: announcement.trim() };
}

async function readOfficialSource(transaction, download = secureDownload) {
  const { url, kind, announcement } = transaction.source;
  const uploads = transaction.resourceUploads;
  const manual = announcement || uploads.some(item => ['cartel', 'horario'].includes(item.type));
  const result = { url, pages: [], tablesText: '', pdfs: [], images: [], requireEvidence: true };
  if (announcement) result.pages.push({ url, text: announcement });
  if (kind === 'web' && !announcement) {
    try {
      const web = await scrapeFestival(url);
      if (!manual) return web;
      Object.assign(result, web);
    } catch (error) {
      if (!manual) throw error;
      transaction.logs.push('Web inaccesible. Se utilizarán los adjuntos.');
    }
  } else if (!manual) {
    try {
      const { body, contentType, statusCode } = await download(url, kind === 'social' ? 2097152 : MAX_RESOURCE_BYTES, 0, new URL(url).origin);
      if (statusCode !== 200) throw new Error();
      const mime = contentType.split(';')[0].trim().toLowerCase();
      if (kind === 'social' && mime === 'text/html') {
        const $ = load(body.toString('utf8'));
        const description = $('meta[property="og:description"]').attr('content') || $('meta[name="description"]').attr('content') || '';
        if (!/20\d{2}/.test(description) || /log in|sign up|inicia sesión|iniciar sesión/i.test(description)) throw new Error();
        result.pages.push({ url, text: [$('meta[property="og:title"]').attr('content'), description].join('\n').slice(0, 12000) });
      } else if (kind === 'pdf' && mime === 'application/pdf' && body.subarray(0,5).toString() === '%PDF-') {
        const { text } = await require('pdf-parse')(body, { max: 30 });
        if (!text.trim()) throw new Error();
        result.pdfs.push({ url, text: text.slice(0, 60000) });
      } else if (kind === 'image' && detectImage(body)?.mimeType === mime) {
        result.images.push({ url, mimeType: mime, data: body.toString('base64') });
      } else throw new Error();
    } catch {
      throw new Error('No se pudo leer el anuncio público con datos de la edición. ' + guidance);
    }
  }
  // Reuse the image budget without changing the saved resource type.
  const inputs = uploads.filter(item => ['cartel', 'horario'].includes(item.type));
  const attached = mergeScheduleImages(inputs.map(item => ({ ...item, type: 'horario' })));
  if (attached.length < inputs.length) throw new Error('El cartel y los horarios superan juntos los 13 MB. Reduce su tamaño.');
  result.images = mergeScheduleImages([], [...attached, ...result.images]);
  return result;
}

module.exports = { officialSource, readOfficialSource };
