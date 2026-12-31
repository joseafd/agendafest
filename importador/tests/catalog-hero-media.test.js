const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { directAftermovie, articleLinks, refreshHeroMedia } = require('../catalog-hero-media');
const page = 'https://www.wacken.com/en/news/2026-aftermovie/';
const origins = ['https://www.wacken.com'];
const html = '<h1>2026 Official Aftermovie</h1><video><source src="/media/film.mp4"></video>';

test('solo acepta un MP4 directo inequívoco de una edición anterior en origen oficial', () => {
  assert.equal(directAftermovie(html, page, origins, 2027), 'https://www.wacken.com/media/film.mp4');
  assert.equal(directAftermovie(html, page, origins, 2026), null);
  assert.equal(directAftermovie('<h1>2026 Official Aftermovie</h1><iframe src="https://youtube.com/embed/test"></iframe>', page, origins, 2027), null);
  assert.equal(directAftermovie(html.replace('/media/film.mp4', 'https://evil.example/film.mp4'), page, origins, 2027), null);
  assert.equal(directAftermovie(html.replace('</video>', '<source src="/other.mp4"></video>'), page, origins, 2027), null);
  assert.equal(directAftermovie('<h1>2026 trailer</h1><video src="/film.mp4"></video>', 'https://www.wacken.com/news/', origins, 2027), null);
});
test('descubre enlaces oficiales de aftermovies sin utilizar plataformas de terceros', () => {
  assert.deepEqual(articleLinks('<a href="/news/2026-aftermovie">Aftermovie</a><a href="https://example.com/aftermovie">Aftermovie</a>', page, origins),
    ['https://www.wacken.com/news/2026-aftermovie']);
});
test('la automatización publica solo el clip validado y no descarga de nuevo si ya existe', async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'af-hero-test-'));
  try {
    const file = path.join(temp, 'catalog.json'), media = path.join(temp, 'hero-media');
    await fs.writeFile(file, JSON.stringify({ version: 1, editions: [], wacken2027: { id: 'wacken-open-air-2027', festivalId: 'wacken-open-air' } }));
    let downloads = 0;
    const download = async url => {
      downloads++;
      if (url.endsWith('.mp4')) return { statusCode: 200, contentType: 'video/mp4', body: Buffer.from('fixture') };
      return { statusCode: 200, contentType: 'text/html', body: Buffer.from(html) };
    };
    await refreshHeroMedia(file, media, { download, encode: async () => false });
    assert.equal(JSON.parse(await fs.readFile(file)).wacken2027.heroClip, undefined);
    await refreshHeroMedia(file, media, { download, encode: async (body, target) => {
      await fs.mkdir(media, { recursive: true }); await fs.writeFile(target, body); return true;
    } });
    assert.equal(JSON.parse(await fs.readFile(file)).wacken2027.heroClip, true);
    assert.equal(JSON.parse(await fs.readFile(file)).wacken2027.heroClipSource.video, 'https://www.wacken.com/media/film.mp4');
    const before = downloads;
    await refreshHeroMedia(file, media, { download });
    assert.equal(downloads, before);
  } finally { await fs.rm(temp, { recursive: true, force: true }); }
});

test('clip validation requires silent, bounded H.264 with finite duration',()=>{
  const {validClip}=require('../catalog-hero-media');
  const video={codec_type:'video',codec_name:'h264',pix_fmt:'yuv420p',width:640,height:360};
  const info={format:{duration:'10'},streams:[video]};
  assert.equal(validClip(info,500000),true);
  assert.equal(validClip(info,750000),false);
  assert.equal(validClip({...info,format:{}},500),false);
  assert.equal(validClip({...info,streams:[video,{codec_type:'audio'}]},500),false);
  assert.equal(validClip({...info,streams:[{...video,width:1920}]},500),false);
});
