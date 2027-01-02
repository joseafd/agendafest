const { incomingProfile } = require('./artist-metadata');
const fs = require('node:fs');
const {randomUUID} = require('node:crypto');
const {readSnapshot,replaceDirectory} = require('./artist-directory-storage');
const {saveArtist} = require('./artist-directory');
const {createStore,matchesWithdrawal} = require('./progressive');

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
  const matchesDraft=store.list().filter(d=>d.year===year && d.url===e.source);
  const draft=preview.localDraft;
  if(matchesDraft.length!==Number(!!draft) || (draft && matchesDraft[0]?.id!==draft.id))
    throw Error('Ya existe un avance de esta fuente y año. Ábrelo en Alta semiautomática.');
  const previous=draft && store.current(draft);
  if(previous && ['startDate','endDate'].some(k=>previous.edition[k] && previous.edition[k]!==e[k]))
    throw Error('Las fechas han cambiado. Revisa la edición en Alta semiautomática.');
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
      let selected=choice.photo;
      if (preview.manual && selected?.spotifyUrl) {
        const candidate=[photo,...(photo?.candidates || []),preview.manual.get(JSON.stringify([row.name,source.url,selected.spotifyUrl]))]
          .find(c=>c?.spotifyUrl===selected.spotifyUrl && c.imageUrl===selected.imageUrl && c.thumbnailUrl===selected.thumbnailUrl);
        if (!candidate?.check || candidate.check.conflict || (!candidate.check.accepted && selected.kind!=='chosen'))
          throw Error(row.name+' · Debes revisar el perfil de Spotify antes de asignarlo.');
        selected={...candidate,kind:selected.kind};
      }
      const profile={...match.incomingProfile,...row.profile,...photo?.socialProfiles};
      if (photo?.status==='identity-conflict') {
        delete profile.spotifyUrl;
        if (/scdn\.co/.test(profile.imageUrl)) delete profile.imageUrl;
      }
      const proposed={...profile,description:profile.description || bios.get(k)?.biography?.text,
        genre:profile.genre || selected?.genres};
      if(selected){
        if(fields.spotifyUrl && selected.spotifyUrl && fields.spotifyUrl!==selected.spotifyUrl)
          throw Error(row.name+' · El perfil de Spotify ha cambiado. Revisa la ficha.');
        proposed.spotifyUrl=selected.spotifyUrl || profile.spotifyUrl;
        proposed.imageUrl=selected.imageUrl || selected.thumbnailUrl;
      }
      const patch={};
      if(!selected && photo?.photoReviewed) proposed.imageUrl=photo.fallbackPhoto;
      else if(!proposed.imageUrl && photo?.fallbackPhoto) proposed.imageUrl=photo.fallbackPhoto;
      const normalized = incomingProfile(proposed, row.name);
      if (selected && proposed.imageUrl && !normalized.imageUrl)
        throw Error(row.name + ' · Revisa el enlace de la foto seleccionada.');
      for(const field of ['country','genre','description','imageUrl','spotifyUrl','officialWebsite','facebookUrl','instagramUrl','youtubeUrl','bandcampUrl','tiktokUrl','xUrl']){
        if (normalized[field] && !locked.includes(field) && !Object.hasOwn(fields,field)) patch[field]=normalized[field];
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
      const origin=photo?.photoOrigin;
      const provenance=origin?.source && origin.url===a.imageUrl
        ? {sourceUrls:[...new Set([source.url,origin.source])],photoOrigin:origin} : {};
      lineup.push({...a,artistName:row.name,artistId:artist.id,day:p.date || row.day,stage:p.stage || row.stage,
        startTime:p.startTime,endTime:p.endTime,sourceUrl:source.url,...provenance});
    }
    const edition={name:e.name,year,startDate:e.startDate,endDate:e.endDate,location:e.locality,timezone:e.timezone};
    const combined=previous ? [...previous.lineup] : [];
    const used=new Set();
    let added=0, updated=0;
    for(const row of lineup){
      const related=combined.filter(a=>a.artistId===row.artistId || a.artistName===row.artistName);
      // Distinct shows require reviewed source links for the same identity and separate days.
      const verified=entry=>original.data.artists.some(a=>a.id===entry.artistId &&
        a.sources.some(s=>s.name===entry.artistName && s.url===entry.sourceUrl));
      const possible=related.filter(a=>!(a.artistId===row.artistId && a.artistName===row.artistName &&
        a.sourceUrl!==row.sourceUrl && a.day && row.day && a.day!==row.day && verified(a) && verified(row)));
      if(!possible.length && previous?.withdrawn?.some(prior=>matchesWithdrawal(row,prior)))
        throw Error(row.artistName+' · Esta baja ya se guardó. Revisa la reincorporación en Alta semiautomática.');
      if(!possible.length){ combined.push(row); added++; continue; }
      const [old]=possible;
      if(possible.length!==1 || !old.appearanceKey || used.has(old.appearanceKey) ||
         old.artistId!==row.artistId || old.artistName!==row.artistName || old.sourceUrl!==row.sourceUrl)
        throw Error(row.artistName+' · Revisa la actuación o la fuente en Alta semiautomática.');
      used.add(old.appearanceKey);
      const next={...old};
      for(const field of ['day','stage','startTime','endTime']){
        if(!row[field] || row[field]===old[field]) continue;
        if(old[field]) throw Error(row.artistName+' · Ha cambiado '+field+'. Confirma el cambio en Alta semiautomática.');
        next[field]=row[field];
      }
      for(const [k,v] of Object.entries(row)) {
        if((k==='photoOrigin'||k==='sourceUrls') && old.imageUrl && old.imageUrl!==row.imageUrl) continue;
        if(v && !next[k]) next[k]=v;
      }
      if(JSON.stringify(old)!==JSON.stringify(next)) updated++;
      combined[combined.indexOf(old)]=next;
    }
    const retained=(previous?.lineup.length || 0)-used.size;
    const staged=readSnapshot(stage);
    let saved;
    if(readSnapshot(file).revision!==original.revision) throw Error('El directorio ha cambiado. Repite la consulta.');
    replaceDirectory(file,original.revision,staged.text);
    try {
      const current=draft && store.current(draft);
      const merged={...current?.edition};
      for(const [k,v] of Object.entries(edition)) if(!merged[k] && v) merged[k]=v;
      saved=current && !added && !updated && JSON.stringify(merged)===JSON.stringify(current.edition)
        ? current : store.save({url:e.source,draft,resourceUploads:current?.resources || [],
          aftermovieUrl:current?.aftermovieUrl,catalog:true},merged,combined);
    }
    catch(error){
      if(staged.revision!==original.revision) replaceDirectory(file,staged.revision,original.text);
      throw error;
    }
    return {id:saved.id,name:e.name,year,count:saved.lineup.length,added,updated,retained,revision:saved.revision,created:created.size,linked:linked.size,incomplete:[...incomplete],missingSpotify:[...missingSpotify],pending:saved.pending};
  } finally { fs.unlinkSync(stage); }
}
module.exports={importLocal};
