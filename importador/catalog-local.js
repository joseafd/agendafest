const fs = require('node:fs');
const {randomUUID} = require('node:crypto');
const {readSnapshot,replaceDirectory} = require('./artist-directory-storage');
const {saveArtist} = require('./artist-directory');
const {createStore} = require('./progressive');

const key = row => JSON.stringify([row.name,row.url]);
const index = rows => new Map((rows || []).map(row=>[key(row),row]));

// Stage every edit through the same checks as the single-artist editor.
// Publish the new draft only after the directory passes its revision check.
async function importLocal(preview, choices, file, root) {
  const {edition:e,identities,quality,spotifyPhotoReview} = preview;
  const roster = e.lineupWatch?.artists ?? e.posterLineup?.artists ?? [];
  if (!roster.length || !Array.isArray(choices) || choices.length !== roster.length)
    throw Error('Revisa el cartel completo antes de confirmar.');
  const matches=index(identities?.results), bios=index(quality?.results), photos=index(spotifyPhotoReview?.results);
  const original=readSnapshot(file);
  const stage=file+'.'+randomUUID()+'.tmp';
  const lineup=[], created=new Set(), linked=new Set(), incomplete=new Set(), missingSpotify=new Set();
  const year=Number(e.startDate.slice(0,4));
  const store=createStore(root);
  if(store.list().some(d=>d.year===year && d.url===e.source))
    throw Error('Ya existe un avance de esta fuente y año. Ábrelo en Alta semiautomática.');
  fs.writeFileSync(stage,original.text,{flag:'wx'});
  try {
    for(const [i,row] of roster.entries()){
      const source={name:row.name,url:row.url || e.posterLineup?.source || e.source};
      const k=key(source), match=matches.get(k), photo=photos.get(k), choice=choices[i];
      if (!match || !choice || key(choice)!==k) throw Error('Revisa la identidad de '+row.name);
      const {data,revision}=readSnapshot(stage);
      const prior=data.artists.find(a=>a.sources.some(s=>s.name===source.name && s.url===source.url));
      const id=prior?.id || match.artistId || choice.artistId || 'new';
      if ((!prior && (match.status==='conflict' || (match.status==='review' && !match.candidates.some(c=>c.id===id)))) ||
          (choice.artistId && choice.artistId!==id) || (!prior && match.status==='new' && id!=='new'))
        throw Error(row.name+' · Confirma la identidad en su ficha.');
      const current=data.artists.find(a=>a.id===id);
      const fields=current?.fields || {}, locked=current?.locked || [];
      const selected=choice.photo;
      const profile={...match.incomingProfile,...row.profile,...photo?.socialProfiles};
      const proposed={...profile,description:profile.description || bios.get(k)?.biography?.text,
        genre:profile.genre || selected?.genres?.slice(0,2).join(', ')};
      if(selected){
        if(fields.spotifyUrl && selected.spotifyUrl && fields.spotifyUrl!==selected.spotifyUrl)
          throw Error(row.name+' · El perfil de Spotify ha cambiado. Revisa la ficha.');
        proposed.spotifyUrl=selected.spotifyUrl || profile.spotifyUrl;
        proposed.imageUrl=selected.imageUrl || selected.thumbnailUrl;
      }
      const patch={};
      if(!proposed.imageUrl && photo?.fallbackPhoto) proposed.imageUrl=photo.fallbackPhoto;
      for(const field of ['country','genre','description','imageUrl','spotifyUrl','officialWebsite','facebookUrl','instagramUrl','youtubeUrl','bandcampUrl','tiktokUrl','xUrl']){
        if(proposed[field] && !locked.includes(field) && !Object.hasOwn(fields,field)) patch[field]=proposed[field];
      }
      if(selected && selected.kind==='chosen' && proposed.imageUrl!==fields.imageUrl){
        if(locked.includes('imageUrl') || fields.imageUrl===null) throw Error(row.name+' · Revisa la foto protegida en su ficha.');
        patch.imageUrl=proposed.imageUrl;
      }
      let artist=current;
      if(!prior || Object.keys(patch).length){
        try { ({artist}=await saveArtist(id,{revision,source,patch,locked},stage)); }
        catch(err){ throw Error(row.name+' · '+err.message); }
      }
      if(id==='new') created.add(artist.id);
      else if(!created.has(id)) linked.add(id);
      const a=artist.fields;
      if(!a.country || !a.genre || !a.description || !a.imageUrl || !(a.spotifyUrl || a.youtubeUrl || a.bandcampUrl)) incomplete.add(row.name);
      if(!a.spotifyUrl) missingSpotify.add(row.name);
      const p=row.programme || {};
      lineup.push({...a,artistName:row.name,artistId:artist.id,day:p.date || row.day,stage:p.stage || row.stage,
        startTime:p.startTime,endTime:p.endTime,sourceUrl:source.url});
    }
    const edition={name:e.name,year,startDate:e.startDate,endDate:e.endDate,location:e.locality,timezone:e.timezone};
    const staged=readSnapshot(stage);
    let saved;
    if(readSnapshot(file).revision!==original.revision) throw Error('El directorio ha cambiado. Repite la consulta.');
    replaceDirectory(file,original.revision,staged.text);
    try { saved=store.save({url:e.source,resourceUploads:[],catalog:true},edition,lineup); }
    catch(error){
      if(staged.revision!==original.revision) replaceDirectory(file,staged.revision,original.text);
      throw error;
    }
    return {id:saved.id,name:e.name,year,count:lineup.length,created:created.size,linked:linked.size,incomplete:[...incomplete],missingSpotify:[...missingSpotify],pending:saved.pending};
  } finally { fs.unlinkSync(stage); }
}
module.exports={importLocal};
