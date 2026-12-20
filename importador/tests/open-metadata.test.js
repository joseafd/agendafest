const assert = require('assert');
const {
  enrichArtistsWithOpenMetadata,
  parseWikidataResponse,
  classifyRelationUrls,
  extractMusicBrainzArtistId,
  chooseYoutubeVideo,
  buildWikidataQuery, reviewOpenMetadata
} = require('../open-metadata');

async function run() {
  let tests = 0;
  let passed = 0;
  async function test(name, fn) {
    tests++;
    try {
      await fn();
      passed++;
      console.log(`🟢 TEST ${tests} PASADO: ${name}`);
    } catch (error) {
      console.error(`🔴 TEST ${tests} FALLADO: ${name}`);
      console.error(error);
    }
  }

  console.log('=== INICIANDO PRUEBAS DE METADATOS ABIERTOS ===\n');

  await test('Wikidata usa Spotify ID y construye RRSS verificables', async () => {
    const spotifyId = '3o2dn2O0FCVsWDFSh8qxgG';
    const query = buildWikidataQuery([spotifyId]);
    assert.ok(query.includes('wdt:P1902'));
    assert.ok(query.includes(spotifyId));
    const result = parseWikidataResponse({ results: { bindings: [{
      spotify: { value: spotifyId },
      instagram: { value: 'sabatonofficial' },
      facebook: { value: 'sabaton' },
      twitter: { value: 'sabaton' },
      tiktok: { value: 'sabatonofficial' },
      youtube: { value: 'UCjQhd1APsd5NQhiVZV7GYzg' }
    }] } });
    const item = result.get(spotifyId);
    assert.strictEqual(item.instagramUrl, 'https://www.instagram.com/sabatonofficial/');
    assert.strictEqual(item.facebookUrl, 'https://www.facebook.com/sabaton');
    assert.strictEqual(item.xUrl, 'https://x.com/sabaton');
    assert.strictEqual(item.tiktokUrl, 'https://www.tiktok.com/@sabatonofficial');
    assert.strictEqual(item.socialSource, 'Wikidata');
  });

  await test('MusicBrainz clasifica relaciones sin inventar dominios', async () => {
    const metadata = classifyRelationUrls([
      { url: { resource: 'https://www.instagram.com/exampleband/' } },
      { url: { resource: 'https://www.facebook.com/exampleband' } },
      { type: 'official homepage', url: { resource: 'https://exampleband.test/' } }
    ]);
    assert.strictEqual(metadata.instagramUrl, 'https://www.instagram.com/exampleband/');
    assert.strictEqual(metadata.facebookUrl, 'https://www.facebook.com/exampleband');
    assert.strictEqual(metadata.officialWebsite, 'https://exampleband.test/');
    assert.strictEqual(extractMusicBrainzArtistId({ relations: [{ artist: { id: 'artist-mbid' } }] }), 'artist-mbid');
  });

  await test('YouTube selecciona un vídeo oficial relacionado con el artista', async () => {
    const selected = chooseYoutubeVideo([
      { id: { videoId: 'wrong' }, snippet: { title: 'Metal compilation', channelTitle: 'Various' } },
      { id: { videoId: 'right' }, snippet: { title: 'Sabaton - Example (Official Music Video)', channelTitle: 'Sabaton' } }
    ], 'Sabaton');
    assert.strictEqual(selected, 'https://www.youtube.com/watch?v=right');
    assert.strictEqual(chooseYoutubeVideo([
      { id: { videoId: 'wrong' }, snippet: { title: 'Unrelated video', channelTitle: 'Other' } }
    ], 'Sabaton'), null);
  });

  await test('La cadena completa combina Wikidata y YouTube una sola vez por artista', async () => {
    const spotifyId = '3o2dn2O0FCVsWDFSh8qxgG';
    let youtubeCalls = 0;
    const lineup = [
      { artistName: 'Sabaton', spotifyId },
      { artistName: 'Sabaton', spotifyId }
    ];
    const enriched = await enrichArtistsWithOpenMetadata(lineup, {
      cache: {},
      enableMusicBrainz: false,
      fetchWikidata: async () => new Map([[spotifyId, {
        instagramUrl: 'https://www.instagram.com/sabatonofficial/',
        socialSource: 'Wikidata'
      }]]),
      fetchYoutube: async () => {
        youtubeCalls++;
        return {
          status: 'found',
          youtubeUrl: 'https://www.youtube.com/watch?v=right',
          youtubeSource: 'YouTube Data API'
        };
      },
      youtubeApiKey: 'test-key'
    });
    assert.strictEqual(youtubeCalls, 1);
    assert.strictEqual(enriched.length, 2);
    assert.strictEqual(enriched[0].instagramUrl, 'https://www.instagram.com/sabatonofficial/');
    assert.strictEqual(enriched[1].youtubeUrl, 'https://www.youtube.com/watch?v=right');
  });


  // Synthetic response fixtures; never consult the live services.
  const ref = {edition:'copenhell-2027',name:'Example Band',url:'https://copenhell.dk/artist/example-band/'};
  const insta='https://instagram.com/exampleband', fb='https://facebook.com/exampleband';
  const mbid='90b8f9f7-dfda-409c-a9dc-391bd0de6d8a';
  const group={id:mbid,type:'Group',country:'BE',genres:[{name:'post-hardcore'},{name:'post-metal'}],
    relations:[{url:{resource:insta}},{url:{resource:fb}}], 'life-span':{begin:'2013'}};
  const claim = value => ({rank:'normal',mainsnak:{datavalue:{value}}});
  const entity={id:'Q12345', claims:{P2003:[claim('exampleband')],P2013:[claim('exampleband')],
    P495:[claim({id:'Q31'})],P571:[claim({precision:9,time:'+2013-00-00T00:00:00Z'})],P434:[claim(mbid)]}};
  const record={id:'example',name:ref.name,sources:[{name:ref.name,url:ref.url}],locked:[],
    fields:{instagramUrl:insta,facebookUrl:fb}};
  const fixture = () => structuredClone({appearance:ref,directory:{artists:[record]},observation:{state:'read',profile:{}},
    responses:{musicbrainz:[group],wikidata:[entity]},reviewedOn:'2026-12-20'});
  const field=(report,name)=>report.proposals.find(p=>p.field===name);
  await test('Simulación: dos perfiles sociales exactos por proveedor, propuestas en español, no muta entradas', async()=>{
    const input=fixture(), before=structuredClone(input);
    const result=await reviewOpenMetadata(input);
    assert.deepStrictEqual(input,before);
    assert.equal(result.state,'reviewed');
    assert.equal(field(result,'country').value,'Bélgica');
    assert.equal(field(result,'genre').value,'Post-hardcore, Post-metal');
    assert.equal(field(result,'description').status,'candidate-review');
    assert.match(field(result,'description').value,/2013/);
    assert.equal(result.sources.length,2);
    assert.deepStrictEqual(await reviewOpenMetadata(input),result);
  });
  await test('No vincula homónimos ni acepta una única red',async()=>{
    const input=fixture();
    input.directory.artists[0].sources[0].url='https://copenhell.dk/artist/other-band';
    assert.equal((await reviewOpenMetadata(input)).reason,'exact-record-not-unique');
    const weak=fixture();
    weak.responses.musicbrainz[0].relations.pop();
    assert.equal((await reviewOpenMetadata(weak)).reason,'provider-social-conflict-or-insufficient');
  });
  await test('Rechaza dos candidatos de un proveedor y referencias exactas duplicadas',async()=>{
    const input=fixture();input.responses.musicbrainz.push({...group,id:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'});
    assert.equal((await reviewOpenMetadata(input)).reason,'ambiguous-provider-results');
    const duplicate=fixture();duplicate.directory.artists.push({...record,id:'other'});
    assert.equal((await reviewOpenMetadata(duplicate)).reason,'exact-record-not-unique');
  });
  await test('Rechaza redes reutilizadas y Spotify oficial contradictorio',async()=>{
    const input=fixture();input.directory.artists.push({id:'other',sources:[],fields:{facebookUrl:fb}});
    assert.equal((await reviewOpenMetadata(input)).reason,'insufficient-social-evidence');
    const spotify=fixture();spotify.directory.artists[0].verifiedSpotify='AAAAAAAAAAAAAAAAAAAAAA';
    spotify.observation.profile.spotifyUrl='https://open.spotify.com/artist/BBBBBBBBBBBBBBBBBBBBBB';
    assert.equal((await reviewOpenMetadata(spotify)).reason,'official-spotify-conflict');
  });
  await test('Bloqueos y supresiones de Studio conservados; no recorta géneros ni escribe biografía contradictoria',async()=>{
    const input=fixture();input.directory.artists[0].fields.country=null;
    input.directory.artists[0].locked=['country'];input.responses.musicbrainz[0].genres.push({name:'post-rock'});
    const result=await reviewOpenMetadata(input);
    assert.equal(field(result,'country').status,'protected');
    assert.equal(field(result,'genre').status,'conflict');
    assert.equal(field(result,'description').status,'conflict');
  });
  await test('Retiene género existente y bloquea fechas 2013/2014; discrepancias visibles',async()=>{
    const input=fixture();input.directory.artists[0].fields.genre='Mathrock';
    input.responses.wikidata[0].claims.P571=[claim({precision:9,time:'+2014-00-00T00:00:00Z'})];
    input.responses.wikidata[0].claims.P2031=[claim({precision:9,time:'+2013-00-00T00:00:00Z'})];
    const result=await reviewOpenMetadata(input);
    assert.equal(field(result,'genre').status,'conflict');
    assert.equal(field(result,'description').status,'conflict');
    assert.ok(result.factChecks.find(f=>f.field==='formedYear').conflict);
  });
  await test('Prioriza ficha oficial y no examina datos externos si no hay huecos',async()=>{
    const input=fixture();input.observation.profile={country:'Belgium',genre:'Post-hardcore',description:'Ya disponible'};
    input.responses.musicbrainz=[null,null];
    assert.equal((await reviewOpenMetadata(input)).state,'nothing-missing');
  });
  await test('No confunde dos fuentes cruzadas con identidades independientes, ni acepta MBID contradictorio',async()=>{
    const input=fixture();input.responses.wikidata[0].claims.P434=[claim('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee')];
    assert.equal((await reviewOpenMetadata(input)).reason,'cross-provider-id-conflict');
  });
  await test('Ignora etiquetas Wikidata desconocidas/ambiguas y rechaza respuesta inválida',async()=>{
    const input=fixture();input.responses.wikidata[0].claims.P136=[claim({id:'Q123'})];
    assert.equal(field(await reviewOpenMetadata(input),'genre').status,'conflict');
    input.responses.musicbrainz[0].relations={};
    assert.equal((await reviewOpenMetadata(input)).reason,'invalid-provider-result');
  });
  await test('Spotify incompatible del proveedor impide la propuesta aunque coincidan dos redes',async()=>{
    const input=fixture();input.directory.artists[0].verifiedSpotify='AAAAAAAAAAAAAAAAAAAAAA';
    input.responses.wikidata[0].claims.P1902=[claim('BBBBBBBBBBBBBBBBBBBBBB')];
    assert.equal((await reviewOpenMetadata(input)).reason,'provider-spotify-conflict');
  });
  await test('Wikidata: género con etiqueta de su entidad y actividad sin fecha de fundación',async()=>{
    const input=fixture();input.responses.musicbrainz=[];
    input.responses.wikidata[0].claims.P136=[claim({id:'Q123'})];
    input.responses.wikidataLabels={Q123:{id:'Q123',labels:{en:{value:'post-metal'}}}};
    delete input.responses.wikidata[0].claims.P571;
    input.responses.wikidata[0].claims.P2031=[claim({precision:9,time:'+2013-00-00T00:00:00Z'})];
    const result=await reviewOpenMetadata(input);
    assert.equal(field(result,'genre').value,'Post-metal');
    assert.doesNotMatch(field(result,'description').value,/2013/);
  });
  await test('No atribuye información de página oficial no comprobada',async()=>{
    const input=fixture();input.observation.state='unconfirmed';
    assert.equal((await reviewOpenMetadata(input)).reason,'official-appearance-not-confirmed');
  });

  console.log('\n==================================================');
  console.log(`Metadatos abiertos: ${passed} / ${tests} superadas.`);
  console.log('==================================================');
  process.exit(passed === tests ? 0 : 1);
}

run();
