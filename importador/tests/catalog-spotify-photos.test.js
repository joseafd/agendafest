const assert = require('node:assert/strict');
const { test } = require('node:test');
const { reviewSpotifyPhotos, selectPhotos, createSpotifyIntakeReviewer } = require('../catalog-spotify-photos');
const { getSpotifyArtistById, findSpotifyArtistCandidates } = require('../spotify');

test('Studio requires independent evidence, handles homonyms and rejects substitutions', async () => {
  const {reviewer,enrich,assess,validateAssignments}=require('../spotify-identity');
  const row={artistName:'Alpha',country:'Francia',genre:'Heavy metal',albums:['Disco de prueba']};
  const candidate={name:'Alpha',genres:['heavy metal'],id:a,images:response(a).images};
  const review=reviewer({lookup:async()=>({country:'FR',name:'Alpha'}),albums:async()=>['Disco de prueba']});
  assert.equal(assess(row,candidate).accepted,false);
  assert.equal(assess(row,{...candidate,country:'ES'},true).conflict,true);
  const matched={...row};
  const checks=await enrich([matched],{enabled:true,review,search:async()=>[candidate]});
  assert.equal(matched.spotifyId,a);
  assert.equal(checks[0].discography,'coincide');
  assert.equal(checks[0].genre,'coincide');
  const ambiguous={...row};
  await enrich([ambiguous],{enabled:true,review,search:async()=>[candidate,{...candidate,id:b,popularity:99}]});
  assert.equal(ambiguous.spotifyId,'');
  assert.equal(ambiguous.imageUrl,undefined);
  const invalid=validateAssignments([{...row,spotifyId:b}],[{issues:[]}],checks,[]);
  assert.equal(invalid[0].issues[0].severity,'error');
  const unknown=reviewer({lookup:async()=>{throw Error('offline')},albums:async()=>[]});
  assert.equal((await unknown(row,{...candidate,spotifyUrl:spotify(a)})).accepted,false);
});

test('Import report distinguishes slots, repeated links, changes and missing evidence', async () => {
  const {catalogReport}=require('../import-report');
  const show={name:'Alpha',profile:{country:'FRANCE',instagramUrl:'https://instagram.com/alpha'},programme:{date:'2027-01-01'}};
  const second={...show,programme:{date:'2027-01-02'}};
  const audit=catalogReport(edition([show,second,second,{...show,name:'Beta'}]),{results:[{name:'Alpha',issues:[{severity:'error',message:'Error de prueba'}]}]});
  assert.equal(audit.duplicates.length,2);
  assert.equal(audit.changes[0].before,'FRANCE');
  assert.equal(audit.changes[0].after,'Francia');
  assert.equal(audit.errors.length,1);
  const {createQualityChecker}=require('../artist-quality');
  const check=await createQualityChecker([]);
  const issues=check({name:'Alpha',fields:{description:'Alpha is an estadounidense band',youtubeUrl:'https://youtu.be/d_k8S-L81_A'}});
  assert.ok(issues.some(i=>i.code==='mixed-biography'));
  assert.ok(issues.some(i=>i.code==='quarantined-social'));
});

const a = 'A'.repeat(22), b = 'B'.repeat(22), c = 'C'.repeat(22);
const spotify = id => `https://open.spotify.com/artist/${id}`;
const source = name => `https://festival.example/artists/${name.toLowerCase()}`;
const photo = size => `https://i.scdn.co/image/test-${size}`;
const response = id => ({ id, images: [640, 160, 300].map(width => ({ width, height: width, url: photo(width) })) });
const appearance = (name, id, fields = {}) => ({ name, url: source(name), profile: { ...fields, ...(id && { spotifyUrl: spotify(id) }) } });
const edition = artists => ({ lineupWatch: { artists } });
test('Studio prioriza foto de festival, conserva la ficha y bloquea sustituciones', async () => {
  const img='https://festival.example/alpha.jpg';
  const saved='https://band.example/saved.jpg';
  const roster=[appearance('Alpha',a,{imageUrl:img,officialWebsite:'https://alpha.example/'}),
    appearance('Beta',b,{imageUrl:'https://festival.example/beta.jpg'}), appearance('Gamma',c)];
  const calls=[];
  const report=await reviewSpotifyPhotos(edition(roster),[artist('Beta',b,{imageUrl:saved}),artist('Gamma',c,{imageUrl:null})],
    {lookup:async id=>({...response(id),name:id===a?'Alpha':'Beta'}),photoSources:{
      check:async url=>{calls.push(url);return true;},page:async url=>calls.push(url)}});
  assert.deepEqual(calls,[img]);
  assert.equal(report.results[0].preferredPhoto,img);
  assert.equal(report.results[0].photoOrigin.kind,'festival');
  assert.equal(report.results[1].preferredPhoto,saved);
  assert.equal(report.results[2].status,'protected');
  assert.equal(report.results[2].preferredPhoto,undefined);
});

test('sin Spotify se pasa de foto fallida a prensa oficial y se registra el crédito',async()=>{
  const {load}=require('../html-reader');
  const band='https://alpha.example';
  const roster=[appearance('Alpha',undefined,{imageUrl:'https://festival.example/missing.jpg',officialWebsite:band})];
  const report=await reviewSpotifyPhotos(edition(roster),[],{enabled:false,photoSources:{
    check:async url=>!url.includes('missing'),
    page:async url=>load(url===band?'<h1>Alpha</h1><a href="/press">Press kit</a><img alt="Alpha" src="/regular.jpg">':
      url===band+'/press'?'<figure><img alt="Alpha" src="/alpha-press.jpg"><figcaption>Foto de Ana</figcaption></figure>':'<h1>Beta</h1>')}});
  assert.equal(report.requests,0);
  assert.equal(report.coverage.current,1);
  assert.deepEqual(report.results[0].photoOrigin,{kind:'band',url:band+'/alpha-press.jpg',source:band+'/press',credit:'Foto de Ana'});
});

test('se descartan imágenes compartidas, carteles, logos, sitios ajenos y cuentas de Spotify',async()=>{
  const {load}=require('../html-reader');
  const roster=['Alpha','Beta'].map(name=>appearance(name,undefined,{imageUrl:'https://festival.example/shared.jpg',
    thumbnailUrl:photo(640),officialWebsite:'https://'+name.toLowerCase()+'.example'}));
  const report=await reviewSpotifyPhotos(edition(roster),[],{enabled:false,photoSources:{
    check:async()=>true,page:async()=>load('<h1>Alpha</h1><img alt="Alpha" src="/logo.jpg"><img alt="Alpha" src="/cartel.jpg"><img alt="Beta" src="/beta.jpg">')}});
  assert.equal(report.coverage.current,0);
  assert.ok(report.results.every(row=>!row.preferredPhoto && !row.fallbackPhoto));
});
const artist = (name, id, fields = {}, locked = []) => ({ name, sources: [{ name, url: source(name) }],
  fields: { ...fields, ...(id && { spotifyUrl: spotify(id) }) }, locked, ...(id && { verifiedSpotify: id }) });

test('Spotify selects suitable sizes only from the matching ID and trusted CDN', () => {
  assert.deepEqual(selectPhotos(response(a), a), { spotifyUrl: spotify(a), imageUrl: photo(640), thumbnailUrl: photo(300) });
  assert.equal(selectPhotos(response(b), a), undefined);
  assert.equal(selectPhotos({ id: a, images: [{ url: 'https://i.scdn.co.evil.example/a', width: 640, height: 640 }] }, a), undefined);
});

test('Spotify overrides an unlocked photo only in the proposal; no mutation or repeated ID requests', async () => {
  const record = artist('Alpha', a, { imageUrl: 'https://festival.example/alpha.jpg' });
  const lineup = edition([appearance('Alpha', a), { ...appearance('Alpha', a), url: source('alpha-second') }]);
  const original = JSON.stringify([lineup, record]);
  const calls = [];
  const report = await reviewSpotifyPhotos(lineup, [record], { lookup: async id => { calls.push(id); return response(id); } });
  assert.deepEqual(calls, [a]);
  assert.deepEqual(report.counts, { spotify: 2 });
  assert.equal(report.results[0].preferredPhoto, photo(640));
  assert.equal(report.results[0].fallbackPhoto, record.fields.imageUrl);
  assert.equal(JSON.stringify([lineup, record]), original);
});

test('locked/suppressed photos, legacy unconfirmed links and collisions are not queried', async () => {
  const locked = artist('Lock', a, { imageUrl: 'https://festival.example/lock.jpg' }, ['imageUrl']);
  const suppressed = artist('Hide', b, { imageUrl: null });
  const legacy = artist('Legacy', undefined, { spotifyUrl: spotify(c) });
  const report = await reviewSpotifyPhotos(edition([appearance('Lock', a), appearance('Hide', b), appearance('Legacy'),
    appearance('Other', a)]), [locked, suppressed, legacy], { lookup: async () => assert.fail('Unexpected lookup') });
  assert.equal(report.results[0].status, 'protected');
  assert.equal(report.results[1].preferredPhoto, undefined);
  assert.equal(report.results[2].status, 'needs-identity');
  assert.equal(report.results[3].status, 'identity-conflict');
  assert.equal(report.requests, 0);
});

test('official reference without a directory record works; mismatches and limits preserve fallback', async () => {
  const lineup = edition([appearance('Alpha', a, { imageUrl: 'https://festival.example/alpha.jpg' }), appearance('Beta', b), appearance('Gamma', c)]);
  const report = await reviewSpotifyPhotos(lineup, [], { limit: 2, lookup: async id => id === a ? response(b) : response(id) });
  assert.deepEqual(report.counts, { 'identity-conflict': 1, spotify: 1, deferred: 1 });
  assert.equal(report.results[0].fallbackPhoto, lineup.lineupWatch.artists[0].profile.imageUrl);
  assert.equal(report.results[0].preferredPhoto, undefined);
});

test('rate limit stops the batch without removing a festival photo', async () => {
  const report = await reviewSpotifyPhotos(edition([appearance('Alpha', a, { imageUrl: 'https://festival.example/alpha.jpg' }), appearance('Beta', b)]), [], {
    lookup: async () => { throw Object.assign(new Error('rate limit'), { status: 429 }); },
  });
  assert.deepEqual(report.counts, { unavailable: 1, deferred: 1 });
  assert.equal(report.requests, 1);
  assert.ok(report.results[0].fallbackPhoto);
});

test('name search only proposes review links, even a unique exact name never attaches a photo', async () => {
  const report = await reviewSpotifyPhotos({ posterLineup: { source: 'https://festival.example/poster', artists: [{ name: 'Alpha' }] } }, [], {
    lookup: async () => assert.fail('Name-only lookup'),
    search: async () => [{ id: a, name: 'Alpha', images: response(a).images }, { id: b, name: 'Not Alpha' }],
  });
  assert.equal(report.results[0].status, 'needs-identity');
  assert.deepEqual(report.results[0].candidates, [{ name: 'Alpha', spotifyUrl: spotify(a), hasPhoto: true, thumbnailUrl: photo(300), imageUrl: photo(640) }]);
  assert.equal(report.results[0].searchState, 'candidate-photo');
  assert.equal(report.results[0].preferredPhoto, undefined);
});

test('Spotify search accepts accent and apostrophe variants, retries only within budget, and never merges names', async () => {
  const calls = [];
  const report = await reviewSpotifyPhotos(edition([appearance('Órbita Kadáver'), appearance("Steve 'n' Seagulls")]), [], {
    limit: 3, search: async name => {
      calls.push(name);
      if (name === 'Órbita Kadáver') return [];
      if (name === 'Orbita Kadaver') return [{ ...response(a), name: 'ORBITA KADAVER' }];
      return [{ ...response(b), name: "Steve'n'Seagulls" }, { ...response(c), name: "Steve 'n' Seagulls" }];
    },
  });
  assert.deepEqual(calls, ['Órbita Kadáver', 'Orbita Kadaver', "Steve 'n' Seagulls"]);
  assert.equal(report.results[0].searchState, 'candidate-photo');
  assert.equal(report.results[0].candidates[0].nameVariant, true);
  assert.equal(report.results[0].preferredPhoto, undefined);
  assert.equal(report.results[1].searchState, 'ambiguous');
});

test('explicit user Spotify reference verifies the returned name and rejects mismatched IDs or names', async () => {
  const input = { ...appearance('Órbita Kadáver', a), userSpotify: true };
  const report = await reviewSpotifyPhotos(edition([input]), [], { lookup: async id => ({ ...response(id), name: 'ORBITA KADAVER' }) });
  assert.equal(report.results[0].status, 'spotify');
  assert.equal(report.results[0].suppliedAccount, true);
  const mismatch = await reviewSpotifyPhotos(edition([input]), [], { lookup: async id => ({ ...response(id), name: 'Other' }) });
  assert.equal(mismatch.results[0].status, 'identity-conflict');
});

test('short biography is composed from an explicitly named subject and sourced year, never a different band or event date', async () => {
  const { load } = require('../html-reader');
  const { reviewBiographies } = require('../intake-biography');
  const roster = [appearance('Alpha', undefined, { genre: 'Metal' }), appearance('Beta'), appearance('Gamma'), appearance('Delta', undefined, { description: 'Existing source text.' })];
  const before = JSON.stringify(roster);
  const result = await reviewBiographies(roster, async url => load(url.endsWith('alpha') ? '<h1>Alpha</h1><main><p>Alpha was formed in 2020. Promotional wording.</p></main>' : '<h1>Beta</h1><main><p>Another band was formed in 2010. Festival starts in 2027.</p></main>'), '2026-12-27');
  assert.match(result[0].profile.description, /2020/);
  assert.equal(result[0].biographyEvidence, roster[0].url);
  assert.doesNotMatch(result[0].profile.description, /Promotional/);
  assert.equal(result[1].profile.description, undefined);
  assert.equal(result[2].profile.description, undefined);
  assert.equal(result[3].profile.description, 'Existing source text.');
  assert.equal(JSON.stringify(roster), before);
  const { readBiographyFacts } = require('../intake-biography');
  assert.deepEqual(readBiographyFacts(load('<h1>Alpha</h1><script type="application/ld+json">{"@type":"MusicGroup","name":"Alpha","foundingDate":"2015"}</script>'), 'Alpha', '2026-12-27'), { formed: 2015 });
  assert.equal(readBiographyFacts(load('<h1>Alpha</h1><main><p>Alpha formed in 2010.</p><p>Alpha formed in 2015.</p></main>'), 'Alpha', '2026-12-27'), undefined);
  const { reviewIntakeQuality } = require('../artist-quality');
  const quality = await reviewIntakeQuality(edition(result), [], undefined, undefined);
  assert.equal(quality.biographies, 2);
  assert.equal(quality.results[0].biography.source, roster[0].url);
  assert.equal(quality.results[1].biography, null);
});

test('BIO uses official site, matched Wikipedia, festival, then factual initial draft; no formation date required', async () => {
  const { load } = require('../html-reader');
  const { reviewBiographies } = require('../intake-biography');
  const roster = ['Alpha','Beta','Gamma','Delta','Epsilon'].map(name => ({ ...appearance(name, undefined, { country:'Spain', genre:'Metal', ...(name==='Alpha' && {officialWebsite:'https://alpha.example/'}) }), biographySource:source(name) }));
  const calls=[];
  const wikiPage = (name, extract, lang) => ({title:name,extract,fullurl:`https://${lang}.wikipedia.org/wiki/${name}`});
  const result = await reviewBiographies(roster, async url => {
    calls.push(url);
    if(url==='https://alpha.example/') return load('<title>Alpha | Official Website</title><a href="/bio">Biography</a>');
    if(url==='https://alpha.example/bio') return load('<title>Biography | Alpha</title><main><p>Alpha released their debut album, "First Record".</p><p>See them at the 2027 festival!</p></main>');
    if(url===source('Gamma')) return load('<h1>Gamma</h1><article><p>Gamma released their debut album "Third Record".</p></article>');
    return load('<h1>Other artist</h1><p>Other artist formed in 2000.</p>');
  }, '2026-12-27',{concurrency:1, festivalSource:'https://festival.example/',getJson:async url=>{
    calls.push(url);const u=new URL(url), lang=u.hostname.split('.')[0],name=u.searchParams.get('titles').split('|')[0];
    return {query:{pages:name==='Beta'?[wikiPage('Beta', 'Beta is a Spanish metal band. Beta released their debut album "Second Record".',lang)]:name==='Gamma'?[wikiPage('Gamma','Gamma is a Swedish metal band formed in 2001.',lang)]:name==='Epsilon'?[wikiPage('Epsilon','Epsilon is a Spanish metal band.',lang)]:[]}};
  },composeFallback:async rows=>new Map(rows.map(r=>[r.name,r.text]))});
  assert.equal(result[0].biographySourceType,'Web oficial'); assert.match(result[0].profile.description,/First Record/);assert.doesNotMatch(result[0].profile.description,/2027|festival/i);
  assert.equal(result[1].biographySourceType,'Wikipedia');assert.match(result[1].profile.description,/Second Record/);
  assert.equal(result[2].biographySourceType,'Ficha de artista del festival');assert.doesNotMatch(result[2].profile.description,/2001/);
  assert.equal(result[3].biographyInitial,true);assert.equal(result[3].biographySourceType,'IA · datos contrastados');
  assert.equal(result[4].biographyInitial,true);assert.equal(result[4].biographySourceType,'Wikipedia');
  assert.equal(calls.some(url=>url.includes('titles=Alpha')),false);
  const quality=await require('../artist-quality').reviewIntakeQuality(edition(result),[],undefined,undefined);
  assert.equal(quality.biographies,3); assert.equal(quality.initialBiographies,2);
  const { readBiographyFacts, bioFromFacts }=require('../intake-biography');
  const city=readBiographyFacts(load('<h1>Alpha</h1><main><p>Alpha is a Spanish metal band from Madrid.</p></main>'),'Alpha','2026-12-27');
  const cityBio=bioFromFacts(roster[0],city);
  assert.match(cityBio.text,/Madrid/);assert.equal(cityBio.initial,false);
  const vocalist=readBiographyFacts(load('<h1>Alpha</h1><main><p>Alpha is a Spanish singer and lead vocalist of Iron Example.</p></main>'),'Alpha','2026-12-27');
  assert.equal(vocalist.vocalistOf,'Iron Example');assert.equal(bioFromFacts(roster[0],vocalist).initial,false);
});

test('official website artist account distinguishes a band from a solo artist, playlists and spoofed links', async () => {
  const { load } = require('../html-reader');
  const { reviewOfficialSites } = require('../intake-official-sites');
  const lineup = [appearance('Alpha', undefined, { officialWebsite: 'https://alpha.example/' }),
    appearance('Beta', undefined, { officialWebsite: 'https://beta.example/' })];
  const pages = await reviewOfficialSites(lineup, async url => load(url.includes('alpha') ? `<title>Alpha | Official Website</title>
    <a href="${spotify(a)}?si=test">Alpha</a><a href="https://open.spotify.com/intl-de/artist/${b}">Singer</a>
    <a href="https://open.spotify.com/playlist/${c}">Playlist</a><iframe src="https://open.spotify.com.evil.example/artist/${c}"></iframe>` :
    `<title>Another band</title><a href="${spotify(c)}">Wrong</a>`));
  assert.deepEqual(pages.summary, { eligible: 2, checked: 2, failed: 0, found: 1, deferred: 0 });
  assert.deepEqual(pages.artists[0].officialSiteAccounts.ids, [a, b]);
  assert.equal(pages.artists[1].officialSiteAccounts, undefined);
  const report = await reviewSpotifyPhotos(edition(pages.artists), [], { search: async name => name === 'Alpha' ?
    [{ ...response(a), name }, { ...response(b), name: 'Singer' }, { ...response(c), name }] : [{ ...response(c), name }] });
  assert.equal(report.requests, 2);
  assert.equal(report.results[0].status, 'spotify');
  assert.equal(report.results[0].websiteEvidence, 'https://alpha.example');
  assert.equal(report.results[0].preferredPhoto, photo(640));
  assert.equal(report.results[1].status, 'needs-identity');
  assert.equal(lineup[0].officialSiteAccounts, undefined);
});

test('website evidence never chooses between two matching accounts or bypasses conflicts and locks', async () => {
  const input = { ...appearance('Alpha'), officialSiteAccounts: { url: 'https://alpha.example', ids: [a, b] } };
  const search = async () => [{ ...response(a), name: 'Alpha' }, { ...response(b), name: 'Alpha' }];
  const ambiguous = await reviewSpotifyPhotos(edition([input]), [], { search });
  assert.equal(ambiguous.results[0].searchState, 'ambiguous');
  const unique = { ...input, officialSiteAccounts: { ...input.officialSiteAccounts, ids: [a] } };
  const other = { ...artist('Alpha', b), sources: [] };
  assert.equal((await reviewSpotifyPhotos(edition([unique]), [other], { search })).results[0].status, 'identity-conflict');
  const locked = { ...artist('Alpha', undefined, { imageUrl: null }), sources: [] };
  assert.equal((await reviewSpotifyPhotos(edition([unique]), [locked], { search })).results[0].status, 'protected');
  const noPhoto = await reviewSpotifyPhotos(edition([unique]), [], { search: async () => [{ id: a, name: 'Alpha', images: [] }] });
  assert.equal(noPhoto.results[0].status, 'no-photo');
  assert.equal(noPhoto.results[0].spotifyUrl, spotify(a));
});

test('official website reviews are bounded and do not query shared domains', async () => {
  const { reviewOfficialSites } = require('../intake-official-sites');
  const roster = ['Alpha', 'Beta', 'Gamma', 'Delta'].map((name, i) => appearance(name, undefined,
    { officialWebsite: i < 2 ? `https://label.example/${name}` : `https://${name.toLowerCase()}.example/` }));
  const calls = [];
  const result = await reviewOfficialSites(roster, async url => { calls.push(url); throw Error('unavailable'); }, { limit: 1 });
  assert.deepEqual(calls, ['https://gamma.example']);
  assert.deepEqual(result.summary, { eligible: 2, checked: 1, failed: 1, found: 0, deferred: 1 });
});

test('website Spotify confirmation reconciles a matching stored legacy ID, never a nominal match', async () => {
  const { reviewIntakeIdentities } = require('../artist-directory');
  const record = { ...artist('Alpha', undefined, { spotifyUrl: spotify(a) }), id: 'legacy', sources: [] };
  const input = { ...appearance('Alpha', a), verifiedWebsiteAccount: 'https://alpha.example' };
  assert.equal((await reviewIntakeIdentities(edition([appearance('Alpha', a)]), [record])).results[0].status, 'review');
  const report = await reviewIntakeIdentities(edition([input]), [record]);
  assert.equal(report.results[0].status, 'verified-spotify');
  assert.equal(report.results[0].artistId, 'legacy');
  assert.equal(report.websiteAccredited, 1);
  const newArtist = await reviewIntakeIdentities(edition([input]), []);
  assert.equal(newArtist.results[0].status, 'new');
  assert.equal(newArtist.websiteAccredited, 1);
});

test('one historical official festival source can corroborate an otherwise empty directory identity', async () => {
  const { reviewIntakeIdentities } = require('../artist-directory');
  const { load } = require('../html-reader');
  const priorUrl = 'https://hellfest.fr/artiste/alpha';
  const record = { ...artist('Alpha'), id: 'legacy', sources: [{ name: 'Alpha', url: priorUrl }] };
  const input = { ...appearance('Alpha', a), verifiedWebsiteAccount: 'https://alpha.example' };
  const calls = [];
  const getPage = async url => { calls.push(url); return load(`<div class="artist__head"><h1 class="artist__title">Alpha</h1></div><div class="artist__socials"><a title="Website" href="https://alpha.example/">Website</a></div>`); };
  const report = await reviewIntakeIdentities(edition([input]), [record], { getPage });
  assert.deepEqual(calls, [priorUrl]);
  assert.equal(report.results[0].status, 'verified-spotify');
  assert.equal(report.results[0].evidence.prior, priorUrl);
  const mismatch = await reviewIntakeIdentities(edition([input]), [record], { getPage: async () => load(`<div class="artist__head"><h1 class="artist__title">Alpha</h1></div><div class="artist__socials"><a title="Website" href="https://another.example/">Website</a></div>`) });
  assert.equal(mismatch.results[0].status, 'review');
});

test('nominal search prioritizes gaps and distinguishes ambiguity, absent artwork and pending budget', async () => {
  const lineup = edition([appearance('Existing', undefined, { thumbnailUrl: 'https://festival.example/existing.jpg' }),
    appearance('Multiple'), appearance('Without'), appearance('Not found')]);
  const calls = [];
  const report = await reviewSpotifyPhotos(lineup, [], { limit: 3, search: async name => {
    calls.push(name);
    if (name === 'Multiple') return [{ ...response(a), name }, { id: b, name, images: [] }];
    if (name === 'Without') return [{ id: c, name, images: [] }];
    return [];
  } });
  assert.deepEqual(calls, ['Multiple', 'Without', 'Not found']);
  assert.deepEqual(report.searchCounts, { deferred: 1, ambiguous: 1, 'no-photo': 1, 'no-match': 1 });
  assert.ok(report.results.every(result => !result.preferredPhoto));
  assert.equal(report.results[0].fallbackPhoto, lineup.lineupWatch.artists[0].profile.thumbnailUrl);
});

test('search failure stops remaining calls and marks unsearched names as deferred', async () => {
  const report = await reviewSpotifyPhotos(edition([appearance('Alpha'), appearance('Beta')]), [], {
    search: async () => { throw Object.assign(new Error('rate limit'), { status: 429 }); },
  });
  assert.deepEqual(report.searchCounts, { unavailable: 1, deferred: 1 });
  assert.equal(report.requests, 1);
});

test('Studio reviews more than 25 names, reuses the temporary cache and expires it without persisting', async () => {
  let time = 0, calls = 0;
  const reviewer = createSpotifyIntakeReviewer({ now: () => time, ttlMs: 100 });
  const lineup = { id: 'large-2027', ...edition(Array.from({ length: 60 }, (_, i) => appearance('Band' + i))) };
  const search = async name => { calls++; return [{ ...response(a), name }]; };
  const first = await reviewer(lineup, [], { search });
  assert.equal(first.requests, 60); assert.equal(first.searchCounts['candidate-photo'], 60);
  const repeat = await reviewer(lineup, [], { search });
  assert.equal(repeat.requests, 0); assert.equal(repeat.reused, 60); assert.equal(calls, 60);
  assert.ok(repeat.results.every(row => !row.preferredPhoto));
  time = 101;
  assert.equal((await reviewer(lineup, [], { search })).requests, 60);
});

test('Studio retry after a transient failure continues from cached successes', async () => {
  const reviewer = createSpotifyIntakeReviewer();
  const lineup = { id: 'retry-2027', ...edition([appearance('Alpha'), appearance('Beta'), appearance('Gamma')]) };
  const calls = [];
  let fail = true;
  const search = async name => { calls.push(name); if (fail && name === 'Beta') throw Error('temporary'); return []; };
  assert.equal((await reviewer(lineup, [], { search })).stopped, true);
  fail = false;
  const result = await reviewer(lineup, [], { search });
  assert.equal(result.stopped, false); assert.equal(result.requests, 2); assert.equal(result.reused, 1);
  assert.deepEqual(calls, ['Alpha', 'Beta', 'Beta', 'Gamma']);
});

test('real API functions use fixed HTTPS endpoints, independently of mock AI mode', async () => {
  const urls = [];
  const deps = { token: async () => 'test-only', request: async (url, options) => {
    urls.push(url); assert.equal(options.headers.Authorization, 'Bearer test-only'); assert.equal(options.redirect, 'error');
    return { ok: true, json: async () => url.includes('/search?') ? { artists: { items: [] } } : response(a) };
  } };
  assert.equal((await getSpotifyArtistById(a, deps)).id, a);
  assert.deepEqual(await findSpotifyArtistCandidates('Alpha & Beta', deps), []);
  assert.equal(urls[0], `https://api.spotify.com/v1/artists/${a}`);
  assert.equal(new URL(urls[1]).searchParams.get('q'), 'Alpha & Beta');
  await assert.rejects(getSpotifyArtistById('../other', deps), /ID de Spotify/);
});

test('photo coverage distinguishes existing, accredited gaps, name candidates, protected and conflicts without double-counting', async () => {
  const lineup = edition([appearance('Existing', a, { imageUrl: 'https://festival.example/a.jpg' }), appearance('Accredited', b),
    appearance('Nominal'), appearance('Protected'), appearance('Unknown')]);
  const protectedRecord = artist('Protected', undefined, { imageUrl: null });
  const report = await reviewSpotifyPhotos(lineup, [protectedRecord], { lookup: async id => response(id),
    search: async name => name === 'Nominal' ? [{ ...response(c), name }] : [] });
  assert.equal(report.coverage.current, 1);
  assert.equal(report.coverage.accreditedNew, 1);
  assert.equal(report.coverage.candidateNew, 1);
  assert.equal(report.coverage.protectedMissing, 1);
  assert.equal(report.coverage.counts.missing, 1);
  assert.equal(Object.values(report.coverage.counts).reduce((total, n) => total + n, 0), 5);
  assert.equal(report.results[2].preferredPhoto, undefined);
});

test('Studio still reports existing photos and pending gaps with no Spotify credentials', async () => {
  const lineup = edition([appearance('Existing', a, { imageUrl: 'https://festival.example/a.jpg' }), appearance('Pending', b), appearance('NoId')]);
  const report = await reviewSpotifyPhotos(lineup, [], { enabled: false, lookup: async () => assert.fail('Unexpected lookup'), search: async () => assert.fail('Unexpected search') });
  assert.equal(report.notConfigured, true);
  assert.equal(report.requests, 0);
  assert.equal(report.coverage.current, 1);
  assert.equal(report.coverage.counts.pending, 2);
});

test('sin API se conserva un vínculo acreditado y se descartan propuestas sin evidencia', async () => {
  const { enrich } = require('../spotify-identity');
  const { enrichArtistsWithOpenMetadata } = require('../open-metadata');
  const rows = [{artistName:'Alpha',spotifyId:a}, {artistName:'Beta',spotifyId:a,imageUrl:'https://festival.example/b.jpg'}];
  const directory = [{id:'known',name:'Alpha',verifiedSpotify:a,fields:{spotifyUrl:spotify(a)}}];
  let calls = 0;
  const unexpected = async () => { calls++; };
  await enrich(rows,{enabled:false,search:unexpected,directory});
  assert.equal(rows[0].spotifyUrl,spotify(a));
  assert.equal(rows[0].spotifyStatus,'verified');
  assert.equal(rows[1].spotifyId,'');
  const cache = {'name:beta':{updatedAt:Date.now(),instagramUrl:'https://instagram.com/other'}};
  await enrichArtistsWithOpenMetadata([rows[1]], {cache,requireIdentity:true,youtubeApiKey:'test',
    fetchYoutube:unexpected,fetchMusicBrainz:unexpected,fetchWikidata:unexpected});
  assert.equal(calls,0);
  assert.equal(rows[1].instagramUrl,undefined);
  assert.equal(rows[1].imageUrl,'https://festival.example/b.jpg');
  assert.equal(rows[1].youtubeStatus,'pending');
});

test('sin identidad no se reutilizan fotos de Spotify ni canales sugeridos por nombre', async () => {
  const rows=[{artistName:'Alpha',imageUrl:photo(640),youtubeChannelId:'UC'+'a'.repeat(22)},
    {artistName:'Alpha',imageUrl:'https://festival.example/alpha.jpg'}];
  await require('../spotify-identity').enrich(rows,{enabled:false});
  let calls=0;
  const cache={};
  await require('../open-metadata').enrichArtistsWithOpenMetadata(rows,{
    cache,requireIdentity:true,fetchYoutube:async()=>{calls++;},fetchWikidata:async()=>{calls++;}
  });
  assert.equal(calls,0);
  assert.deepEqual(cache,{});
  assert.equal(rows[0].imageUrl,undefined);
  assert.equal(rows[1].imageUrl,'https://festival.example/alpha.jpg');
});

test('un fallo del proveedor detiene solo las consultas de Spotify del lote', async () => {
  const { enrich } = require('../spotify-identity');
  for (const [error, reason] of [[{status:401},'auth_error'],[{status:403},'forbidden'],[{status:429},'rate_limited'],
    [{cause:{code:'ENOTFOUND'}},'dns_error'],[new Error('timeout'),'api_error']]) {
    let calls=0;
    const fail=async()=>{calls++; throw error;};
    const rows=[{artistName:'Alpha'},{artistName:'Beta'}];
    await enrich(rows,{enabled:true,search:fail});
    assert.deepEqual(rows.map(r=>r.spotifyStatus),[reason,'deferred']);
    assert.equal(calls,1);
    const report=await reviewSpotifyPhotos(edition([appearance('Alpha',a,{imageUrl:'https://festival.example/a.jpg'}),
      appearance('Beta',b),appearance('Gamma')]),[],{lookup:fail,search:fail});
    assert.equal(calls,2);
    assert.equal(report.failure,reason);
    assert.equal(report.coverage.current,1);
    assert.equal(report.results[0].fallbackPhoto,'https://festival.example/a.jpg');
    assert.equal(report.results[1].status,'deferred');
  }
});

test('invalid placeholders and non-accredited Spotify artwork do not count as available photos', async () => {
  const report = await reviewSpotifyPhotos(edition([appearance('Placeholder'), appearance('Unverified', undefined, { imageUrl: photo(300) }), appearance('Protected')]),
    [artist('Placeholder', undefined, { imageUrl: '124' }), artist('Protected', undefined, { imageUrl: '124' }, ['imageUrl'])], { enabled: false });
  assert.equal(report.coverage.current, 0);
  assert.equal(report.coverage.counts.pending, 2);
  assert.equal(report.coverage.protectedMissing, 1);
});

test('repeat intake retains an explicitly linked saved photo without accrediting the Spotify identity', async () => {
  const saved = artist('Saved', undefined, { spotifyUrl: spotify(a), imageUrl: photo(640) });
  const before = JSON.stringify(saved);
  const report = await reviewSpotifyPhotos(edition([appearance('Saved')]), [saved], {
    lookup: async () => assert.fail('No lookup of unaccredited ID'), search: async () => assert.fail('No repeat nominal review') });
  assert.equal(report.results[0].status, 'saved');
  assert.equal(report.results[0].savedSpotifyUrl, spotify(a));
  assert.equal(report.results[0].fallbackPhoto, photo(640));
  assert.equal(report.coverage.current, 1);
  assert.equal(report.coverage.accreditedNew, 0);
  assert.equal(JSON.stringify(saved), before);
  const offline = await reviewSpotifyPhotos(edition([appearance('Saved', a)]), [saved], {enabled:false});
  assert.equal(offline.coverage.current, 1);
  const nominal = await reviewSpotifyPhotos(edition([{...appearance('Saved'),url:source('different')}]), [saved], {enabled:false});
  assert.equal(nominal.coverage.current, 0);
  const collision = await reviewSpotifyPhotos(edition([appearance('Saved')]), [saved, artist('Other', undefined, {spotifyUrl:spotify(a)})], {enabled:false});
  assert.equal(collision.results[0].status, 'identity-conflict');
  assert.equal(collision.coverage.current, 0);
});

test('Studio starts with only URL and keeps manual resources optional and visible in the collapsed summary', async () => {
  const { JSDOM } = require('jsdom');
  const fs = require('node:fs');
  const path = require('node:path');
  const dom = new JSDOM(fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8'), { runScripts: 'outside-only', url: 'http://127.0.0.1:3030/' });
  try {
    dom.window.fetch = async () => ({ ok: false, status: 503 });
    dom.window.eval(fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8'));
    const doc = dom.window.document, details = doc.getElementById('importManualResources');
    assert.equal(details.open, false);
    assert.equal(doc.getElementById('importUrl').value, '');
    const mode = id => doc.getElementById(id);
    assert.equal(mode('urlPanel').hidden,false);
    assert.equal(mode('assistedPanel').hidden,true);
    assert.equal(mode('urlMode').getAttribute('aria-pressed'),'true');
    mode('catalogUrl').value = 'https://example.org/';
    mode('assistedMode').click();
    assert.equal(mode('urlPanel').hidden,true);
    assert.equal(mode('assistedPanel').hidden,false);
    assert.equal(mode('assistedMode').getAttribute('aria-pressed'),'true');
    mode('urlMode').click();
    assert.equal(mode('catalogUrl').value,'https://example.org/');
    assert.equal(mode('assistedPanel').hidden,true);
    const social = 'https://instagram.com/p/ABC/';
    dom.window.fetch = async () => ({ ok: true, json: async () => ({ assistedSource: social, publishEnabled: false }) });
    doc.getElementById('catalogUrl').value = social;
    doc.getElementById('catalogForm').dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
    await new Promise(resolve => setImmediate(resolve));
    doc.querySelector('#catalogStatus button').click();
    assert.equal(doc.getElementById('importUrl').value, social);
    assert.equal(mode('assistedPanel').hidden,false);
    assert.equal(mode('urlPanel').hidden,true);
    assert.equal(doc.activeElement,mode('importUrl'));
    assert.equal(doc.getElementById('catalogFollow').hidden, true);
    const announcement = doc.getElementById('importAnnouncement');
    announcement.value = 'Anuncio';
    announcement.dispatchEvent(new dom.window.Event('input'));
    assert.match(doc.getElementById('importManualResourceCount').textContent, /1 seleccionado/);
    announcement.value = '';
    assert.equal(dom.window.selectedResourceFiles().length, 0);
    for (const id of ['importAftermovieUrl','resourceCartel','resourceLogo','resourceMapa','resourceHorarios']) assert.ok(details.contains(doc.getElementById(id)));
    details.open = true;
    const poster = doc.getElementById('resourceCartel');
    const file = new dom.window.File(['test'], 'cartel.png', {type:'image/png'});
    Object.defineProperty(poster, 'files', { configurable:true, value:[file] });
    poster.dispatchEvent(new dom.window.Event('change', {bubbles:true}));
    assert.deepEqual(dom.window.selectedResourceFiles()[0].file, file);
    const video = doc.getElementById('importAftermovieUrl');
    video.value = 'https://www.youtube.com/watch?v=abcdefghijk';
    video.dispatchEvent(new dom.window.Event('input', {bubbles:true}));
    details.open = false;
    assert.match(doc.getElementById('importManualResourceCount').textContent, /2 seleccionados/);
    assert.equal(dom.window.selectedResourceFiles().length, 1);
    Object.defineProperty(poster, 'files', {configurable:true, value:[]});
    poster.dispatchEvent(new dom.window.Event('change', {bubbles:true}));
    video.value = ''; video.dispatchEvent(new dom.window.Event('input', {bubbles:true}));
    assert.equal(doc.getElementById('importManualResourceCount').textContent, '');
  } finally { dom.window.close(); }
});

test('Studio keeps a unique name-only Spotify photo pending for explicit review', async () => {
  const { JSDOM } = require('jsdom');
  const fs = require('node:fs');
  const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
  const script = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://127.0.0.1:3030/' });
  try {
    const report = await reviewSpotifyPhotos(edition([appearance('Existing', a, { imageUrl: 'https://festival.example/a.jpg' }), appearance('Candidate')]), [],
      { lookup: async id => response(id), search: async name => [{ ...response(b), name }] });
    dom.window.fetch = async endpoint => endpoint === '/api/catalog/preview' ? { ok: true, json: async () => ({
      edition: { name: 'Festival', source: 'https://festival.example/', startDate: '2027-07-01', endDate: '2027-07-04', country: 'ES', genres: ['metal'], reviewOnly: true },
      publishEnabled: false, spotifyPhotoReview: report }) } : { ok: false, status: 503 };
    dom.window.eval(script);
    const doc = dom.window.document;
    doc.getElementById('catalogUrl').value = 'https://festival.example/';
    doc.getElementById('catalogForm').dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
    await new Promise(resolve => setImmediate(resolve));
    const rows = [...doc.querySelectorAll('#catalogSpotifyResults > li')];
    assert.equal(rows.length, 2);
    assert.equal(rows[0].hidden, true);
    assert.equal(rows[1].hidden, false);
    assert.equal(rows[1].dataset.photoDecision, 'none');
    assert.equal(rows[1].querySelector('a').href, spotify(b));
    assert.equal(rows[1].querySelector('img').src, photo(300));
    assert.match(doc.getElementById('catalogPhotoCoverage').textContent, /1\/2/);
    assert.equal(doc.getElementById('catalogFollow').hidden, true);
    const filter = doc.getElementById('catalogPhotoFilter');
    filter.value = 'all'; filter.dispatchEvent(new dom.window.Event('change'));
    assert.ok(rows.every(row => !row.hidden));
  } finally { dom.window.close(); }
});

test('Studio accepts corroborated Spotify photos, resolves ambiguity and compares an actual directory record without automatic writes', async () => {
  const { JSDOM } = require('jsdom');
  const fs = require('node:fs');
  const path = require('node:path');
  const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
  const script = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://127.0.0.1:3030/' });
  try {
    const names = ['First', 'Second', 'Unloaded', 'Ambiguous', 'Protected', 'Conflict', 'Shared one', 'Shared two', 'Missing'];
    const ids = Array.from({ length: 10 }, (_, i) => String(i).repeat(22));
    const nominal = (name, id) => ({ name, url: source(name), category: 'candidate', status: 'needs-identity', searchState: 'candidate-photo', candidates: [{ name, spotifyUrl: spotify(id), check:{accepted:true,name:"coincide",country:"coincide",genre:"coincide",discography:"coincide"}, hasPhoto: true, thumbnailUrl: photo(300) }] });
    const rows = [nominal(names[0], ids[0]), nominal(names[1], ids[1]), nominal(names[2], ids[2]),
      { ...nominal(names[3], ids[3]), category: 'ambiguous', searchState: 'ambiguous', candidates: [nominal(names[3], ids[3]).candidates[0], nominal(names[3], ids[4]).candidates[0]] },
      { ...nominal(names[4], ids[5]), category: 'protected', status: 'protected' },
      nominal(names[5], ids[6]), nominal(names[6], ids[7]), nominal(names[7], ids[7]),
      { name: names[8], url: source(names[8]), category: 'missing', status: 'needs-identity', searchState: 'no-match' }];
    const now = { name: 'Festival', source: 'https://festival.example/', startDate: '2027-07-01', endDate: '2027-07-04', country: 'ES', locality: 'Cartagena', genres: ['metal'], reviewOnly: true,
      posterLineup: { source: 'https://festival.example/poster.jpg', artists: rows.map(row => ({ name: row.name, url: row.url, programme: { date: '2027-07-01' } })) } };
    const payload = { edition: now, publishEnabled: false, spotifyPhotoReview: { total: names.length, requests: 9, counts: {}, coverage: { current: 0, total: names.length, accreditedNew: 0, candidateNew: 6, counts: { ambiguous: 1, missing: 1 } }, results: rows },
      intakeReview: { roster: names.length, festival: { dates: true, poster: 'verified' }, coverage: Object.fromEntries(['country','genre','biography','music','website','video','day','stage'].map(k => [k, { count: 0, missing: [] }])), news: { status: 'complete', archive: 'https://festival.example/news', items: [{ title: 'News', url: 'https://festival.example/story', image: 'https://festival.example/news.jpg', date: '2026-12-22' }] } },
      identities: { counts: { linked: 0, 'verified-spotify': 1, review: 1, conflict: 1, new: 6 }, results: rows.map(row => ({ name: row.name, url: row.url, status: row.name === 'Conflict' ? 'conflict' : row.name === 'First' ? 'review' : row.name===names[4]?'verified-spotify':'new', ...(row.name===names[4]&&{artistId:'protected-id'}), ...(row.name==='First' && {incomingProfile:{country:'Spain',genre:'Progressive Metal',description:'Source biography',officialWebsite:'https://new.example/'}}), candidates: row.name === 'First' ? [{ id:'prior-first', name:'First', sources:[{name:'First',url:'https://previous.example/first'}] }, { id:'prior-second', name:'First (homonym)', sources:[{name:'First',url:'https://previous.example/second'}] }] : [] })) },
      quality: { counts: {error: 1, review: 0, pending: 8, clear: 0}, results: [{name: 'Conflict', url: source('Conflict'), issues: [{field:'spotifyUrl',severity:'error',message:'ID compartido',origin:'directorio'}]}, {name:'Missing',url:source('Missing'),issues:[{field:'imageUrl',severity:'error',code:'placeholder',message:'Valor 124',origin:'directorio'}]}] } };
    const calls = [];
    const { artistFields } = await import('../../src/data/artistIdentity.mjs');
    const prior = { id: 'prior-first', name: 'First', fields: { displayName:'First', country: 'ES', genre: 'Metal progresivo', imageUrl:'https://first.example/old.jpg', officialWebsite: 'https://first.example/' }, sources: [{name:'First',url:'https://previous.example/first'}], locked: ['country'] };
    const record = { artist: prior, revision: 'test-revision', fields: artistFields, quality: [] };
    dom.window.fetch = async (endpoint, options) => {
      calls.push([endpoint, options?.method]);
      if (endpoint === '/api/catalog/preview') return { ok: true, json: async () => payload };
      if (endpoint === '/api/catalog/spotify-artist') return {ok:true,json:async()=>({name:'Missing',spotifyUrl:spotify(ids[9]),imageUrl:photo(640),thumbnailUrl:photo(300)})};
      if (endpoint === '/api/artists/protected-id') {
        const artist={id:'protected-id',name:names[4],fields:{displayName:names[4],imageUrl:'https://old.example/photo.jpg',spotifyUrl:spotify(ids[5])},verifiedSpotify:ids[5],locked:['imageUrl','spotifyUrl'],sources:[]};
        if(options?.method==='PUT'){const body=JSON.parse(options.body);assert.deepEqual(body.patch,{imageUrl:'https://new.example/photo.jpg'});assert.deepEqual(body.locked,['imageUrl','spotifyUrl']);artist.fields.imageUrl=body.patch.imageUrl;artist.sources.push(body.source);}
        return {ok:true,json:async()=>({artist,revision:'test-revision',fields:artistFields,quality:[]})};
      }
      if (endpoint === '/api/artists/prior-second') return { ok: true, json: async () => ({ ...record, artist: { ...prior, id:'prior-second', name:'First (homonym)', fields:{...prior.fields,displayName:'First (homonym)'} } }) };
      if (endpoint === '/api/artists/prior-first') {
        if (options?.method === 'PUT') { const body = JSON.parse(options.body); assert.deepEqual(body.source, {name:'First',url:source('First')}); assert.equal(body.revision,'test-revision'); assert.deepEqual(body.locked,['country']); assert.deepEqual(body.patch, { spotifyUrl:spotify(ids[0]),genre:'doom',description:'Corrected biography' }); return { ok: true, json: async () => ({ ...record, artist: { ...prior, fields: { ...prior.fields, ...body.patch }, sources: [...prior.sources, body.source] } }) }; }
        return { ok: true, json: async () => record };
      }
      return { ok: false, status: 503 };
    };
    dom.window.eval(script);
    dom.window.eval(fs.readFileSync(path.join(__dirname, '../public/artist-studio.js'), 'utf8'));
    const doc = dom.window.document, byId = id => doc.getElementById(id);
    byId('catalogUrl').value = now.source;
    byId('catalogForm').dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(byId('catalogDashboard').hidden, false);
    assert.equal(byId('catalogIntakeReview').open, false);
    assert.equal(byId('catalogPosterImage').src, now.posterLineup.source);
    assert.equal(byId('catalogNewsItems').querySelector('img').src, payload.intakeReview.news.items[0].image);
    assert.equal(byId('catalogFollow').hidden, true);
    const cards = [...doc.querySelectorAll('#catalogSpotifyResults > li')];
    assert.equal(cards.length, names.length);
    assert.equal(cards[0].querySelector('h4').textContent, 'FIRST');
    assert.equal(cards[0].dataset.photoDecision, 'auto');
    assert.equal(cards[0].hidden, false, 'prior identity requires checking');
    assert.equal(cards[0].querySelector('.studio-photo-save').hidden,true,'no duplicate preparation action for prior identity');
    assert.equal(cards[0].querySelector('.studio-identity-control button').textContent,'Comprobar y completar ficha');
    assert.equal(cards[1].dataset.photoDecision, 'auto');
    assert.equal(cards[1].hidden, true, 'new artist with accepted photo requires no review');
    assert.equal(cards[2].dataset.photoDecision, 'auto');
    assert.ok(!cards[0].textContent.includes('2027-07-01'));
    assert.ok(!byId('catalogExceptions').textContent.includes('Sin ficha en el directorio'));
    assert.equal(doc.querySelector('[data-metric="new"] strong').textContent, '6');
    const choose = [...cards[3].querySelectorAll('button')].filter(button => button.textContent === 'Elegir esta foto');
    assert.equal(choose.length, 2);
    assert.ok(cards.slice(4, 8).every(card => ![...card.querySelectorAll('button')].some(button => button.textContent === 'Elegir esta foto' || button.textContent === 'Aceptar foto Spotify')));
    const filter = byId('catalogPhotoFilter');
    assert.equal(filter.value, 'exceptions');
    filter.value = 'ambiguous'; filter.dispatchEvent(new dom.window.Event('change'));
    assert.equal(cards[3].hidden, false);
    const before = calls.length;
    choose[1].click();
    assert.equal(calls.length, before, 'local review cannot issue a write request');
    assert.equal(cards[3].dataset.photoDecision, 'chosen');
    assert.equal(filter.value, 'ambiguous');
    assert.equal(cards[3].hidden, true, 'resolved ambiguity leaves the current queue');
    filter.value = 'to-save'; filter.dispatchEvent(new dom.window.Event('change'));
    assert.equal(cards[3].hidden, false);
    assert.equal(cards[3].querySelector('.studio-photo-save').hidden, false);
    assert.equal(cards[3].querySelector('.studio-photo-save').textContent,'Preparar alta de banda');
    filter.value = 'accepted'; filter.dispatchEvent(new dom.window.Event('change'));
    assert.equal(cards.filter(card => !card.hidden).length, 4);
    assert.equal(cards[3].querySelector('.studio-photo-option:not([hidden]) a').href, spotify(ids[4]));
    [...cards[3].querySelectorAll('button')].find(button => button.textContent === 'Cambiar elección').click();
    assert.equal(cards[3].dataset.photoPending, 'yes');
    assert.equal(cards[3].hidden, true);
    filter.value = 'all'; filter.dispatchEvent(new dom.window.Event('change'));
    cards[2].querySelector('img').dispatchEvent(new dom.window.Event('error'));
    assert.equal(cards[2].dataset.photoAccepted, 'no');
    assert.equal(cards[2].querySelector('.studio-photo-option button').disabled, true);
    cards[0].querySelector('.studio-identity-control button').click();
    await new Promise(resolve => setImmediate(resolve));
    const compare = byId('catalogIdentityCompare');
    assert.match(compare.textContent,/Consulta actual/); assert.match(compare.textContent,/Ficha del directorio/); assert.equal(byId('compare-field-country').value,'Spain'); assert.equal(compare.querySelectorAll('.studio-compare-status[data-state=checked]').length,3); assert.equal(byId('compare-field-country').disabled,true); assert.match(compare.textContent,/ES/); assert.match(compare.textContent,/Metal progresivo/);
    assert.ok([...compare.querySelectorAll('a')].some(a => a.href === 'https://previous.example/first'));
    const buttonByText = label => [...compare.querySelectorAll('button')].find(button => button.textContent === label);
    assert.ok(!compare.textContent.includes('¿Qué confirma')); assert.ok(compare.querySelector('input[type=radio]')); 
    assert.equal(buttonByText('CONFIRMAR').disabled, false);
    buttonByText('NO CONFIRMAR').click();
    await new Promise(resolve => setImmediate(resolve));
    assert.match(compare.textContent, /FIRST \(HOMONYM\)/);
    assert.equal(cards[0].dataset.identityPending, 'yes');
    buttonByText('NO CONFIRMAR').click();
    assert.equal(cards[0].dataset.identityPending, 'no');
    assert.equal(cards[0].dataset.identityRejected, 'yes');
    assert.ok(!calls.some(([,method]) => method === 'PUT'));
    filter.value = 'rejected'; filter.dispatchEvent(new dom.window.Event('change'));
    assert.equal(cards[0].hidden, false);
    [...cards[0].querySelectorAll('button')].find(button => button.textContent === 'Revisar de nuevo').click();
    await new Promise(resolve => setImmediate(resolve));
    filter.value = 'identity'; filter.dispatchEvent(new dom.window.Event('change'));
    const genre=compare.querySelector('input[name="compare-choice-genre"][value="incoming"]');
    assert.equal(genre.checked,false); genre.click(); const editGenre=byId('compare-field-genre'); editGenre.value='doom'; editGenre.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
    const bio=byId('compare-field-description'); bio.value='Corrected biography'; bio.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
    assert.equal(compare.querySelector('input[name="compare-choice-officialWebsite"][value="stored"]').checked,true);
    assert.equal(compare.querySelector('input[name="compare-choice-imageUrl"][value="stored"]').checked,true);
    buttonByText('CONFIRMAR').click();
    assert.equal(filter.value, 'identity');
    assert.equal(cards[0].dataset.identityPending, 'no');
    assert.equal(cards[0].dataset.savePending, 'yes');
    assert.equal(cards[0].querySelector('.studio-photo-save').hidden,true,'confirmed draft uses only review and save');
    assert.equal(cards[0].hidden, true);
    assert.ok(!calls.some(([,method]) => method === 'PUT'));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(compare.hidden,false);
    assert.ok(!calls.some(([,method]) => method === 'PUT'));
    buttonByText('Cerrar').click();
    filter.value='to-save'; filter.dispatchEvent(new dom.window.Event('change'));
    assert.equal(cards[0].hidden,false);
    [...cards[0].querySelectorAll('button')].find(button=>button.textContent==='Revisar y guardar ficha').click();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(byId('compare-field-description').value,'Corrected biography');
    assert.equal(compare.querySelector('input[name="compare-choice-genre"][value="incoming"]').checked,true);
    buttonByText('Guardar ficha').click();
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(calls.some(([,method]) => method === 'PUT'));
    assert.match(cards[0].textContent, /Vinculada en el directorio local/);
    assert.equal(cards[0].dataset.savePending, 'no');
    assert.equal(filter.value,'to-save'); assert.equal(cards[0].hidden,true);
    assert.equal(cards[0].querySelector('.studio-band-photos img').src,'https://first.example/old.jpg');
    filter.value='exceptions'; filter.dispatchEvent(new dom.window.Event('change'));
    const protectedCard=cards[4];const protectedButton=[...protectedCard.querySelectorAll('button')].find(b=>b.textContent==='Sustituir foto protegida');assert.equal(protectedButton.hidden,false);protectedButton.click();
    const protectedResolver=protectedCard.querySelector('.studio-photo-resolver');assert.equal(protectedResolver.hidden,false);
    protectedResolver.querySelector('[aria-label="URL de artista Spotify"]').value=spotify(ids[9]);[...protectedResolver.querySelectorAll('button')].find(b=>b.textContent==='Consultar perfil Spotify').click();await new Promise(resolve=>setImmediate(resolve));
    assert.match(protectedResolver.textContent,/no coincide con el Spotify acreditado/);assert.ok(![...protectedResolver.querySelectorAll('button')].some(b=>b.textContent==='Usar esta foto'));
    protectedResolver.querySelector('[aria-label="URL directa de la foto"]').value='https://new.example/photo.jpg';[...protectedResolver.querySelectorAll('button')].find(b=>b.textContent==='Previsualizar foto directa').click();
    protectedResolver.querySelector('img').dispatchEvent(new dom.window.Event('load'));[...protectedResolver.querySelectorAll('button')].find(b=>b.textContent==='Usar esta foto').click();
    assert.equal(protectedCard.querySelector('.studio-photo-save').textContent,'Revisar cambio de foto');
    protectedCard.querySelector('.studio-photo-save').click();await new Promise(resolve=>setImmediate(resolve));
    assert.equal(byId('artist-field-imageUrl').value,'https://new.example/photo.jpg');assert.equal(doc.querySelector('[aria-label="'+artistFields.imageUrl[0]+': verificado y bloqueado"]').checked,true);
    byId('artistEditor').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));await new Promise(resolve=>setImmediate(resolve));
    assert.equal(protectedCard.dataset.photoDecision,'saved');assert.equal(protectedCard.querySelector('.studio-band-photos img').src,'https://new.example/photo.jpg');
    const missing=cards[8];assert.equal(missing.hidden,false);
    const summaryButton=[...byId('catalogExceptions').querySelectorAll('li')].find(li=>li.textContent.includes('MISSING')&&li.querySelector('button')?.textContent==='Resolver foto').querySelector('button');summaryButton.click();
    const resolver=missing.querySelector('.studio-photo-resolver');assert.equal(resolver.hidden,false);
    resolver.querySelector('input').value=spotify(ids[9]);[...resolver.querySelectorAll('button')].find(b=>b.textContent==='Consultar perfil Spotify').click();
    await new Promise(resolve=>setImmediate(resolve));
    [...resolver.querySelectorAll('button')].find(b=>b.textContent==='Usar esta foto').click();
    assert.equal(filter.value,'exceptions');assert.equal(missing.hidden,true);assert.equal(missing.dataset.photoDecision,'chosen');
    filter.value='to-save';filter.dispatchEvent(new dom.window.Event('change'));assert.equal(missing.hidden,false);
    byId('catalogUrl').dispatchEvent(new dom.window.Event('input'));
    assert.equal(byId('catalogDashboard').hidden, true);
    assert.equal(byId('catalogSpotifyResults').children.length, 0);
    assert.equal(payload.spotifyPhotoReview.results[0].status, 'needs-identity');
  } finally { dom.window.close(); }
});

test('alias and one exact Facebook profile distinguish Spotify accounts, excluding personal member links', async () => {
  const { load } = require('../html-reader');
  const { reviewOfficialSites, readSpotifySocials } = require('../intake-official-sites');
  const entry = {...appearance('Erik Example', undefined, {officialWebsite:'https://artist.example/'}), spotifyAliases:['EXAMPLE']};
  const sites = await reviewOfficialSites([entry], async () => load('<title>EXAMPLE | Official Website</title><a href="https://www.facebook.com/band">Band</a><h2>SOCIAL MEDIA OF THE BAND MEMBERS</h2><a href="https://www.facebook.com/member">Member</a>'));
  assert.ok(sites.artists[0].officialSiteAccounts.social.facebookUrl.endsWith('/band'));
  const calls=[];
  const report=await reviewSpotifyPhotos(edition(sites.artists),[],{search:async name=>{calls.push(name);return name==='EXAMPLE'?[{...response(a),name:'EXAMPLE'},{...response(b),name:'EXAMPLE'}]:[];},getPage:async url=>load('<link rel="canonical" href="'+url+'"><a href="https://facebook.com/'+(url===spotify(a)?'band':'other')+'/?ref=test">Facebook</a>')});
  assert.ok(calls.includes('EXAMPLE'));
  assert.equal(report.results[0].spotifyUrl,spotify(a));
  assert.ok(report.results[0].socialEvidence.endsWith('/band'));
  assert.deepEqual(readSpotifySocials(load('<link rel="canonical" href="'+spotify(b)+'"><a href="https://facebook.com/band">Facebook</a>'),spotify(a)),{});
});

test('manual Spotify profile lookup accepts localized artist URLs only and checks the returned ID',async()=>{
 const {resolveSpotifyPhoto}=require('../catalog-spotify-photos');let calls=0;const lookup=async id=>{calls++;return {...response(id),name:'Example'};};
 const result=await resolveSpotifyPhoto('https://open.spotify.com/intl-es/artist/'+a+'?si=test',{lookup});assert.equal(result.spotifyUrl,spotify(a));assert.equal(result.imageUrl,photo(640));assert.equal(calls,1);
 await assert.rejects(resolveSpotifyPhoto('https://open.spotify.com/album/'+a,{lookup}),/artista/);await assert.rejects(resolveSpotifyPhoto('https://open.spotify.com.evil.example/artist/'+a,{lookup}),/artista/);assert.equal(calls,1);
 await assert.rejects(resolveSpotifyPhoto(spotify(a),{lookup:async()=>({...response(b),name:'Wrong'})}),/perfil solicitado/);
});

test('Studio permite completar un anuncio y revisar una nueva fuente sin fusionar por nombre', async () => {
  const { JSDOM } = require('jsdom');
  const fs = require('node:fs'), path = require('node:path');
  const dom = new JSDOM(fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8'),{runScripts:'outside-only',url:'http://localhost/'});
  const w = dom.window, d = w.document;
  try {
    w.fetch = async endpoint => ({ ok:endpoint === '/api/import/advances', json:async()=>[] });
    w.eval(fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8'));
    await new Promise(resolve => setImmediate(resolve));
    const edition = {name:'Festival',year:2027};
    w.showAdvance({edition,lineup:[],pending:['bandas']},[]);
    d.getElementById('advanceAdd').click();
    assert.equal(w.collectApprovedLineup().length,1);
    assert.equal(d.getElementById('btnApproveImport').disabled,true);
    const lineup = [{artistName:'Banda',bio:'Texto conservado',day:'2027-07-12'}];
    const proposal = {edition,lineup:[{artistName:'Banda',stage:'Norte',startTime:'23:00',endTime:'01:00'}]};
    w.showAdvance({edition,lineup,proposal},[]);
    assert.equal(w.collectApprovedLineup()[0].stage,'');
    d.querySelector('#advanceProposal select').value = '0';
    d.querySelector('#advanceProposal button').click();
    const [row] = w.collectApprovedLineup();
    assert.equal(row.day,'2027-07-12');
    assert.equal(row.stage,'Norte');
    assert.equal(row.bio,'Texto conservado');
    assert.equal(row.endTime,'01:00');
    assert.equal(d.getElementById('btnApproveImport').disabled,true);
  } finally { w.close(); }
});
