const {artistSearchKey:key} = require('../src/data/artistIdentity.mjs');
const {incomingProfile} = require('./artist-metadata');

const socials = ['youtubeUrl','facebookUrl','instagramUrl','xUrl','tiktokUrl','bandcampUrl'];
function account(field, value) {
  if (!value) return '';
  try {
    const u = new URL(value), path = u.pathname.replace(/\/+$/, '');
    if (field === 'bandcampUrl') return u.hostname;
    if (field === 'youtubeUrl') return u.searchParams.get('v') || path.replace(/^\/(?:embed\/|shorts\/)?/, '');
    if (path === '/profile.php') return u.searchParams.get('id') || '';
    return path.toLowerCase();
  } catch { return ''; }
}

function transformations(before, after) {
  const changes = [];
  before.forEach((source, i) => {
    const result = after[i];
    if (!result) return;
    for (const field of ['artistName','country','genre','spotifyUrl','spotifyId','officialWebsite',...socials,'bio','description']) {
      const original = String(source[field] ?? ''), value = String(result[field] ?? '');
      if (original && original !== value)
        changes.push({name:source.artistName || source.name, row:i+1, field, before:original, after:value});
    }
  });
  return changes;
}

function report(rows, quality = [], changes = [], checks = [], pending = []) {
  const seen = new Map(), duplicates = [], errors = [], exceptions = pending.map(message => ({message}));
  rows.forEach((row,i) => {
    const name = row.artistName || row.name, programme = row.programme || row;
    const register = (field,value) => {
      if (!value) return;
      const id = field + ':' + value, other = seen.get(id);
      if (!other) seen.set(id,{name,row:i+1});
      else if (field === 'actuación' || key(other.name) !== key(name))
        duplicates.push({field,name,row:i+1,other:other.name,first:other.row});
    };
    register('actuación',JSON.stringify([key(name),programme.date || programme.day,programme.stage,programme.startTime,programme.endTime,row.artistId]));
    for (const field of socials) register(field,account(field,row[field]));
    register('spotifyUrl',row.spotifyId || row.spotifyUrl?.split('/artist/')[1]?.split('?')[0]);
    const bio = row.bio || row.description;
    if (bio?.length >= 50) register('biografía',bio.trim().toLowerCase());
  });
  for (const row of quality) for (const issue of row.issues || []) {
    const item = {name:row.name,field:issue.field,message:issue.message,row:row.row};
    (issue.severity === 'error' ? errors : exceptions).push(item);
    if (/shared|duplicate/.test(issue.code)) duplicates.push({...item,other:issue.related?.map(r=>r.name).join(', ')});
  }
  for (const check of checks) if (!check.accepted)
    exceptions.push({name:check.artist,field:'Spotify',message:check.status});
  return {total:rows.length,changes,duplicates,errors,exceptions,checks};
}

function catalogReport(edition, quality, photos, identities) {
  const roster = edition.lineupWatch?.artists ?? edition.posterLineup?.artists ?? [];
  const rows = roster.map(a => ({...a,...a.profile}));
  const checks = (photos?.results || []).flatMap(r => [r.check,...(r.candidates || []).map(c=>c.check)].filter(Boolean));
  const invalid=[];
  const normalized=rows.map(r=>incomingProfile(r,r.name,message=>invalid.push({name:r.name,message})));
  const result = report(rows, quality?.results, transformations(rows,normalized),checks);
  result.errors.push(...invalid);
  for (const r of photos?.results || []) {
    if (r.status==='identity-conflict') result.errors.push({name:r.name,message:'Conflicto de identidad de Spotify'});
    else if (!r.check && !r.candidates?.length && !['protected','saved'].includes(r.status))
      result.exceptions.push({name:r.name,message:'Spotify sin acreditar'});
  }
  for (const r of identities?.results || []) if (['review','conflict'].includes(r.status))
    result.exceptions.push({name:r.name,message:'Identidad pendiente de resolución'});
  if (!quality?.results) result.exceptions.push({message:'Sin evaluación de calidad de las fichas'});
  return result;
}
module.exports = {account,socials,report,transformations,catalogReport};
