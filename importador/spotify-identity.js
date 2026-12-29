const {artistSearchKey:key,spotifyArtistId} = require('../src/data/artistIdentity.mjs');
const {artistCountries,genreLabels} = require('../src/data/artistTaxonomy.mjs');
const {artistAlbums,findSpotifyArtistCandidates} = require('./spotify');
const {fetchMusicBrainzMetadata} = require('./open-metadata');

const codes = value => artistCountries(value || '').map(c=>c.code).filter(Boolean);
const genres = value => genreLabels([value].flat().filter(Boolean).join(', ')).map(key);
const titles = row => [
  ...(Array.isArray(row.albums) ? row.albums : []),
  ...String(row.bio || row.description || '').matchAll(/[«“"]([^»”"\n]{3,100})[»”"]/gu)
].map(t=>typeof t === 'string' ? t : t[1]).filter(Boolean);
function compare(a,b) {
  return !a.length || !b.length ? 'sin datos' : a.some(v=>b.includes(v)) ? 'coincide' : 'difiere';
}
function assess(source, candidate, proof=false) {
  const artist = source.artistName || source.name;
  const name = compare([key(artist)].filter(Boolean),[key(candidate.name)].filter(Boolean));
  const country = compare(codes(source.country),codes(candidate.country));
  const genre = compare(genres(source.genre),genres(candidate.genres));
  const albums = titles(source).map(key).filter(t=>t && t!==key(artist));
  const discography = compare(albums,(candidate.albums || []).map(key));
  const conflict = [name,country].includes('difiere');
  const complete = [name,country,genre,discography].every(s=>s==='coincide');
  const accepted = !conflict && (proof || complete);
  return {artist,profile:candidate.name,spotifyUrl:candidate.spotifyUrl,name,country,genre,discography,
    accepted,conflict,status:conflict?'Conflicto de identidad':proof?'Enlace acreditado':complete?'Cuatro coincidencias':'Revisión necesaria'};
}

// Only use a unique MusicBrainz relation to this exact account. A market is not a country of origin.
function reviewer({limit=12,deadlineMs=20000,lookup=id=>fetchMusicBrainzMetadata(id,undefined,true),albums=artistAlbums}={}) {
  const cache = new Map(), deadline=Date.now()+deadlineMs;
  let stopped=false;
  return async (source,candidate,proof=false) => {
    const id=spotifyArtistId(candidate.spotifyUrl);
    if (!id || key(candidate.name)!==key(source.artistName || source.name)) return assess(source,candidate,proof);
    if (!cache.has(id) && !stopped && cache.size<limit && Date.now()<deadline && (source.country || titles(source).length)) {
      const evidence = {};
      if (source.country) {
        try {
          const info=await lookup(id);
          if (key(info.name)===key(candidate.name)) evidence.country=info.country;
        } catch { /* leave unknown */ }
      }
      if (titles(source).length) {
        try { evidence.albums=await albums(id); } catch (e) { stopped=e.status===429; }
      }
      cache.set(id,evidence);
    }
    return assess(source,{...candidate,...cache.get(id)},proof);
  };
}

async function checkRoster(edition,photos,enabled) {
  const roster=edition.lineupWatch?.artists ?? edition.posterLineup?.artists ?? [];
  const review=reviewer({limit:enabled ? 12 : 0});
  for (const [i,row] of (photos?.results || []).entries()) {
    const source={...roster[i]?.profile,name:row.name};
    if (row.spotifyUrl) row.check=await review(source,{...row,name:row.profileName},true);
    for (const c of row.candidates || []) c.check=await review(source,c);
    if (row.check?.conflict) {
      row.status='identity-conflict';
      delete row.preferredPhoto;
      delete row.imageUrl;
      delete row.thumbnailUrl;
    }
  }
  if (photos?.results) {
    const coverage=require('./catalog-spotify-photos').photoCoverage(photos.results);
    photos.results=coverage.rows;
    photos.coverage=coverage.summary;
    photos.counts={};
    for (const r of photos.results) photos.counts[r.status]=(photos.counts[r.status] || 0)+1;
  }
  return photos;
}

async function enrich(lineup,{enabled,search=findSpotifyArtistCandidates,review=reviewer()}={}) {
  const checks=[];
  let stopped=false;
  for (const row of lineup) {
    delete row.spotifyUrl;
    delete row.spotifyGenres;
    row.spotifyId='';
    row.spotifyStatus=enabled?'pending':'not_configured';
    if (!enabled || stopped) continue;
    try {
      const candidates=(await search(row.artistName)).filter(c=>/^[a-zA-Z0-9]{22}$/.test(c.id) && key(c.name)===key(row.artistName));
      const matches=[];
      for (const c of candidates) {
        const spotifyUrl='https://open.spotify.com/artist/'+c.id;
        const check=await review(row,{name:c.name,genres:c.genres,spotifyUrl});
        checks.push(check);
        if (check.accepted) matches.push({c,check});
      }
      if (matches.length===1 && candidates.length===1) {
        const {c,check}=matches[0];
        Object.assign(row,{spotifyId:c.id,spotifyUrl:check.spotifyUrl,spotifyStatus:'found'});
        const photos = require('./catalog-spotify-photos').selectPhotos(c, c.id);
        if (!row.imageUrl && photos) row.imageUrl = photos.imageUrl;
      } else for (const {check} of matches) Object.assign(check,{accepted:false,status:'Varios perfiles posibles'});
    } catch (e) {
      row.spotifyStatus='api_error';
      stopped=[401,403,429].includes(e.status);
    }
  }
  return checks;
}
// Ignore decisions posted by the client. Excel accepts only an observed match
// or an existing attribution for the same artist, never an edited ID by itself.
function validateAssignments(rows,quality,checks,directory) {
  rows.forEach((row,i)=>{
    const id=row.spotifyId || spotifyArtistId(row.spotifyUrl);
    if (!id) return;
    const match=checks?.some(c=>c.accepted && c.artist===row.artistName && spotifyArtistId(c.spotifyUrl)===id);
    const known=directory.some(a=>(a.verifiedSpotify===id || spotifyArtistId(a.fields?.spotifyUrl)===id) &&
      (a.id===row.artistId || a.name===row.artistName) && [a.name,...(a.sources || []).map(s=>s.name)].includes(row.artistName));
    if (!match && !known) quality[i].issues.push({severity:'error',field:'spotifyId',code:'unverified-profile',
      message:'Perfil sin acreditar. Contrasta el ID en la ficha de la banda o deja Spotify vacío.'});
  });
  return quality;
}
module.exports={assess,reviewer,checkRoster,enrich,validateAssignments};
