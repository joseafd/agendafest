// Switching the visible form must not reset either review or start a request.
const intakeModes = [...document.querySelectorAll('.intake-options button')];
function showIntakeMode(selected) {
  for (const mode of intakeModes) {
    const active = mode.id === selected;
    mode.setAttribute('aria-pressed', String(active));
    document.getElementById(mode.getAttribute('aria-controls')).hidden = !active;
  }
}
for (const mode of intakeModes) mode.addEventListener('click', () => showIntakeMode(mode.id));

const spotifyErrors = {
  auth_error: 'Autenticación rechazada (401)',
  forbidden: 'Acceso denegado (403)',
  rate_limited: 'Límite de consultas (429)',
  dns_error: 'Fallo de DNS',
  api_error: 'Servicio no disponible'
};
const catalogForm = document.getElementById('catalogForm');
if (catalogForm) {
  const url = document.getElementById('catalogUrl');
  const status = document.getElementById('catalogStatus');
  const follow = document.getElementById('catalogFollow');
  const run = document.getElementById('catalogRun');
  const query = catalogForm.querySelector('button[type="submit"]');
  const photoReview = document.getElementById('catalogSpotifyReview');
  const photoResults = document.getElementById('catalogSpotifyResults');
  const photoCoverage = document.getElementById('catalogPhotoCoverage');
  const photoFilter = document.getElementById('catalogPhotoFilter');
  const photoEmpty = document.getElementById('catalogPhotoEmpty');
  const intakeReviewPanel = document.getElementById('catalogIntakeReview');
  const intakeFields = document.getElementById('catalogIntakeFields');
  const newsStatus = document.getElementById('catalogNewsStatus');
  const newsItems = document.getElementById('catalogNewsItems');
  const newsArchive = document.getElementById('catalogNewsArchive');
  const dashboard = document.getElementById('catalogDashboard');
  const metrics = document.getElementById('catalogMetrics');
  const resources = document.getElementById('catalogResources');
  const exceptions = document.getElementById('catalogExceptions');
  const posterLink = document.getElementById('catalogPosterLink');
  const posterImage = document.getElementById('catalogPosterImage');
  const photoSelection = document.getElementById('catalogPhotoSelection');
  const identityCompare = document.getElementById('catalogIdentityCompare');
  const initialSelectionMessage = 'Revisa las coincidencias únicas de Spotify antes de confirmar. Si hay varias, elige la correcta.';
  const fieldLabels = { description: 'Biografía', country: 'Origen', genre: 'Género', imageUrl: 'Foto', spotifyUrl: 'Spotify', logoUrl: 'Logo', officialWebsite: 'Web oficial', youtubeUrl: 'YouTube', instagramUrl: 'Instagram', facebookUrl: 'Facebook', tiktokUrl: 'TikTok', xUrl: 'X', bandcampUrl: 'Bandcamp' };
  let checkedSource = '';
  let compareVersion = 0;
  const identityDecisions = new Map(), identityDrafts = new Map(), identityRejected = new Map(), photoDecisions = new Map(), identityEntries = new Map(), photoCards = new Map();
  let photoIssuesGroup, identityIssuesGroup;
  const appearanceKey = row => JSON.stringify([row.name, row.url]);
  const validSpotify = value => /^https:\/\/open\.spotify\.com\/artist\/[A-Za-z0-9]{22}$/.test(value ?? '');
  function setMetric(key, value) { const number = metrics.querySelector(`[data-metric="${key}"] strong`); if (number) number.textContent = value; }
  const finish=document.getElementById('localFinish'), confirmLocal=document.getElementById('confirmLocal');
  const finishTitle=document.getElementById('finishTitle'), finishSummary=document.getElementById('finishSummary');
  const openLocal=document.getElementById('openLocal'), anotherLocal=document.getElementById('anotherLocal');
  let review, savedLocal, savingLocal=false;
  document.addEventListener('agendafest:open-artist-intake',()=>{document.getElementById('artistDirectory').open=true;});
  function localSummary(cards) {
    if(!finish || !review?.reviewId || savedLocal || savingLocal) return;
    openLocal.hidden=anotherLocal.hidden=!review.localDraft;
    confirmLocal.textContent=review.localDraft?'Completar edición guardada':'Confirmar importación';
    const total=review.edition.lineupWatch?.artists?.length ?? review.edition.posterLineup?.artists?.length ?? 0;
    const unresolved=cards.filter(c=>c.dataset.identityPending==='yes' || c.dataset.identityRejected==='yes' || c.dataset.photoPending==='yes').length;
    const auto=cards.filter(c=>c.dataset.photoDecision==='auto').length;
    finish.hidden=false;
    confirmLocal.hidden=false;
    confirmLocal.disabled=!total || cards.length!==total || unresolved>0 || !review.identities?.results;
    finishTitle.textContent=confirmLocal.disabled?'Revisión pendiente':review.localDraft?'Listo para completar la edición':'Listo para importar';
    finishSummary.textContent=total+' actuaciones · '+unresolved+' por revisar · '+auto+' fotos propuestas automáticamente. '+
      (!total || cards.length!==total?'Falta comprobar el cartel. ':auto?'Comprueba las propuestas en «Fotos disponibles o aceptadas». ':'')+
      (review.localDraft?'Hay '+review.localDraft.count+' actuaciones guardadas. Se añadirán novedades y se completarán huecos sin borrar actuaciones ni sustituir horarios. Sin publicar.':'Al confirmar se guardan las fichas y la edición en Studio, sin publicar.');
  }
  confirmLocal?.addEventListener('click',async()=>{
    if(!review || savingLocal || savedLocal || confirmLocal.disabled) return;
    const e=review.edition;
    const choices=(e.lineupWatch?.artists ?? e.posterLineup.artists).map(a=>{
      const row={name:a.name,url:a.url || e.posterLineup?.source || e.source}, key=appearanceKey(row);
      return {...row,artistId:identityDecisions.get(key)?.artistId,photo:photoDecisions.get(key)};
    });
    savingLocal=true;
    confirmLocal.disabled=query.disabled=url.disabled=true;
    document.getElementById('catalogDashboard').inert=true;
    finishTitle.textContent='Guardando la edición y las fichas…';
    try {
      const result=await catalogRequest('confirm',{reviewId:review.reviewId,choices});
      savedLocal=result;
      finishTitle.textContent='Importación completada · '+result.name+' '+result.year;
      finishSummary.textContent=(review.localDraft?'Revisión '+result.revision+' · '+result.added+' altas · '+result.updated+' completadas · '+result.retained+' conservadas sin aparecer en la consulta. ':'')+result.count+' actuaciones · '+result.created+' fichas nuevas · '+result.linked+' vinculadas. '+
        (result.incomplete.length?'Fichas incompletas ('+result.incomplete.length+') — '+result.incomplete.join(', ')+'. ':'Fichas con foto, país, género, biografía y enlace musical. ')+
        (result.missingSpotify?.length?'Sin Spotify confirmado — '+result.missingSpotify.join(', ')+'. ':'')+
        (result.pending.length?'Datos pendientes — '+result.pending.join(', ')+'. ':'')+'Guardado local. Sin publicar.';
      status.textContent='Importación completada en Studio.';
      confirmLocal.hidden=true;
      follow.hidden=true;
      openLocal.hidden=anotherLocal.hidden=false;
      document.getElementById('catalogDashboard').hidden=true;
      finish.scrollIntoView?.({block:'center'});
    } catch(err) {
      finishTitle.textContent='No se ha completado la importación';
      finishSummary.textContent=err.message;
      confirmLocal.disabled=false;
    } finally { savingLocal=false; query.disabled=url.disabled=false; document.getElementById('catalogDashboard').inert=false; }
  });
  openLocal?.addEventListener('click',async()=>{
    showIntakeMode('assistedMode');
    if(activeImportId || document.getElementById('importAftermovieUrl').value.trim() || selectedResourceFiles().length || document.getElementById('importAnnouncement').value.trim() || document.getElementById('importUrl').value.trim()){
      const notice=document.getElementById('transferNotice');notice.hidden=false;
      notice.textContent='Se conserva el formulario abierto. Selecciona la edición guardada en el listado cuando termines.';
      await loadAdvances(advanceList.value);
      return;
    }
    const requested=(savedLocal || review.localDraft).id;
    await loadAdvances(requested);
    if(advanceList.value!==requested) {
      document.getElementById('advanceHint').textContent='No se ha podido abrir la edición guardada. Actualiza la lista.';
      return;
    }
    await advanceList.onchange();
    await startImport(true);
  });
  anotherLocal?.addEventListener('click',()=>{url.value='';url.dispatchEvent(new Event('input'));url.focus();});
  function updateSummary() {
    const cards = [...photoResults.children];
    localSummary(cards);
    const accepted = cards.filter(card => card.dataset.photoAccepted === 'yes').length;
    const pending = cards.filter(card => card.dataset.photoPending === 'yes');
    const chosen = cards.filter(card => card.dataset.photoDecision === 'chosen').length;
    const unsaved = cards.filter(card => card.dataset.savePending === 'yes').length;
    const saveOption = photoFilter.querySelector('option[value="to-save"]');
    if (saveOption) saveOption.textContent = 'Elecciones por guardar (' + unsaved + ')';
    if (cards.length) {
      setMetric('photos', `${accepted}/${cards.length}`); setMetric('photo-pending', pending.length);
      photoCoverage.textContent = `${accepted}/${cards.length} fotos disponibles o aceptadas · ${pending.length} excepciones de fotografía${chosen ? ` · ${chosen} elegidas por ti` : ''}.`;
    }
    photoSelection.textContent = `${initialSelectionMessage} Las elecciones resueltas pasan a Elecciones por guardar. Confirma la importación para guardarlas juntas o usa Guardar ficha para una sola banda.`;
    if (photoIssuesGroup && cards.length) {
      photoIssuesGroup.summary.textContent = `Excepciones de fotografía · ${pending.length}`;
      photoIssuesGroup.list.replaceChildren();
      if (!pending.length) appendText(photoIssuesGroup.list, 'Ninguna detectada.');
      for (const card of pending) {
        const li = appendText(photoIssuesGroup.list, `${card.dataset.name.toUpperCase()} · ${card.dataset.photoIssue}. `);
        if(card._reviewPhoto) {const button = actionButton('Resolver foto', () => { if(card.hidden){photoFilter.value='exceptions';filterPhotoRows();} card._reviewPhoto(); card.scrollIntoView?.({block:'center'}); });li.append(button);}
      }
    }
    if (identityIssuesGroup?.available) {
      let n = 0;
      for (const [key, element] of identityEntries) { element.hidden = identityDecisions.has(key) || photoCards.get(key)?.dataset.identityRejected === 'yes'; if (!element.hidden) n++; }
      identityIssuesGroup.summary.textContent = `Fichas previas por comprobar · ${n}`;
      setMetric('identity-pending', n);
    }
  }
  function filterPhotoRows() {
    let visible = 0;
    for (const row of photoResults.children) {
      row.hidden = photoFilter.value === 'all' ? false : photoFilter.value === 'accepted' ? row.dataset.photoAccepted !== 'yes' :
        photoFilter.value === 'identity' ? row.dataset.identityPending !== 'yes' :
        photoFilter.value === 'to-save' ? row.dataset.savePending !== 'yes' :
        photoFilter.value === 'rejected' ? row.dataset.identityRejected !== 'yes' :
        photoFilter.value === 'exceptions' ? row.dataset.photoPending !== 'yes' && row.dataset.identityPending !== 'yes' :
        row.dataset.category !== photoFilter.value || row.dataset.photoPending !== 'yes';
      if (!row.hidden) visible++;
    }
    photoEmpty.hidden = visible !== 0;
    updateSummary();
  }
  photoFilter.addEventListener('change', filterPhotoRows);

  async function catalogRequest(endpoint, value) {
    const response = await fetch('/api/catalog/' + endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(endpoint==='confirm'?value:{ url: value }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'No se pudo consultar el catálogo.');
    return data;
  }

  function clearPhotoReview() {
    review=savedLocal=undefined;
    if(finish) finish.hidden=openLocal.hidden=anotherLocal.hidden=true;
    photoReview.hidden = true; photoResults.replaceChildren();
    photoCoverage.textContent = ''; photoFilter.value = 'exceptions'; photoEmpty.hidden = true;
    intakeReviewPanel.hidden = true; intakeFields.replaceChildren(); newsItems.replaceChildren();
    newsStatus.textContent = ''; newsArchive.hidden = true; newsArchive.removeAttribute('href');
    newsStatus.textContent = 'Noticias pendientes de comprobación.';
    dashboard.hidden = true; metrics.replaceChildren(); resources.replaceChildren(); exceptions.replaceChildren();
    posterLink.hidden = true; posterLink.removeAttribute('href'); posterImage.removeAttribute('src');
    intakeReviewPanel.open = false;
    compareVersion++; identityCompare.hidden = true; identityCompare.replaceChildren();
    identityDecisions.clear(); identityDrafts.clear(); identityRejected.clear(); photoDecisions.clear(); identityEntries.clear(); photoCards.clear();
    photoIssuesGroup = identityIssuesGroup = undefined;
    updateSummary();
  }
  function appendText(list, value) { const li = document.createElement('li'); li.textContent = value; list.append(li); return li; }
  function officialLink(value) {
    try { const link = new URL(value); return link.protocol === 'https:' && !link.username && !link.password && !link.port ? link.href : ''; }
    catch { return ''; }
  }
  function makeLink(value, label) {
    const href = officialLink(value); if (!href) return;
    const link = document.createElement('a'); link.href = href; link.textContent = label; link.target = '_blank'; link.rel = 'noopener noreferrer'; return link;
  }
  function actionButton(label, handler) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'studio-action'; button.textContent = label; button.addEventListener('click', handler); return button;
  }
  function applyIdentityDecision(row, candidate, evidence, saved = false) {
    const key = appearanceKey(row);
    identityDecisions.set(key, { artistId: candidate.id, name: candidate.name, evidence, saved, row });
    const card = photoCards.get(key);
    if (card) {
      card.dataset.identityPending = 'no'; card.dataset.identityRejected = 'no';
      card.dataset.savePending = !saved || (card.dataset.photoDecision === 'chosen' && !card._photoSaved) ? 'yes' : 'no';
      const control = card.querySelector('.studio-identity-control');
      if (control) {
        control.textContent = saved ? 'Vinculada en el directorio local' : `Ficha confirmada: ${candidate.name}`;
        if (!saved) control.append(' ', actionButton('Revisar y guardar ficha', () => openIdentityCompare(row, card._edition, card._photoResult)));
      }
    }
    filterPhotoRows();
  }
  function clearIdentityDecision(row) {
    const key = appearanceKey(row); identityDecisions.delete(key); identityDrafts.delete(key); identityRejected.delete(key);
    const card = photoCards.get(key);
    if (card) { card.dataset.identityPending = 'yes'; card.dataset.identityRejected = 'no'; card.dataset.savePending = card.dataset.photoDecision === 'chosen' && !card._photoSaved ? 'yes' : 'no'; const control = card.querySelector('.studio-identity-control'); if (control) { control.replaceChildren(actionButton('Comprobar y completar ficha', () => openIdentityCompare(row, card._edition, card._photoResult))); } }
    filterPhotoRows();
  }
  // Compare meanings, not language/capitalization. Preserve the actual stored value.
  const metadataFold = v => String(v??'').normalize('NFKD').replace(/\p{Diacritic}/gu,'').trim().toLowerCase().replace(/[-\s]+/g,' ');
  const regionCodes = 'AR AT AU BA BE BG BR CA CH CL CN CO CZ DE DK ES FI FO FR GB GR HR HU ID IE IL IN IS IT JP KR LT LU LV MX NL NO NZ PE PL PT RO RS RU SE SI SK TR UA US ZA AE AD AL AM AZ BD BY BO CR CY EC EE EG GE HK IR IQ JOR JO KZ LB MA MC MD ME MK MT MY NG PH PK PR QA SA SG TH TN TW UY VE VN'.split(' ').filter(code=>code.length===2);
  const countryNames=new Map();
  for(const lang of ['es','en','fr','de','it','pt','nl','pl']) { const names=new Intl.DisplayNames(lang,{type:'region',fallback:'none'}); for(const code of regionCodes){countryNames.set(metadataFold(code),code);const name=names.of(code);if(name)countryNames.set(metadataFold(name),code);} }
  for(const [name,code] of Object.entries({'usa':'US','eeuu':'US','ee. uu.':'US','u.s.a.':'US','uk':'GB','great britain':'GB','gran bretana':'GB','england':'GB','inglaterra':'GB','scotland':'GB','escocia':'GB','wales':'GB','gales':'GB','republica checa':'CZ','czech republic':'CZ','holanda':'NL','holland':'NL','corea del sur':'KR','south korea':'KR'})) countryNames.set(metadataFold(name),code);
  const genreEquivalents=new Map();
  for(const group of [ ['rock alternativo','alternative rock','rock alternatif','rock alternativo'], ['metal alternativo','alternative metal','metal alternatif'], ['metal progresivo','progressive metal','metal progressif','metal progressivo'], ['rock progresivo','progressive rock','rock progressif','rock progressivo'], ['death metal melodico','melodic death metal','death metal melodique','death metal melodico'], ['black metal sinfonico','symphonic black metal','black metal symphonique'], ['metal sinfonico','symphonic metal','metal symphonique','metal sinfonico'], ['metal industrial','industrial metal'], ['rock industrial','industrial rock'], ['metal gotico','gothic metal','metal gothique'], ['rock gotico','gothic rock','rock gothique'], ['metal experimental','experimental metal'], ['rock experimental','experimental rock'], ['metal extremo','extreme metal'], ['death metal progresivo','progressive death metal'], ['metal melodico','melodic metal'], ['metal tecnico','technical metal'], ['death metal tecnico','technical death metal'], ['metal neoclasico','neoclassical metal'], ['metal folclorico','folk metal'], ['rock folclorico','folk rock'], ['post metal','postmetal'], ['post rock','postrock'], ['post hardcore','posthardcore'], ['metalcore','metal core'], ['deathcore','death core'], ['heavy metal','heavymetal','metal pesado'], ['hard rock','hardrock'], ['black metal','blackmetal'], ['death metal','deathmetal'], ['punk rock','punkrock'], ['nu metal','numetal'] ]) for(const item of group)genreEquivalents.set(metadataFold(item),metadataFold(group[0]));
  function equivalentMetadata(field,a,b){
    if(!a?.trim()||!b?.trim())return false;
    if(field==='displayName')return a.trim().normalize('NFC').toUpperCase()===b.trim().normalize('NFC').toUpperCase();
    if(field!=='country'&&field!=='genre')return a.trim()===b.trim();
    const split=v=>v.split(/[,;|/]/).map(metadataFold).filter(Boolean);
    const normalize=v=>[...new Set(split(v).map(key=>field==='country'?(countryNames.get(key)||key):(genreEquivalents.get(key)||key)))].sort().join('|');
    return normalize(a)===normalize(b);
  }
  function comparisonFields(container, result, incoming, priorDraft, manualPhoto) {
    const record = result.artist, fields = record.fields ?? {}, locks = new Set(record.locked ?? []);
    const grid = document.createElement('div'); grid.className = 'studio-compare-grid';
    const header = (text, side) => { const el=document.createElement('h4'); el.className='studio-compare-heading '+side; el.textContent=text; grid.append(el); };
    header('Consulta actual', 'incoming'); header('Ficha del directorio', 'stored');
    const entries = new Map();
    const order=['displayName','imageUrl','country','genre','description','spotifyUrl','officialWebsite','youtubeUrl','instagramUrl','facebookUrl','tiktokUrl','xUrl','bandcampUrl','logoUrl','title'];
    for (const field of [...new Set([...order,...Object.keys(result.fields ?? {})])]) {
      const spec=result.fields?.[field]; if(!spec) continue;
      const [label, limit]=spec, current=typeof incoming[field]==='string'?incoming[field]:'', previous=typeof fields[field]==='string'?fields[field]:(field==='displayName'?record.name??'':field==='spotifyUrl'&&record.verifiedSpotify?'https://open.spotify.com/artist/'+record.verifiedSpotify:''), protectedField=locks.has(field)||fields[field]===null || (field==='spotifyUrl' && !!record.verifiedSpotify);
      const title=document.createElement('div'); title.className='studio-compare-field'; title.textContent=label; if(['displayName','country','genre'].includes(field)&&current&&previous){const tag=document.createElement('span');tag.className='studio-compare-status';tag.textContent=equivalentMetadata(field,current,previous)?'Coinciden':'Datos distintos';tag.dataset.state=equivalentMetadata(field,current,previous)?'checked':'pending';title.append(' ',tag);} grid.append(title);
      const left=document.createElement('div'), right=document.createElement('div'); left.className='studio-compare-cell'; right.className='studio-compare-cell';
      const value=document.createElement(field==='description'?'textarea':'input'); if(value.tagName==='INPUT') value.type='text'; else value.rows=5;
      value.id='compare-field-'+field; value.maxLength=limit; value.value=priorDraft?.[field]?.value ?? (field==='displayName'?current.toUpperCase():current); value.placeholder='Sin dato en esta consulta'; value.disabled=protectedField; value.setAttribute('aria-label',label+' de la consulta');
      const isUrl=field.endsWith('Url')||field==='officialWebsite';
      const viewLink = text=>{const link=makeLink(text,'Abrir fuente');return link;};
      const leftChoice=document.createElement('input'), rightChoice=document.createElement('input'); leftChoice.type=rightChoice.type='radio'; leftChoice.name=rightChoice.name='compare-choice-'+field; leftChoice.value='incoming';rightChoice.value='stored';
      const restored=priorDraft?.[field]; leftChoice.checked=!protectedField && (restored ? restored.selected && !!value.value.trim() : (!!value.value.trim() && (!previous || (manualPhoto && ['imageUrl','spotifyUrl'].includes(field))))); rightChoice.checked=!leftChoice.checked; leftChoice.disabled=protectedField || !value.value.trim();
      const choiceLabel=(choice,text)=>{const label=document.createElement('label');label.className='studio-compare-choice';label.append(choice,' '+text);return label;};
      left.append(value); if(isUrl){const link=viewLink(current);if(link)left.append(link);}
      const old=document.createElement('div'); old.className='studio-compare-value'; old.textContent=(field==='displayName'?previous.toUpperCase():previous) || (fields[field]===null?'Ausencia protegida':'Sin dato'); right.append(old); if(isUrl){const link=viewLink(previous);if(link)right.append(link);}
      if(field==='imageUrl'||field==='logoUrl') for(const [cell,url] of [[left,current],[right,previous]]) {const src=officialLink(url);if(src){const img=document.createElement('img');img.src=src;img.alt='Imagen de '+(cell===left?'la consulta':'la ficha');img.referrerPolicy='no-referrer';img.addEventListener('error',()=>img.remove(),{once:true});cell.prepend(img);}}
      left.append(choiceLabel(leftChoice,'Usar este dato')); right.append(choiceLabel(rightChoice,protectedField?'Protegido · conservar':'Conservar'));
      value.addEventListener('input',()=>{leftChoice.disabled=protectedField||!value.value.trim();if(leftChoice.disabled)rightChoice.checked=true;else leftChoice.checked=true;});
      entries.set(field,{value,leftChoice,previous,protectedField}); grid.append(left,right);
    }
    container.append(grid);
    return { grid, patch: () => Object.fromEntries([...entries].flatMap(([field,e])=>!e.protectedField && e.leftChoice.checked && e.value.value.trim() && !equivalentMetadata(field,e.value.value.trim(),e.previous) ? [[field,e.value.value.trim()]]:[])), snapshot: () => Object.fromEntries([...entries].map(([field,e])=>[field,{value:e.value.value,selected:e.leftChoice.checked}])) };
  }
  async function openIdentityCompare(row, edition, photo) {
    const version = ++compareVersion, key = appearanceKey(row);
    identityCompare.replaceChildren(); identityCompare.hidden = false; identityCompare.dataset.appearanceKey=key;
    const heading = document.createElement('h4'); heading.textContent = `Comprobar identidad: ${row.name.toUpperCase()}`;
    const close = actionButton('Cerrar', () => { compareVersion++; identityCompare.hidden = true; });
    const current = document.createElement('div'); current.className = 'studio-identity-record studio-compare-source';
    const currentTitle = document.createElement('h4'); currentTitle.textContent = `Cartel actual${edition?.name ? ' · ' + edition.name : ''}`; current.append(currentTitle);
    const source = makeLink(row.url, 'Ver aparición oficial'); if (source) current.append(source, ' ');
    const photoLinks = photo?.spotifyUrl ? [photo.spotifyUrl] : (photo?.candidates ?? []).map(candidate => candidate.spotifyUrl);
    for (const link of photoLinks.filter(validSpotify)) current.append(makeLink(link, ' Perfil Spotify'), ' ');
    const currentChoice = photoDecisions.get(key);
    if (currentChoice?.spotifyUrl) current.append(' · ', makeLink(currentChoice.spotifyUrl, 'Foto aceptada en esta consulta'));
    const roster = edition?.lineupWatch?.artists ?? edition?.posterLineup?.artists ?? [];
    const appearance = roster.find(artist => artist.name === row.name && (artist.url ?? edition?.posterLineup?.source) === row.url);
    const incoming = { displayName: row.name.toUpperCase(), ...appearance?.profile, ...row.incomingProfile, ...photo?.socialProfiles };
    if (currentChoice) { if(currentChoice.spotifyUrl)incoming.spotifyUrl=currentChoice.spotifyUrl; incoming.imageUrl=currentChoice.imageUrl||currentChoice.thumbnailUrl; }
    else if (photo?.status==='spotify') { incoming.spotifyUrl=photo.spotifyUrl; incoming.imageUrl=photo.imageUrl||photo.thumbnailUrl; }
    const website = makeLink(appearance?.profile?.officialWebsite, 'Web oficial de la banda'); if (website) current.append(website);
    for (const field of ['facebookUrl','instagramUrl','tiktokUrl','xUrl','bandcampUrl']) { const link=makeLink(photo?.socialProfiles?.[field] || appearance?.profile?.[field],fieldLabels[field]||field); if(link) current.append(' ',link); }
    identityCompare.append(heading, close, current);
    const candidateList = document.createElement('div'); candidateList.className = 'studio-actions';
    const target = document.createElement('div'); target.className = 'studio-identity-record';
    identityCompare.append(candidateList, target);
    const rejected = identityRejected.get(key) ?? new Set();
    const candidates = (row.candidates ?? []).filter(candidate => !rejected.has(candidate.id));
    const priorDecision = identityDecisions.get(key);
    const loadCandidate = async candidate => {
      const readVersion = ++compareVersion;
      target.textContent = 'Cargando ficha existente…';
      try {
        const response = await fetch('/api/artists/' + encodeURIComponent(candidate.id));
        const result = await response.json();
        if (compareVersion !== readVersion) return;
        if (!response.ok || result.artist?.id !== candidate.id) throw new Error(result.error || 'No se pudo leer la ficha.');
        const record = result.artist, fields = record.fields ?? {};
        target.replaceChildren();
        const title = document.createElement('h4'); title.textContent = (fields.displayName || record.name).toUpperCase(); target.append(title);
        const explanation=document.createElement('p'); explanation.textContent='Compara los datos. Elige el que quieres conservar; puedes completar o corregir la propuesta de la izquierda. Los campos protegidos no se modifican.'; target.append(explanation);
        const comparison=comparisonFields(target,result,incoming,identityDrafts.get(key)?.artistId===candidate.id?identityDrafts.get(key).values:undefined,currentChoice?.kind==='chosen');
        const sources = document.createElement('ul'); for (const old of record.sources ?? []) { const li = document.createElement('li'), link = makeLink(old.url, old.name+' · '+(officialLink(old.url)?new URL(old.url).hostname:'Fuente')); if (link) { li.append(link); sources.append(li); } } target.append(sources);
        const remember=()=>{if(identityDecisions.get(key)?.artistId===candidate.id)identityDrafts.set(key,{artistId:candidate.id,values:comparison.snapshot()});};
        comparison.grid.addEventListener('input',remember); comparison.grid.addEventListener('change',remember);
        const chosen = incoming.spotifyUrl;
        const existingSpotify = record.verifiedSpotify ? `https://open.spotify.com/artist/${record.verifiedSpotify}` : fields.spotifyUrl;
        const mismatch = validSpotify(chosen) && validSpotify(existingSpotify) && chosen !== existingSpotify;
        const conflict = row.status === 'conflict' || mismatch;
        if (conflict) { const warn = document.createElement('p'); warn.textContent = 'Hay un conflicto de identidad o de perfil Spotify. No se puede confirmar hasta resolverlo.'; target.append(warn); }
        const existing = identityDecisions.get(key);
        if (existing?.saved) { const done = document.createElement('p'); done.textContent = 'La aparición ya se ha vinculado en el directorio local.'; target.append(done); return; }
        const actions = document.createElement('div'); actions.className = 'studio-actions';
        const hasPriorSource = (record.sources ?? []).some(old => officialLink(old.url)) || !!officialLink(fields.officialWebsite) || validSpotify(fields.spotifyUrl);
        const confirm = actionButton('CONFIRMAR', () => {
          if (conflict || !officialLink(row.url) || !hasPriorSource) return;
          const evidence = 'Identidad confirmada manualmente en Studio tras mostrar la ficha previa y sus fuentes.';
          applyIdentityDecision(row, candidate, evidence); remember(); confirm.hidden=true; reject.hidden=true; saveButton.hidden=false; feedback.textContent='Identidad confirmada. Guarda los datos seleccionados cuando estén listos.';
        });
        confirm.disabled = conflict || !officialLink(row.url) || !hasPriorSource;
        const reject = actionButton('NO CONFIRMAR', () => {
          rejected.add(candidate.id); identityRejected.set(key, rejected);
          const remaining = (row.candidates ?? []).filter(item => !rejected.has(item.id));
          if (remaining.length) { void openIdentityCompare(row, edition, photo); return; }
          const card = photoCards.get(key);
          if (card) {
            card.dataset.identityPending = 'no'; card.dataset.identityRejected = 'yes';
            const control = card.querySelector('.studio-identity-control');
            if (control) { control.textContent = 'Identidad no confirmada. No se ha vinculado ni creado una ficha.'; control.append(' ', actionButton('Revisar de nuevo', () => { clearIdentityDecision(row); void openIdentityCompare(row, edition, photo); })); }
          }
          compareVersion++; identityCompare.hidden = true; filterPhotoRows();
        });
        const feedback=document.createElement('p'); feedback.setAttribute('role','status');
        const saveButton=actionButton('Guardar ficha',async()=>{
          if(conflict || identityDecisions.get(key)?.artistId!==candidate.id || identityDecisions.get(key)?.saved) return;
          const patch=comparison.patch(); remember(); saveButton.disabled=true; feedback.textContent='Guardando ficha en el directorio local…';
          try {
            const response=await fetch('/api/artists/'+encodeURIComponent(candidate.id),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:result.revision,patch,locked:record.locked??[],source:{name:row.name,url:row.url}})});
            const saved=await response.json();
            if(!response.ok||saved.artist?.id!==candidate.id||!saved.artist.sources?.some(source=>source.name===row.name&&source.url.replace(/\/$/,'')===row.url.replace(/\/$/,''))) throw new Error(saved.error||'No se ha podido confirmar el guardado.');
            identityDrafts.delete(key);
            document.dispatchEvent(new CustomEvent('agendafest:intake-artist-saved',{detail:{source:{name:row.name,url:row.url},artist:saved.artist,comparisonSaved:true}}));
          } catch(error) {if(compareVersion===readVersion)feedback.textContent=error.message;}
          finally { saveButton.disabled=false; }
        });
        const alreadyConfirmed=existing?.artistId===candidate.id && !existing.saved && !conflict;
        confirm.hidden=reject.hidden=alreadyConfirmed; saveButton.hidden=!alreadyConfirmed;
        actions.append(confirm, reject, saveButton); target.append(actions,feedback);
      } catch (error) { if (compareVersion === readVersion) target.textContent = error.message; }
    };
    for (const candidate of candidates.length>1?candidates:[]) candidateList.append(actionButton(`Ver ficha: ${candidate.name}`, () => void loadCandidate(candidate)));
    if (!candidates.length) target.textContent = 'No hay una ficha concreta para contrastar.';
    else void loadCandidate(candidates.find(c => c.id === priorDecision?.artistId) ?? candidates[0]);
    if (compareVersion >= version) identityCompare.scrollIntoView?.({ block: 'nearest' });
  }
  document.addEventListener('agendafest:intake-artist-saved', event => {
    const row = event.detail?.source, artist = event.detail?.artist;
    const decision = row && identityDecisions.get(appearanceKey(row));
    if (decision?.artistId === artist?.id) { applyIdentityDecision(decision.row, { id: artist.id, name: decision.name }, decision.evidence, true); if(identityCompare.dataset.appearanceKey===appearanceKey(row)) {identityCompare.hidden = true; dashboard.scrollIntoView?.({ block: 'start' });} }
    const card = row && photoCards.get(appearanceKey(row));
    if (card && artist?.id && (event.detail?.comparisonSaved || event.detail?.protectedPhotoSaved)) {
      const image=officialLink(artist.fields?.imageUrl), spotify=artist.fields?.spotifyUrl;
      card._savedArtistId=artist.id; card._photoSaved=true; card.dataset.identityPending='no'; card.dataset.savePending='no'; card.dataset.photoDecision='saved';
      card.dataset.photoAccepted=image?'yes':'no'; card.dataset.photoPending=image?'no':'yes'; card.dataset.photoIssue=image?'':'Sin foto guardada';
      const body=card.querySelector('.studio-band-photos'); if(body){body.replaceChildren();const frame=document.createElement('div');frame.className='studio-photo';
        if(image){const img=document.createElement('img');img.src=image;img.alt='Foto guardada de '+row.name;img.referrerPolicy='no-referrer';img.addEventListener('error',()=>{card.dataset.photoAccepted='no';card.dataset.photoPending='yes';card.dataset.photoIssue='Imagen guardada no accesible';filterPhotoRows();},{once:true});const link=validSpotify(spotify)?makeLink(spotify,''):undefined;if(link){link.append(img);frame.append(link);}else frame.append(img);}else{frame.className='studio-photo-placeholder';frame.textContent='Sin foto guardada';}body.append(frame);}
      const chip=card.querySelector('.studio-chip');if(chip){chip.textContent=image?'Foto de la ficha guardada':'Sin foto guardada';chip.dataset.state=image?'checked':'pending';}
      const note=card.querySelector('.studio-photo-save');if(note){note.textContent='Ficha guardada en local';note.disabled=true;note.hidden=false;}const change=card.querySelector('.studio-photo-change');if(change)change.hidden=true;
      photoDecisions.delete(appearanceKey(row));if(image&&validSpotify(spotify))photoDecisions.set(appearanceKey(row),{kind:'saved',imageUrl:image,thumbnailUrl:image,spotifyUrl:spotify});filterPhotoRows();return;
    }
    if (card && artist?.id) { const choice=photoDecisions.get(appearanceKey(row)); const applied=choice && artist.fields?.imageUrl===(choice.imageUrl||choice.thumbnailUrl) && (!choice.spotifyUrl||artist.fields?.spotifyUrl===choice.spotifyUrl); card._savedArtistId=artist.id; card._photoSaved=!!applied; card.dataset.identityPending='no'; card.dataset.savePending=choice?.kind==='chosen' && !applied?'yes':'no'; const note=card.querySelector('.studio-photo-save'); if(note) { note.textContent=applied?'Ficha y foto guardadas en local':'Ficha guardada; revisar foto'; note.disabled=!!applied; } const change=card.querySelector('.studio-photo-change'); if(change && applied) change.hidden=true; filterPhotoRows(); }
  });
  function addMetric(key, value, label) {
    const item = document.createElement('div'), number = document.createElement('strong'), title = document.createElement('span');
    item.className = 'studio-metric'; item.dataset.metric = key; number.textContent = value; title.textContent = label; item.append(number, title); metrics.append(item);
  }
  function renderDashboard(edition, review, photos, identities, quality, place) {
    dashboard.hidden = false;
    document.getElementById('catalogEditionName').textContent = edition.name;
    document.getElementById('catalogEditionPlace').textContent = place.join(', ');
    document.getElementById('catalogEditionDates').textContent = `${edition.startDate} – ${edition.endDate} · ${edition.genres.join(', ') || 'Género pendiente'}`;
    const source = document.getElementById('catalogEditionSource'), href = officialLink(edition.source);
    source.hidden = !href; if (href) source.href = href; else source.removeAttribute('href');
    const poster = officialLink(edition.posterLineup?.source);
    if (review?.festival?.poster === 'verified' && poster) { posterLink.href = poster; posterImage.src = poster; posterLink.hidden = false; }
    const total = review?.roster ?? photos?.total;
    addMetric('bands', total ?? '—', 'Bandas en el cartel');
    const coverage = photos?.coverage;
    addMetric('photos', coverage ? `${coverage.current + coverage.accreditedNew}/${coverage.total}` : '—', 'Fotos disponibles o aceptadas');
    addMetric('photo-pending', '—', 'Fotos por resolver');
    addMetric('identity-pending', identities?.counts ? identities.counts.review + identities.counts.conflict : '—', 'Fichas previas por comprobar');
    addMetric('new', identities?.counts?.new ?? '—', 'Fichas por crear');
    addMetric('biography', typeof quality?.biographies === 'number' ? `${quality.biographies}/${quality.total}` : '-', `Biografías disponibles${quality?.initialBiographies ? ` · ${quality.initialBiographies} iniciales` : ''}`);
    addMetric('news', Array.isArray(review?.news?.items) ? `${review.news.items.length}/3` : '—', 'Noticias oficiales');
    const identityPending = identities?.results?.filter(row => ['review', 'conflict'].includes(row.status)) ?? [];
    const qualityErrors = quality?.results?.filter(row => row.issues.some(i => i.severity === 'error')) ?? [];
    const warnings = quality?.results?.filter(row => row.issues.some(i => i.severity === 'review')) ?? [];
    const createGroup = (heading, rows, render, available) => {
      const details = document.createElement('details'), summary = document.createElement('summary'), list = document.createElement('ul');
      summary.textContent = `${heading} · ${available ? rows.length : 'sin comprobar'}`; details.append(summary, list); exceptions.append(details);
      if (!rows.length) appendText(list, available ? 'Ninguna detectada.' : 'Consulta no disponible.');
      for (const row of rows) render(list, row);
      return { summary, list, available };
    };
    const photoIssues = photos?.results?.filter(row => ['ambiguous', 'missing', 'protected', 'conflict', 'pending'].includes(row.category) && !row.existing) ?? [];
    photoIssuesGroup = createGroup('Excepciones de fotografía', photoIssues, (list, row) => appendText(list, `${row.name.toUpperCase()} · ${({ ambiguous: 'Varias coincidencias', missing: 'Sin foto acreditada', protected: 'Protegida', conflict: 'Conflicto', pending: 'Consulta pendiente' })[row.category]}`), !!photos?.results);
    identityIssuesGroup = createGroup('Fichas previas por comprobar', identityPending, (list, row) => {
      const entry = appendText(list, `${row.name.toUpperCase()} · ${row.status === 'conflict' ? 'Conflicto de identidad' : 'Coincidencia posible; falta confirmar'}`);
      entry.append(' ', actionButton('Comprobar ficha', () => openIdentityCompare(row, edition, photos?.results?.find(item => appearanceKey(item) === appearanceKey(row)))));
      identityEntries.set(appearanceKey(row), entry);
    }, !!identities?.results);
    const qualityRows = [...new Set([...qualityErrors, ...warnings])];
    createGroup('Errores y avisos de calidad', qualityRows, (list, row) => appendText(list, `${row.name.toUpperCase()} · ${row.issues.filter(i => i.severity !== 'pending').map(i => `${fieldLabels[i.field] ?? i.field}: ${i.message}`).join(' / ')}`), !!quality?.results);
    createGroup('Biografías pendientes o iniciales', quality?.results?.filter(row => !row.biography || row.biography.initial) ?? [], (list, row) => appendText(list, row.name.toUpperCase() + (row.biography?.initial ? ' · BIO inicial' : '')), typeof quality?.biographies === 'number');
  }
  function renderIntakeReview(review) {
    if (!review) return;
    intakeReviewPanel.hidden = false;
    appendText(intakeFields, review.roster ? `Cartel comprobado: ${review.roster} apariciones.` : 'Cartel: pendiente de lectura o contraste de la fuente.');
    const festivalLabels = { dates: 'Fechas', locality: 'Localidad', venue: 'Recinto identificado', genre: 'Género del festival', poster: 'Cartel gráfico', logo: 'Logotipo', tickets: 'Entradas', aftermovie: 'Aftermovie', venueInfo: 'Información práctica del recinto', history: 'Histórico' };
    for (const [field, label] of Object.entries(festivalLabels)) {
      const checked = review.festival[field] === true || review.festival[field] === 'verified';
      appendText(intakeFields, `${label}: ${checked ? 'comprobado' : 'por comprobar'}.`);
      const resource = appendText(resources, `${label} · ${checked ? 'Comprobado' : 'Pendiente'}`); resource.dataset.state = checked ? 'checked' : 'pending';
    }
    const artistLabels = { country: 'País', genre: 'Género', biography: 'Biografía', music: 'Enlace musical', website: 'Web oficial', video: 'Vídeo', day: 'Día', stage: 'Escenario' };
    if (review.roster) for (const [field, label] of Object.entries(artistLabels)) {
      const { count, missing } = review.coverage[field];
      const item = appendText(intakeFields, `${label}: ${count}/${review.roster} en la fuente consultada.`);
      if (missing.length) {
        const detail = document.createElement('details'), summary = document.createElement('summary');
        summary.textContent = `${missing.length} por comprobar`; detail.append(summary, missing.join(', ')); item.append(detail);
      }
    }
    const news = review.news;
    if (!news) return;
    const messages = { complete: '3 noticias oficiales disponibles.', partial: `${news.items.length}/3 noticias reconocidas; revisar si hay más.`, 'no-archive': 'No se ha localizado un archivo inequívoco de noticias oficiales. Revisar los anuncios del festival.', unavailable: 'No se ha podido leer el archivo de noticias. No equivale a ausencia de noticias.' };
    newsStatus.textContent = messages[news.status] || 'Noticias pendientes de comprobación.';
    for (const item of news.items) {
      const href = officialLink(item.url); if (!href) continue;
      const li = document.createElement('li'), a = document.createElement('a');
      a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = item.title;
      const imageUrl = officialLink(item.image);
      if (imageUrl) { const image = document.createElement('img'); image.src = imageUrl; image.alt = ''; image.loading = 'lazy'; image.referrerPolicy = 'no-referrer'; image.addEventListener('error', () => image.remove(), { once: true }); li.append(image); }
      li.append(a); if (item.date) { const date = document.createElement('time'); date.dateTime = item.date; date.textContent = item.date; li.append(date); } newsItems.append(li);
    }
    const archive = officialLink(news.archive); if (archive) { newsArchive.href = archive; newsArchive.hidden = false; }
  }
  url.addEventListener('input', () => { checkedSource = ''; follow.hidden = true; run.hidden = true; status.textContent = ''; clearPhotoReview(); });
  catalogForm.addEventListener('submit', async event => {
    event.preventDefault();
    const requestedUrl = url.value.trim();
    query.disabled = true;
    url.disabled = true;
    follow.hidden = true;
    run.hidden = true;
    clearPhotoReview();
    status.textContent = 'Consultando cartel, novedades y fotografías. Los carteles grandes pueden tardar varios minutos.';
    try {
      const preview = await catalogRequest('preview', requestedUrl);
      if (preview.assistedSource) {
        checkedSource = '';
        const input = document.getElementById('importUrl');
        status.textContent = 'Esta fuente se revisa en el asistente de alta. ';
        const open = actionButton('Abrir asistente', () => {
          const notice = document.getElementById('transferNotice');
          notice.hidden = true;
          if (input.value !== preview.assistedSource && (selectedAdvance() || activeImportId || selectedResourceFiles().length ||
              document.getElementById('importAnnouncement').value.trim() || document.getElementById('importAftermovieUrl').value.trim())) {
            notice.hidden = false;
            notice.textContent = 'Se conserva la consulta anterior. Revisa la edición y sus recursos antes de cambiar de fuente.';
          } else input.value = preview.assistedSource;
          showIntakeMode('assistedMode');
          input.focus();
        });
        status.append(open);
        return;
      }
      const { edition, publishEnabled, spotifyPhotoReview, intakeReview, identities, quality, officialSiteReview } = preview;
      review=preview;
      checkedSource = edition.source;
      const place = [edition.venue, edition.locality, edition.region, new Intl.DisplayNames('es', { type: 'region' }).of(edition.country)].filter(Boolean);
      status.textContent = edition.reviewOnly ? 'Piloto local · Consulta completada. No se puede publicar desde esta revisión.' : publishEnabled ? 'Consulta completada. Revisa las excepciones antes del alta.' : 'Consulta completada · Vista previa local, sin publicación.';
      follow.hidden = !publishEnabled;
      renderDashboard(edition, intakeReview, spotifyPhotoReview, identities, quality, place);
      if (edition.intakeScheduleIssue) status.textContent += ' ' + edition.intakeScheduleIssue;
      renderIntakeReview(intakeReview);
      renderImportReport(intakeFields,preview.report);
      if (quality?.unavailable) appendText(intakeFields, 'Calidad de fichas: revisión no disponible. No se acredita la información.');
      else if (quality) {
        const c = quality.counts;
        const item = appendText(intakeFields, `Calidad de fichas: ${c.error} con errores, ${c.review} con advertencias, ${c.pending} solo pendientes y ${c.clear} sin alertas de este control. No equivale a verificación factual.`);
        if (quality.minimum) {
          const m = quality.minimum;
          appendText(intakeFields, `Identidades: ${m.identity}/${quality.total}; fotos/logos por ID: ${m.artwork}; géneros: ${m.genre}; enlaces musicales: ${m.music}. Biografías disponibles sin alertas: ${quality.biographies ?? 0}/${quality.total}; iniciales: ${quality.initialBiographies ?? 0}.`);
        }
        for (const [level, title] of [['error', 'Errores'], ['review', 'Revisión'], ['pending', 'Datos pendientes']]) {
          const rows = quality.results.filter(row => row.issues.some(issue => issue.severity === level));
          if (!rows.length) continue;
          const detail = document.createElement('details'), summary = document.createElement('summary'), list = document.createElement('ul');
          summary.textContent = `${title} (${rows.length} apariciones)`; detail.append(summary, list); item.append(detail);
          for (const row of rows) appendText(list, row.name + ' — ' + row.issues.filter(issue => issue.severity === level)
            .map(issue => `${fieldLabels[issue.field] ?? issue.field}: ${issue.message} (${issue.origin}${issue.protected ? ', protegido' : ''})${issue.related?.length ? ' · ' + issue.related.map(a => a.name).join(', ') : ''}`).join(' / '));
        }
      }
      if (officialSiteReview) appendText(intakeFields, `Webs oficiales: ${officialSiteReview.checked}/${officialSiteReview.eligible} consultadas, ${officialSiteReview.found} con enlaces a cuentas de artista, ${officialSiteReview.failed} no accesibles, ${officialSiteReview.deferred} pendientes.`);
      if (identities?.unavailable) appendText(intakeFields, 'Identidades: no se pudo comprobar el cartel contra el directorio. No se crean fichas por nombre.');
      else if (identities) {
        const c = identities.counts;
        appendText(intakeFields, `Identidades: ${c.linked} vinculadas, ${c['verified-spotify']} por Spotify acreditado, ${c['verified-social'] ?? 0} por red social, ${c.review} coincidencias para revisar, ${c.conflict} conflictos y ${c.new} sin ficha coincidente.`);
        const websiteAccounts = identities.results.filter(row => row.websiteEvidence);
        if (websiteAccounts.length) {
          const item = appendText(intakeFields, `${websiteAccounts.length} cuentas Spotify contrastadas con la web oficial (no implica que haya ficha vinculada):`);
          const detail = document.createElement('details'), summary = document.createElement('summary'), list = document.createElement('ul');
          summary.textContent = 'Ver cuentas y fuentes'; detail.append(summary, list); item.append(detail);
          for (const row of websiteAccounts) {
            const entry = appendText(list, `${row.name}: `);
            for (const [source, label] of [[row.websiteEvidence.website, 'Web oficial'], [row.websiteEvidence.spotifyUrl, 'Spotify']]) {
              const href = officialLink(source); if (!href) continue;
              const link = document.createElement('a'); link.href = href; link.rel = 'noopener noreferrer'; link.target = '_blank'; link.textContent = label; entry.append(link, ' ');
            }
          }
        }
        const corroborated = identities.results.filter(row => row.evidence);
        if (corroborated.length) {
          const item = appendText(intakeFields, 'Coincidencias contrastadas con fuentes independientes (sin guardar):');
          const detail = document.createElement('details'), summary = document.createElement('summary'), list = document.createElement('ul');
          summary.textContent = `${corroborated.length} identidades acreditadas`; detail.append(summary, list); item.append(detail);
          for (const row of corroborated) {
            const entry = appendText(list, `${row.name}: ${row.evidence.reason} `);
            for (const source of [row.evidence.prior, row.evidence.witness, row.evidence.extra]) {
              const href = officialLink(source); if (!href) continue;
              const link = document.createElement('a'); link.href = href; link.rel = 'noopener noreferrer'; link.target = '_blank'; link.textContent = new URL(href).hostname; entry.append(link, ' ');
            }
          }
        }
        const pending = identities.results.filter(row => row.status === 'review' || row.status === 'conflict');
        if (pending.length) {
          const item = appendText(intakeFields, 'No crear otra ficha sin resolver las coincidencias.');
          const details = document.createElement('details'), summary = document.createElement('summary'), list = document.createElement('ul');
          summary.textContent = `${pending.length} apariciones por revisar`; details.append(summary, list); item.append(details);
          for (const row of pending) {
            const entry = appendText(list, `${row.name} — ${row.status === 'conflict' ? 'conflicto' : 'posible duplicado'}. `);
            for (const candidate of row.candidates) {
              entry.append(`${candidate.name}${candidate.country ? ' (' + candidate.country + ')' : ''}: `);
              for (const source of candidate.sources) {
                const href = officialLink(source.url); if (!href) continue;
                const link = document.createElement('a'); link.href = href; link.rel = 'noopener noreferrer'; link.target = '_blank'; link.textContent = new URL(href).hostname; entry.append(link, ' ');
              }
            }
          }
        }
      }
      if (spotifyPhotoReview?.unavailable) status.textContent += ' No se pudo comprobar el cartel para Spotify; el alta sigue disponible.';
      else if (spotifyPhotoReview) {
        const { total, counts, searchCounts = {} } = spotifyPhotoReview;
        if (spotifyPhotoReview.notConfigured) status.textContent += ' Alta sin API de Spotify.';
        const coverage = spotifyPhotoReview.coverage;
        if (coverage) photoCoverage.textContent = `${coverage.current}/${coverage.total} con foto guardada o promocional · ${coverage.accreditedNew} nuevas por ID acreditado · ${coverage.candidateNew} candidatas únicas · ${coverage.counts.ambiguous} ambiguas · ${coverage.counts.missing} sin foto acreditada.`;
        appendText(intakeFields, `Consultas Spotify: ${spotifyPhotoReview.requests} nuevas, ${spotifyPhotoReview.reused ?? 0} reutilizadas.`);
        if (spotifyPhotoReview.stopped) status.textContent += ' Spotify · ' + (spotifyErrors[spotifyPhotoReview.failure] || spotifyErrors.api_error) + '. Puedes continuar con las demás fuentes.';
        appendText(intakeFields, `Fotos Spotify: ${counts.spotify ?? 0}/${total} propuestas; ${counts.protected ?? 0} protegidas; ${counts['needs-identity'] ?? 0} sin ID acreditado; ${counts.deferred ?? 0} pendientes de otro lote; ${(counts.unavailable ?? 0) + (counts['no-photo'] ?? 0) + (counts['identity-conflict'] ?? 0)} excepciones. No se han publicado.`);
        appendText(intakeFields, `Búsqueda por nombre y variantes: ${searchCounts['candidate-photo'] ?? 0} candidatas únicas con foto, ${searchCounts.ambiguous ?? 0} apariciones ambiguas, ${searchCounts['no-match'] ?? 0} sin perfil localizado, ${searchCounts['no-photo'] ?? 0} sin foto y ${(searchCounts.deferred ?? 0) + (searchCounts.unavailable ?? 0)} pendientes. Las candidatas no acreditan identidad.`);
        intakeReviewPanel.hidden = false;
      const labels = { saved: 'Foto guardada en la ficha', spotify: 'Foto por ID acreditado', protected: 'Protegida en Studio', 'needs-identity': 'Identidad por verificar', deferred: 'Consulta pendiente', unavailable: 'Spotify no disponible', 'no-photo': 'Sin foto válida', 'identity-conflict': 'Conflicto de identidad' };
        const searchLabels = { 'candidate-photo': 'Candidata única', ambiguous: 'Varias coincidencias', 'no-photo': 'Coincidencia sin foto', 'no-match': 'Sin perfil localizado', deferred: 'Búsqueda pendiente', unavailable: 'Búsqueda no disponible' };
        const spotifyImage = value => { const src = officialLink(value); return src && /(^|\.)(scdn\.co|spotifycdn\.com)$/.test(new URL(src).hostname) ? src : ''; };
        const photoOwners = new Map();
        for (const result of spotifyPhotoReview.results) for (const link of new Set([result.spotifyUrl, ...(result.candidates ?? []).map(c => c.spotifyUrl)].filter(validSpotify))) photoOwners.set(link, (photoOwners.get(link) ?? 0) + 1);
        const identityRows = new Map((identities?.results ?? []).map(row => [appearanceKey(row), row]));
        const qualityRows = new Map((quality?.results ?? []).map(row => [appearanceKey(row), row]));
        for (const result of spotifyPhotoReview.results) {
          const item = document.createElement('li');
          item.className = 'studio-band';
          item.dataset.category = result.category ?? 'pending';
          item.dataset.name = result.name;
          const key = appearanceKey(result); photoCards.set(key, item); item._photoResult = result; item._edition = edition;
          const photos = document.createElement('div'), body = document.createElement('div'), title = document.createElement('h4'), chip = document.createElement('span');
          photos.className = 'studio-band-photos'; body.className = 'studio-band-body'; title.textContent = result.name.toUpperCase();
          chip.className = 'studio-chip'; chip.textContent = result.searchState ? searchLabels[result.searchState] : labels[result.status] ?? 'Pendiente';
          body.append(title, chip);
          const bio = qualityRows.get(key)?.biography;
          if (qualityRows.has(key)) {
            const detail = document.createElement('details'), summary = document.createElement('summary');
            summary.textContent = bio ? (bio.initial ? 'BIO · inicial' : 'BIO · disponible') : 'BIO · pendiente'; detail.append(summary);
            if (bio) {
              const p = document.createElement('p'); p.textContent = bio.text; detail.append(p);
              const source = makeLink(bio.source, bio.sourceType || 'Fuente de la biografía');
              if (source) detail.append(source); else { const p = document.createElement('p'); p.textContent = bio.source; detail.append(p); }
            } else { const p = document.createElement('p'); p.textContent = 'Sin biografía suficiente o con alertas de calidad.'; detail.append(p); }
            body.append(detail);
          }
          if (result.suppliedAccount) { const social = makeLink(result.instagramUrl, 'Instagram · aportado por el usuario'); if (social) body.append(social); }
          const match = identityRows.get(key);
          item.dataset.identityPending = ['review', 'conflict'].includes(match?.status) ? 'yes' : 'no';
          if (item.dataset.identityPending === 'yes') {
            const info = document.createElement('div'); info.className = 'studio-identity-control';
            info.append(actionButton(match.status === 'conflict' ? 'Comprobar conflicto' : 'Comprobar y completar ficha', () => openIdentityCompare(match, edition, result))); body.append(info);
          }
          const links = result.spotifyUrl ? [{name: 'Ver en Spotify', spotifyUrl: result.spotifyUrl, thumbnailUrl: result.thumbnailUrl, imageUrl: result.imageUrl}] : result.candidates ?? [];
          const fallback = officialLink(result.fallbackPhoto || (result.status === 'protected' ? result.preferredPhoto : ''));
          const originLabel = {festival:'Foto del festival',band:'Foto oficial de la banda',saved:'Foto guardada en la ficha'}[result.photoOrigin?.kind];
          const placeholder = text => { const el = document.createElement('div'); el.className = 'studio-photo-placeholder'; el.textContent = text; return el; };
          const qualityConflict = qualityRows.get(key)?.issues.some(i => i.severity === 'error' && ['spotifyUrl', 'imageUrl'].includes(i.field) && (i.protected || i.code==='shared-spotify')); 
          const blocked = ['protected', 'identity-conflict'].includes(result.status) || match?.status === 'conflict' || qualityConflict;
          const protectedArtistId = result.status==='protected' && ['linked','verified-spotify','verified-social'].includes(match?.status) && !qualityRows.get(key)?.issues.some(i=>i.severity==='error' && i.field==='spotifyUrl') ? match.artistId : undefined;
          const manualAllowed = !blocked || !!protectedArtistId;
          const isAmbiguous = result.searchState === 'ambiguous';
          let fallbackAvailable = !!fallback, fallbackHolder, selection, rejected = false;
          const options = [];
          let manualHolder, manualSequence=0;
          const prepare = actionButton(protectedArtistId ? 'Revisar cambio de foto' : match?.status==='new' ? 'Preparar alta de banda' : 'Revisar actualización de ficha', () => {
            if(!selection || (blocked && !(protectedArtistId && selection.manual))) return;
            if(protectedArtistId && selection.manual) {
              document.dispatchEvent(new CustomEvent('agendafest:open-artist-intake',{detail:{id:protectedArtistId,name:result.name,url:result.url,evidence:'Sustitución manual de una foto protegida; se conserva el bloqueo',draft:{imageUrl:selection.imageUrl},selectedPhoto:true,replaceProtectedPhoto:true}})); return;
            }
            const decision=identityDecisions.get(key);
            if (match?.status==='review' && (!decision || !decision.saved)) { if(item.dataset.identityRejected==='yes') clearIdentityDecision(match); openIdentityCompare(match,edition,result); return; }
            const roster=edition.lineupWatch?.artists ?? edition.posterLineup?.artists ?? [], appearance=roster.find(a=>a.name===result.name && (a.url??edition.posterLineup?.source)===result.url);
            const id=item._savedArtistId || decision?.artistId || match?.artistId || (match?.status==='new'?'new':undefined);
            if(!id) return;
            const profile=appearance?.profile ?? {}, bio=qualityRows.get(key)?.biography;
            const draft={ displayName:result.name.toUpperCase(), country:profile.country, genre:profile.genre, officialWebsite:profile.officialWebsite,
              description:bio?.text, ...result.socialProfiles, ...(selection.spotifyUrl&&{spotifyUrl:selection.spotifyUrl}), imageUrl:selection.imageUrl||selection.thumbnailUrl };
            document.dispatchEvent(new CustomEvent('agendafest:open-artist-intake',{detail:{id,name:result.name,url:result.url,evidence:decision?.evidence||'Perfil Spotify seleccionado en Studio y aparición oficial',draft,selectedPhoto:true}}));
          });
          prepare.className='studio-photo-save'; prepare.hidden=true; body.append(prepare);
          const change = actionButton('Cambiar elección', () => {
            selection = undefined; rejected = !isAmbiguous; photoDecisions.delete(key);
            const decision = identityDecisions.get(key); if (decision && !decision.saved && match) clearIdentityDecision(match);
            refreshPhoto(); filterPhotoRows();
          }); change.className='studio-photo-change'; change.hidden = true;
          body.append(change);
          const resolver=document.createElement('div'); resolver.className='studio-photo-resolver'; resolver.hidden=true;
          const resolverStatus=document.createElement('p');resolverStatus.setAttribute('role','status');
          const spotifyInput=document.createElement('input');spotifyInput.type='url';spotifyInput.placeholder='URL de artista Spotify';spotifyInput.setAttribute('aria-label','URL de artista Spotify');
          const imageInput=document.createElement('input');imageInput.type='url';imageInput.placeholder='URL directa de una foto de la banda';imageInput.setAttribute('aria-label','URL directa de la foto');
          const preview=document.createElement('div');preview.className='studio-photo-manual-preview';
          const propose=(candidate,requireLoad)=>{preview.replaceChildren();const image=document.createElement('img');image.src=candidate.thumbnailUrl||candidate.imageUrl;image.alt='Foto propuesta de '+result.name;image.referrerPolicy='no-referrer';const label=document.createElement('p');label.textContent=candidate.name||result.name;
            const accept=actionButton('Usar esta foto',()=>{if(!manualAllowed||accept.disabled)return;selection={...candidate,kind:'chosen',manual:true};rejected=false;manualHolder?.remove();manualHolder=document.createElement('div');manualHolder.className='studio-photo';const selected=document.createElement('img');selected.src=candidate.imageUrl;selected.alt='Foto elegida de '+result.name;selected.referrerPolicy='no-referrer';selected.addEventListener('error',()=>{if(selection?.manual&&selection.imageUrl===candidate.imageUrl){selection=undefined;rejected=true;refreshPhoto();filterPhotoRows();}},{once:true});manualHolder.append(selected);photos.append(manualHolder);resolver.hidden=true;refreshPhoto();filterPhotoRows();});
            accept.disabled=requireLoad; image.addEventListener('load',()=>{accept.disabled=false;},{once:true});image.addEventListener('error',()=>{accept.disabled=true;resolverStatus.textContent='La imagen no es accesible. Comprueba el enlace.';},{once:true});preview.append(image,label);if(candidate.spotifyUrl)preview.append(makeLink(candidate.spotifyUrl,'Ver perfil Spotify'));preview.append(accept);};
          const lookup=actionButton('Consultar perfil Spotify',async()=>{const sequence=++manualSequence;preview.replaceChildren();lookup.disabled=true;resolverStatus.textContent='Consultando perfil…';try{const response=await fetch('/api/catalog/spotify-artist',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:spotifyInput.value.trim(),reviewId:review.reviewId,name:result.name,source:result.url})});const data=await response.json();if(sequence!==manualSequence)return;if(!response.ok)throw new Error(data.error||'No se pudo consultar Spotify.');if(protectedArtistId){const prior=await fetch('/api/artists/'+encodeURIComponent(protectedArtistId));const record=await prior.json();if(sequence!==manualSequence)return;const expected=record.artist?.verifiedSpotify?'https://open.spotify.com/artist/'+record.artist.verifiedSpotify:record.artist?.fields?.spotifyUrl;if(!prior.ok||record.artist?.id!==protectedArtistId||!validSpotify(expected)||expected!==data.spotifyUrl)throw new Error('El perfil no coincide con el Spotify acreditado de esta ficha. Puedes aportar una foto directa.');}if(!data.imageUrl){resolverStatus.textContent='Perfil localizado, pero no tiene foto. Puedes aportar una foto directa.';return;}if((photoOwners.get(data.spotifyUrl)??0)>1||((photoOwners.get(data.spotifyUrl)??0)>0&&!links.some(c=>c.spotifyUrl===data.spotifyUrl))||[...photoDecisions].some(([other,c])=>other!==key&&c.spotifyUrl===data.spotifyUrl)){resolverStatus.textContent='Ese perfil ya aparece en otra banda del cartel.';return;}resolverStatus.textContent=data.check?evidenceLabel(data.check):'Comprueba que se trata de la banda correcta.';if(data.check?.conflict)return;propose(data,false);}catch(error){if(sequence===manualSequence)resolverStatus.textContent=error.message;}finally{lookup.disabled=false;}});
          const manual=actionButton('Previsualizar foto directa',()=>{manualSequence++;preview.replaceChildren();const url=officialLink(imageInput.value.trim());if(!url){resolverStatus.textContent='Introduce una URL HTTPS válida de la foto.';return;}resolverStatus.textContent='Comprueba que la imagen corresponde a la banda.';propose({name:result.name,imageUrl:url,thumbnailUrl:url},true);});
          resolver.append(spotifyInput,lookup,imageInput,manual,resolverStatus,preview);body.append(resolver);
          const resolve=actionButton(protectedArtistId?'Sustituir foto protegida':'Aportar foto o perfil Spotify',()=>{resolver.hidden=false;spotifyInput.focus();});body.append(resolve);
          if(manualAllowed)cardReview(); else if(match?.status==='review'||match?.status==='conflict')item._reviewPhoto=()=>openIdentityCompare(match,edition,result);
          function cardReview(){ item._reviewPhoto=()=>{resolver.hidden=false;spotifyInput.focus();}; }
          function refreshPhoto() {
            const accepted = !!selection || fallbackAvailable;
            const shared = !selection && options.length && options.every(option => photoOwners.get(option.candidate.spotifyUrl) > 1);
            const failed = options.some(option => option.failed);
            const issue = blocked ? (result.status === 'protected' ? 'Foto protegida' : 'Conflicto de identidad o foto') :
              shared ? 'ID compartido: comprobar perfil' : isAmbiguous && !selection ? 'Elige el perfil correcto' : rejected ? 'Foto descartada en esta revisión' : !accepted ? (failed ? 'Imagen no accesible' : searchLabels[result.searchState] ?? labels[result.status] ?? 'Sin foto disponible') : '';
            const pending = !!(blocked && !(result.status === 'protected' && (fallbackAvailable || (protectedArtistId && selection?.manual))) || isAmbiguous && !selection || rejected || !accepted);
            item.dataset.photoDecision = selection?.kind ?? (fallbackAvailable ? 'fallback' : 'none');
            item.dataset.savePending = (selection?.kind === 'chosen' && !item._photoSaved) || (identityDecisions.has(key) && !identityDecisions.get(key).saved) ? 'yes' : 'no';
            item.dataset.photoAccepted = accepted && !(blocked && result.status !== 'protected') ? 'yes' : 'no';
            item.dataset.photoPending = pending ? 'yes' : 'no'; item.dataset.photoIssue = issue || 'Por comprobar';
            chip.textContent = blocked && !(protectedArtistId && selection?.manual) ? issue : selection?.kind === 'chosen' ? (selection.spotifyUrl?'Foto elegida · Spotify':'Foto elegida') : selection?.kind === 'auto' ? 'Foto de Spotify validada' : selection?.kind === 'accredited' ? 'Foto por ID acreditado' :
              pending ? issue : originLabel ? originLabel : result.status==='saved' ? 'Foto guardada en la ficha' : 'Foto alternativa disponible';
            chip.dataset.state = blocked && result.status !== 'protected' ? 'conflict' : !pending ? 'checked' : 'pending';
            if (fallbackHolder) fallbackHolder.hidden = !!selection;
            for (const option of options) {
              option.holder.hidden = !!selection && (selection.manual || selection.spotifyUrl !== option.candidate.spotifyUrl);
              if (option.button) option.button.hidden = !!selection;
            }
            if(manualHolder)manualHolder.hidden=!selection?.manual; resolve.hidden=!manualAllowed||(!protectedArtistId&&!pending&&(!fallbackAvailable||!!selection)); if(!pending)resolver.hidden=true;
            change.hidden = !selection || selection.kind === 'accredited' || item._photoSaved;
            change.textContent = selection?.kind === 'auto' ? 'No corresponde' : 'Cambiar elección';
            prepare.hidden=!selection || (blocked && !(protectedArtistId && selection.manual)) || !match || (match.status==='review' && !identityDecisions.get(key)?.saved); prepare.disabled=!!item._photoSaved;
            if (selection) photoDecisions.set(key, { spotifyUrl: selection.spotifyUrl, thumbnailUrl: selection.thumbnailUrl, imageUrl: selection.imageUrl, genres:selection.genres, kind: selection.kind }); else photoDecisions.delete(key);
          }
          if (fallback) {
            const holder = document.createElement('div'); holder.className = 'studio-photo'; fallbackHolder = holder;
            const img = document.createElement('img'); img.src = fallback; img.alt = `Foto alternativa de ${result.name}`; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
            const caption = document.createElement('span'); caption.className = 'studio-photo-link'; caption.textContent = originLabel ? originLabel : result.status === 'protected' ? 'Foto protegida' : result.status==='saved' ? 'Foto guardada en la ficha' : 'Foto alternativa';
            const source = officialLink(result.photoOrigin?.source);
            if(source) caption.append(' · ',makeLink(source,'Fuente'));
            if(result.photoOrigin?.credit) caption.append(' · ', result.photoOrigin.credit);
            img.addEventListener('error', () => { fallbackAvailable = false; img.replaceWith(placeholder('Foto alternativa no accesible')); refreshPhoto(); filterPhotoRows(); }, { once: true }); holder.append(img, caption); photos.append(holder);
          }
          for (const candidate of links) {
            if (!validSpotify(candidate.spotifyUrl)) continue;
            const link = makeLink(candidate.spotifyUrl, ''), caption = document.createElement('span');
            caption.className = 'studio-photo-link'; caption.textContent = result.spotifyUrl ? `Ver en Spotify${result.genres?.length ? ' · ' + result.genres.join(', ') : ''}` : `${candidate.name} · Spotify${candidate.nameVariant ? ' · Variante del nombre' : ''}${candidate.existingVerifiedArtistId ? ' · ID previo' : ''}${candidate.genres?.length ? ' · ' + candidate.genres.join(', ') : ''}`;
            const check=candidate.check || result.check;
            if (check) caption.textContent+=' · '+evidenceLabel(check);
            const src = spotifyImage(candidate.thumbnailUrl);
            if (!src && fallback && result.spotifyUrl) { link.append(caption); body.append(link); continue; }
            const holder = document.createElement('div'); holder.className = 'studio-photo-option'; holder.append(link);
            const eligible = !!src && !candidate.check?.conflict && !blocked && (result.status === 'spotify' || (photoOwners.get(candidate.spotifyUrl) === 1 && candidate.hasPhoto));
            const option = { holder, candidate, eligible }; options.push(option);
            if (src) {
              const image = document.createElement('img'); image.alt = `Foto de ${result.name} en Spotify`;
              image.loading = 'lazy'; image.referrerPolicy = 'no-referrer'; image.src = src;
              image.addEventListener('error', () => {
                option.eligible = false; option.failed = true; image.replaceWith(placeholder('Imagen no accesible')); if (option.button) option.button.disabled = true;
                if (selection?.spotifyUrl === candidate.spotifyUrl) selection = undefined;
                refreshPhoto(); filterPhotoRows();
              }, { once: true });
              link.append(image);
            } else link.append(placeholder('Sin miniatura'));
            link.append(caption); photos.append(holder);
            if (eligible && (result.status === 'needs-identity' || result.photoReviewed)) {
              option.button = actionButton(isAmbiguous ? 'Elegir esta foto' : 'Aceptar foto Spotify', () => {
                if (!option.eligible || selection) return;
                selection = { ...candidate, kind: 'chosen' }; rejected = false;
                const decision = identityDecisions.get(key); if (decision && !decision.saved && match) clearIdentityDecision(match);
                refreshPhoto(); filterPhotoRows();
              });
              holder.append(option.button);
            }
          }
          if (!photos.children.length) photos.append(placeholder('Sin fotografía disponible'));
          if (!fallback && !result.photoReviewed && options.length === 1 && options[0].eligible && (result.status === 'spotify' || (result.searchState === 'candidate-photo' && options[0].candidate.check?.accepted))) selection = { ...options[0].candidate, kind: result.status === 'spotify' ? 'accredited' : 'auto' };
          refreshPhoto();
          item.append(photos, body);
          photoResults.append(item);
        }
        photoReview.hidden = !spotifyPhotoReview.results.length;
        filterPhotoRows();
      }
      if(review.reviewId){
        status.textContent=review.localDraft?'Consulta completada. Ya tienes una edición guardada en Studio.':'Consulta completada. Aún no se ha guardado la edición.';
        if(edition.intakeScheduleIssue)status.textContent+=' '+edition.intakeScheduleIssue;
        if(spotifyPhotoReview?.stopped)status.textContent+=' Spotify ha interrumpido la consulta.';
        localSummary([...photoResults.children]);
      } else if(edition.reviewOnly) {
        status.textContent+=' Reinicia el servidor de Studio para habilitar el guardado conjunto.';
      }
    } catch (error) { checkedSource = ''; follow.hidden = true; clearPhotoReview(); status.textContent = error.message; }
    finally { query.disabled = false; url.disabled = false; }
  });
  follow.addEventListener('click', async () => {
    if (!checkedSource) return;
    follow.disabled = true;
    query.disabled = true;
    url.disabled = true;
    try {
      const { runUrl } = await catalogRequest('follow', checkedSource);
      status.textContent = 'Alta enviada. Aparecerá en AgendaFest solo cuando GitHub pueda verificar la fuente.';
      run.href = runUrl;
      run.hidden = false;
      follow.hidden = true;
    } catch (error) { status.textContent = error.message; }
    finally { follow.disabled = false; query.disabled = false; url.disabled = false; }
  });
}

// Fetch initial server status and configs
async function loadStatus() {
  try {
    const res = await fetch('/api/status');
    if (!res.ok) {
      if (res.status === 401) {
        document.body.innerHTML = `
          <div style="background:#0d0d0f; color:#f3f4f6; font-family:sans-serif; text-align:center; padding:100px;">
            <h1>🤘 Acceso Restringido</h1>
            <p>Tu sesión ha expirado o no es válida.</p>
            <p style="color:#9ca3af;">Por favor, reinicia el servidor local y usa el enlace de inicio generado en la consola.</p>
          </div>
        `;
      }
      return;
    }
    const data = await res.json();
    document.getElementById('modelName').textContent = data.aiProvider === 'mock'
      ? `${data.aiProvider} (Mock Mode)`
      : `${data.aiProvider} (${data.modelConfig?.model || 'modelo configurado'})`;
    const spotifyBadge = document.getElementById('spotifyConfigStatus');
    const youtubeBadge = document.getElementById('youtubeConfigStatus');
    spotifyBadge.textContent = data.spotifyConfigured ? 'Credenciales presentes · acceso sin comprobar' : 'API inactiva · opcional';
    spotifyBadge.className = 'status-badge';
    youtubeBadge.textContent = data.youtubeConfigured ? 'Configurada' : 'No configurada';
    youtubeBadge.className = `status-badge ${data.youtubeConfigured ? 'status-online' : 'status-warning'}`;

    // Check if publication is enabled
    const configRes = await fetch('/api/publish/config');
    if (configRes.ok) {
      const configData = await configRes.json();
      const publishEnabled = configData.publishEnabled;
      const banner = document.getElementById('realPublishStatus');
      if (banner) {
        if (!publishEnabled) {
          banner.style.display = 'block';
        } else {
          banner.style.display = 'none';
        }
      }
    }
  } catch (err) {
    console.error('Error al cargar estado:', err);
  }
}

// Check local Git status and decide if V3 deployment is enabled
async function checkGit() {
  try {
    const res = await fetch('/api/check-git');
    if (!res.ok) return;
    const data = await res.json();
    
    const statusBadge = document.getElementById('gitStatusBadge');
    const publishBadge = document.getElementById('gitPublishBadge');
    
    if (data.isClean) {
      statusBadge.textContent = 'Limpio';
      statusBadge.className = 'status-badge status-online';
      publishBadge.textContent = 'Habilitada (Repositorio limpio)';
      publishBadge.className = 'status-badge status-online';
    } else {
      statusBadge.textContent = 'Con cambios pendientes';
      statusBadge.className = 'status-badge status-warning';
      publishBadge.textContent = 'Deshabilitada (Git Sucio)';
      publishBadge.className = 'status-badge status-warning';
    }
  } catch (err) {
    console.error('Error al comprobar git:', err);
  }
}

async function logout() {
  try {
    await fetch('/api/logout', { method: 'POST' });
    window.location.reload();
  } catch (err) {
    console.error(err);
  }
}

let activeImportId = null;
let statusPollInterval = null;

function selectedResourceFiles() {
  const single = (id, type) => {
    const file = document.getElementById(id)?.files?.[0];
    return file ? [{ type, file }] : [];
  };
  const schedules = [...(document.getElementById('resourceHorarios')?.files || [])]
    .map(file => ({ type: 'horario', file }));
  return [
    ...single('resourceCartel', 'cartel'),
    ...single('resourceLogo', 'logo'),
    ...single('resourceMapa', 'mapa'),
    ...schedules
  ];
}

// Keep a collapsed manual section honest: selected files/URL remain visible in
// its summary, and the same existing validation/upload path still applies.
function updateManualResourceCount() {
  const count = selectedResourceFiles().length + Number(!!document.getElementById('importAnnouncement')?.value.trim()) + Number(!!document.getElementById('importAftermovieUrl')?.value.trim());
  const summary = document.getElementById('importManualResourceCount');
  if (summary) summary.textContent = count ? ` · ${count} seleccionado${count === 1 ? '' : 's'}` : '';
}
document.getElementById('importAnnouncement')?.addEventListener('input', updateManualResourceCount);
document.getElementById('importManualResources')?.addEventListener('change', updateManualResourceCount);
document.getElementById('importAftermovieUrl')?.addEventListener('input', updateManualResourceCount);

function validateSelectedResources(resources) {
  const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (resources.filter(resource => resource.type === 'horario').length > 6) {
    throw new Error('Solo se permiten 6 imágenes de horarios.');
  }
  let scheduleBytes = 0;
  for (const { type, file } of resources) {
    if (!allowed.has(file.type)) throw new Error(`${file.name}: formato no permitido.`);
    if (!file.size) throw new Error(`${file.name}: el archivo está vacío.`);
    if (file.size > 8 * 1024 * 1024) throw new Error(`${file.name}: supera el máximo de 8 MB.`);
    if (type === 'horario') scheduleBytes += file.size;
  }
  if (scheduleBytes > 12 * 1024 * 1024) throw new Error('Los horarios superan el máximo conjunto de 12 MB.');
}

// Preserve the original file on disk. Never resample OCR inputs, maps or transparent logos.
async function optimizePoster(file, type) {
  if (type !== 'cartel' || file.type !== 'image/jpeg' || file.size < 350000 ||
      typeof createImageBitmap !== 'function') return file;
  let image;
  try {
    image = await createImageBitmap(file);
    const scale = Math.min(1, 3200 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (blob?.type === file.type && blob.size > 0 && blob.size < file.size * 0.9) {
      return new File([blob], file.name, {type:file.type});
    }
  } catch { /* use the validated source if encoding is unavailable */ }
  finally { image?.close(); }
  return file;
}

async function uploadSelectedResources(importId, resources, logsDiv) {
  validateSelectedResources(resources);
  for (const { type, file: original } of resources) {
    const file = await optimizePoster(original, type);
    if (file !== original) logsDiv.textContent += 'Cartel optimizado · ' + Math.round(original.size/1000) + ' → ' + Math.round(file.size/1000) + ' KB\n';
    logsDiv.textContent += `Adjuntando ${type}: ${file.name}…\n`;
    const response = await fetch(`/api/import/resources?importId=${encodeURIComponent(importId)}&type=${encodeURIComponent(type)}`, {
      method: 'POST',
      headers: {
        'Content-Type': file.type,
        'X-File-Name': encodeURIComponent(file.name)
      },
      body: file
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `No se pudo adjuntar ${file.name}.`);
  }
}

async function cancelActiveImportQuietly() {
  if (!activeImportId) return;
  try {
    await fetch('/api/import/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ importId: activeImportId })
    });
  } catch {}
}

function renderCompletionStatus(missingFields, completeLabel) {
  if (missingFields.length === 0) {
    return `<span class="completion-status completion-status--complete">${escapeHtml(completeLabel)}</span>`;
  }

  return `
    <span class="completion-status completion-status--pending">Faltan:</span>
    <span class="missing-fields">${missingFields.map(escapeHtml).join(', ')}</span>
  `;
}

function renderMetadataSources(item, hasSocial) {
  const sources = [];
  if (item.youtubeUrl) sources.push(`Vídeo: ${item.youtubeSource || 'verificado'}`);
  else if (item.youtubeStatus === 'not_configured') sources.push('Vídeo: YouTube API no configurada');
  else if (item.youtubeStatus === 'not_found') sources.push('Vídeo: no encontrado');
  else if (item.youtubeStatus === 'api_error') sources.push('Vídeo: error temporal');
  else if (item.youtubeStatus === 'pending') sources.push('Vídeo pendiente de acreditar el canal');
  if (hasSocial) sources.push(`RRSS: ${item.socialSource || 'verificada'}`);
  return sources.length
    ? `<span class="metadata-sources">${sources.map(escapeHtml).join(' · ')}</span>`
    : '';
}

async function startImport(manual = false) {
  if (advanceDirty && !confirm('¿Descartar los cambios de revisión sin guardar?')) return;
  const draft = selectedAdvance();
  if (activeImportId && document.getElementById('importReview').style.display === 'block') await cancelActiveImportQuietly();
  activeImportId = null;
  advanceDirty = false;
  if (statusPollInterval) clearInterval(statusPollInterval);
  const url = document.getElementById('importUrl').value;
  const aftermovieUrl = document.getElementById('importAftermovieUrl').value.trim();
  advanceList.dataset.opened = draft?.id || '';
  const selectedResources = selectedResourceFiles();
  const progressDiv = document.getElementById('importProgress');
  const logsDiv = document.getElementById('importLogs');
  const stateSpan = document.getElementById('importState');
  const reviewDiv = document.getElementById('importReview');

  progressDiv.style.display = 'block';
  reviewDiv.style.display = 'none';
  logsDiv.textContent = 'Inicializando transacción...\n';
  stateSpan.textContent = 'CREADA';

  try {
    // 1. Init Import
    const initRes = await fetch('/api/import/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, aftermovieUrl, announcement: document.getElementById('importAnnouncement').value.trim() })
    });
    const initData = await initRes.json();
    
    if (!initRes.ok) {
      logsDiv.textContent += `Error al inicializar: ${initData.error}\n`;
      stateSpan.textContent = 'FALLIDA';
      return;
    }

    activeImportId = initData.importId;
    logsDiv.textContent += `ID Transacción: ${activeImportId}\n`;

    // 2. Upload resources while the transaction is still temporary.
    await uploadSelectedResources(activeImportId, selectedResources, logsDiv);
    logsDiv.textContent += `Recursos validados: ${selectedResources.length}. Enviando cola de extracción...\n`;

    // 3. Process
    const processRes = await fetch('/api/import/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ importId: activeImportId, manual, draft })
    });
    const processData = await processRes.json();

    if (!processRes.ok) {
      logsDiv.textContent += `Error al procesar: ${processData.error}\n`;
      stateSpan.textContent = 'FALLIDA';
      return;
    }

    stateSpan.textContent = 'EXTRAYENDO';

    // 4. Poll status
    if (statusPollInterval) clearInterval(statusPollInterval);
    statusPollInterval = setInterval(pollImportStatus, 1000);

  } catch (err) {
    logsDiv.textContent += `Error de comunicación: ${err.message}\n`;
    stateSpan.textContent = 'FALLIDA';
    await cancelActiveImportQuietly();
    activeImportId = null;
  }
}

async function pollImportStatus() {
  if (!activeImportId) return;

  const logsDiv = document.getElementById('importLogs');
  const stateSpan = document.getElementById('importState');
  const reviewDiv = document.getElementById('importReview');

  try {
    const requested = activeImportId;
    const res = await fetch(`/api/import/status/${requested}`);
    if (!res.ok) return;
    const data = await res.json();

    if (requested !== activeImportId || !statusPollInterval) return;
    stateSpan.textContent = data.state;
    logsDiv.textContent = data.logs.join('\n');
    // Scroll logs to bottom
    logsDiv.scrollTop = logsDiv.scrollHeight;

    if (data.state === 'PENDIENTE_REVISION') {
      clearInterval(statusPollInterval);
      statusPollInterval = null;
      showAdvance(data.result, data.resources || []);
      reviewDiv.style.display = 'block';
    } else if (data.state === 'FALLIDA') {
      clearInterval(statusPollInterval);
      logsDiv.textContent += `\n\nERROR CRÍTICO: ${data.error}`;
    }
  } catch (err) {
    console.error('Error al consultar estado:', err);
  }
}

function renderReviewTable(result, resources = []) {
  const tbody = document.getElementById('lineupTableBody');
  const approveButton = document.getElementById('btnApproveImport');
  const editionSummary = document.getElementById('editionSummary');
  const resourceSummary = document.getElementById('resourceSummary');
  tbody.innerHTML = '';
  approveButton.disabled = true;

  const edition = result && result.edition;
  if (edition) {
    const aftermovieSummary = edition.aftermovieUrl ? ` · Aftermovie: ${edition.aftermovieUrl}` : '';
    editionSummary.textContent = `${edition.name || 'Nueva edición'} · ${edition.startDate || 'Inicio pendiente'} → ${edition.endDate || 'Fin pendiente'} · ${edition.location || 'Localidad pendiente'}${aftermovieSummary}`;
  } else {
    editionSummary.textContent = 'Faltan los datos obligatorios de la edición.';
  }
  if (resources.length) {
    const labels = { cartel: 'Cartel', logo: 'Logo', mapa: 'Mapa', horario: 'Horario' };
    resourceSummary.innerHTML = `<strong>Recursos adjuntos:</strong> ${resources.map(resource =>
      `${escapeHtml(labels[resource.type] || resource.type)}: ${escapeHtml(resource.originalName)} → ${escapeHtml(resource.plannedName || 'pendiente')}`
    ).join(' · ')}`;
  } else {
    resourceSummary.innerHTML = '<strong>Recursos adjuntos:</strong> ninguno.';
  }

  reviewLineup = result?.lineup || [];
  if (!reviewLineup.length || !edition) {
    renderExcelComparison(null);
    validateReviewRows();
    tbody.innerHTML = '<tr><td colspan="14" style="text-align:center; padding:15px;">No se detectaron actuaciones.</td></tr>';
    return;
  }

  reviewLineup = result.lineup;
  result.lineup.forEach((item, index) => {
    const tr = document.createElement('tr');
    tr.style.borderBottom = '1px solid var(--border-color)';
    

    tr.dataset.index = String(index);
    const bioWordCount = String(item.bio || '').trim().split(/\s+/).filter(Boolean).length;
    const basicMissing = [
      !item.country && 'país',
      !item.genre && 'género',
      !item.bio ? 'bio' : false
    ].filter(Boolean);
    const basicComplete = basicMissing.length === 0;
    const hasSocial = Boolean(item.instagramUrl || item.facebookUrl || item.xUrl || item.tiktokUrl);
    const contentMissing = [!item.youtubeUrl && 'vídeo', !item.imageUrl && 'imagen', !hasSocial && 'RRSS'].filter(Boolean);
    const contentComplete = contentMissing.length === 0;
    const spotifyStates = {
      found: ['Encontrado', '#10b981'],
      not_found: ['No encontrado', '#eab308'],
      verified: ['Acreditado en el directorio', '#10b981'],
      not_configured: ['API inactiva · opcional', '#9ca3af'],
      deferred: ['Consulta omitida', '#9ca3af'],
      ...Object.fromEntries(Object.entries(spotifyErrors).map(([code, label]) => [code, [label, '#eab308']]))
    };
    const spotifyState = spotifyStates[item.spotifyStatus] || [item.spotifyId ? 'Encontrado' : 'Sin comprobar', '#9ca3af'];
    tr.innerHTML = `
      <td style="padding: 8px;" contenteditable="true" data-field="artistName">${escapeHtml(item.artistName)}</td>
      <td style="padding: 8px;" contenteditable="true" data-field="day">${escapeHtml(item.day)}</td>
      <td style="padding: 8px;" contenteditable="true" data-field="stage">${escapeHtml(item.stage)}</td>
      <td style="padding: 8px;" contenteditable="true" data-field="startTime">${escapeHtml(item.startTime)}</td>
      <td style="padding: 8px;" contenteditable="true" data-field="endTime">${escapeHtml(item.endTime)}</td>
      <td style="padding: 8px; font-family: monospace;" contenteditable="true" data-field="spotifyId">${escapeHtml(item.spotifyId || '')}</td>
      <td style="padding: 8px; color:${spotifyState[1]};">${spotifyState[0]}</td>
      <td style="padding: 8px;" contenteditable="true" data-field="country">${escapeHtml(item.country || '')}</td>
      <td style="padding: 8px;" contenteditable="true" data-field="genre">${escapeHtml(item.genre || '')}</td>
      <td class="completion-cell" title="${basicComplete ? 'País, género y bio disponibles' : `Faltan: ${basicMissing.join(', ')}`}">${renderCompletionStatus(basicMissing, 'Completa')}</td>
      <td class="completion-cell" title="${contentComplete ? 'Vídeo, imagen y RRSS disponibles' : `Faltan: ${contentMissing.join(', ')}`}">${renderCompletionStatus(contentMissing, 'Completo')}${renderMetadataSources(item, hasSocial)}</td>
      <td style="padding: 8px; min-width:220px;" data-field="validation"></td>
      <td style="padding: 8px; color: #9ca3af;">${escapeHtml(item.spotifyPopularity ?? '-')}</td>
      <td style="padding: 8px; text-align: center;">
        <button class="btn btn-secondary" style="padding: 4px 8px; font-size: 11px;" onclick="deleteRow(this)">Borrar</button>
      </td>
    `;
    tbody.appendChild(tr);
    // Let the administrator correct or omit every rejected metadata proposal
    // without removing the band's appearance.
    const metadataCell = tr.querySelectorAll('td')[10];
    const metadata = document.createElement('details'), metadataSummary = document.createElement('summary');
    metadataSummary.textContent = 'Editar metadatos';
    metadata.append(metadataSummary);
    for (const [field, label] of Object.entries({ bio: 'Biografía', spotifyUrl: 'URL Spotify', imageUrl: 'Foto', logoUrl: 'Logo',
      officialWebsite: 'Web oficial', youtubeUrl: 'YouTube', instagramUrl: 'Instagram', facebookUrl: 'Facebook', tiktokUrl: 'TikTok', xUrl: 'X', bandcampUrl: 'Bandcamp' })) {
      const wrapper = document.createElement('label'), input = document.createElement(field === 'bio' ? 'textarea' : 'input');
      wrapper.textContent = label;
      input.dataset.metadataField = field; input.value = item[field] ?? ''; input.style.width = '100%';
      input.addEventListener('input', () => { invalidateExcelComparison(); validateReviewRows(); });
      wrapper.append(input); metadata.append(wrapper);
    }
    metadataCell.append(metadata);
    tr.querySelectorAll('td[contenteditable="true"]').forEach(cell => cell.addEventListener('input', () => {
      invalidateExcelComparison();
      validateReviewRows();
    }));
  });
  renderExcelComparison(result.excelPreview);
  validateReviewRows();
}

let reviewLineup = [];
let currentPreviewHash = '';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  })[character]);
}

function deleteRow(btn) {
  const row = btn.parentNode.parentNode;
  row.parentNode.removeChild(row);
  invalidateExcelComparison();
  validateReviewRows();
}

function collectApprovedLineup() {
  const approvedLineup = [];
  document.querySelectorAll('#lineupTableBody tr[data-index]').forEach(row => {
    const get = field => row.querySelector(`[data-field="${field}"]`)?.textContent.trim() || '';
    const original = reviewLineup[Number(row.dataset.index)] || {};
    approvedLineup.push({
      ...original,
      ...Object.fromEntries([...row.querySelectorAll('[data-metadata-field]')].map(input => [input.dataset.metadataField, input.value.trim()])),
      artistName: get('artistName'), day: get('day'), stage: get('stage'),
      startTime: get('startTime'), endTime: get('endTime'), spotifyId: get('spotifyId'),
      country: get('country'), genre: get('genre')
    });
  });
  return approvedLineup;
}

function invalidateExcelComparison() {
  advanceDirty = true;
  document.getElementById('prepareAnnouncement').disabled = true;
  if (advanceList.dataset.opened) advanceNeedsSave = true;
  currentPreviewHash = '';
  const checkbox = document.getElementById('comparisonReviewed');
  checkbox.checked = false;
  checkbox.disabled = true;
  document.getElementById('comparisonSummary').textContent = 'Los datos editados ya no coinciden con la comparación. Pulsa “Actualizar comparación”.';
}

function renderExcelComparison(preview) {
  const summary = document.getElementById('comparisonSummary');
  const content = document.getElementById('comparisonContent');
  const checkbox = document.getElementById('comparisonReviewed');
  content.innerHTML = '';
  const quality = preview?.quality ?? [];
  renderImportReport(content,preview?.report);
  const errors = quality.filter(row => row.issues.some(issue => issue.severity === 'error'));
  currentPreviewHash = errors.length ? '' : preview?.previewHash || '';
  checkbox.checked = false;
  checkbox.disabled = !currentPreviewHash;

  if (!preview || !Array.isArray(preview.artists)) {
    summary.textContent = advanceNeedsSave ? 'Puedes guardar el avance sin completar el programa. Excel requiere fechas, localidad, zona horaria, días, escenarios y horas.' : 'Pulsa “Actualizar comparación” antes de confirmar.';
    return;
  }
  const totals = preview.totals || {};
  summary.textContent = `${preview.artists.length} artistas: ${totals.newArtists || 0} nuevos · ${totals.additions || 0} campos añadidos · ${totals.updates || 0} actualizados · ${totals.preserved || 0} valores existentes conservados.`;
  const qualityList = document.createElement('details'), qualityTitle = document.createElement('summary'), issuesList = document.createElement('ul');
  const reviews = quality.filter(row => row.issues.some(issue => issue.severity === 'review'));
  qualityTitle.textContent = `Calidad: ${errors.length} filas con errores · ${reviews.length} con advertencias. ${errors.length ? 'Corrige o vacía los datos erróneos antes de guardar.' : 'Las ausencias no impiden el alta.'}`;
  qualityList.open = errors.length > 0;
  qualityList.append(qualityTitle, issuesList); content.append(qualityList);
  for (const row of quality) {
    const issues = row.issues.filter(issue => issue.severity !== 'pending');
    if (!issues.length) continue;
    const li = document.createElement('li');
    li.textContent = `Fila ${row.row} · ${row.name}: ${issues.map(issue => issue.message).join(' ')}`;
    issuesList.append(li);
  }

  const labels = {
    nuevo: ['NUEVO', '#60a5fa'], añadir: ['AÑADIR', '#10b981'], actualizar: ['ACTUALIZAR', '#f59e0b'],
    mantener: ['MANTENER', '#a78bfa'], sin_cambios: ['SIN CAMBIOS', '#9ca3af'], sin_dato: ['SIN DATO', '#6b7280']
  };
  preview.artists.forEach(artist => {
    const visibleFields = (artist.fields || []).filter(field => field.decision !== 'sin_cambios' && field.decision !== 'sin_dato');
    const details = document.createElement('details');
    details.style.cssText = 'border-top:1px solid var(--border-color); padding:9px 0;';
    const status = artist.status === 'nuevo' ? 'NUEVO' : artist.status === 'actualizar' ? 'CAMBIOS' : 'SIN CAMBIOS';
    details.innerHTML = `<summary style="cursor:pointer; font-weight:600;">${escapeHtml(artist.artistName)} <span style="color:#9ca3af; font-weight:400;">· ${status} · ${visibleFields.length} campo(s) relevante(s)</span></summary>`;
    if (visibleFields.length) {
      const table = document.createElement('table');
      table.style.cssText = 'width:100%; margin-top:8px; border-collapse:collapse; font-size:12px;';
      table.innerHTML = '<thead><tr><th style="text-align:left;padding:5px;">Campo</th><th style="text-align:left;padding:5px;">Actual en Excel</th><th style="text-align:left;padding:5px;">Propuesto</th><th style="text-align:left;padding:5px;">Decisión</th></tr></thead>';
      const body = document.createElement('tbody');
      visibleFields.forEach(field => {
        const [label, color] = labels[field.decision] || [field.decision, '#9ca3af'];
        const row = document.createElement('tr');
        row.style.borderTop = '1px solid var(--border-color)';
        row.innerHTML = `<td style="padding:5px;">${escapeHtml(field.field)}</td><td style="padding:5px;word-break:break-word;">${escapeHtml(field.current || '—')}</td><td style="padding:5px;word-break:break-word;">${escapeHtml(field.proposed || '—')}</td><td style="padding:5px;color:${color};font-weight:700;">${label}</td>`;
        body.appendChild(row);
      });
      table.appendChild(body);
      details.appendChild(table);
    }
    content.appendChild(details);
  });
}

async function refreshExcelComparison() {
  const feedback = document.getElementById('saveFeedback');
  if (advanceNeedsSave || advanceProposals.length) {
    document.getElementById('advanceStatus').textContent = 'Resuelve las propuestas y guarda el avance antes de comparar.';
    return;
  }
  if (!validateReviewRows()) return;
  const button = document.getElementById('btnRefreshComparison');
  button.disabled = true;
  document.getElementById('comparisonSummary').textContent = 'Comparando, sin modificar el Excel…';
  try {
    const res = await fetch('/api/import/preview', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ importId: activeImportId, lineup: collectApprovedLineup() })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'No se pudo generar la comparación.');
    renderExcelComparison(data.preview);
    feedback.style.display = 'none';
  } catch (err) {
    invalidateExcelComparison();
    feedback.style.display = 'block';
    feedback.style.color = '#ef4444';
    feedback.textContent = `Error al comparar: ${err.message}`;
  } finally {
    button.disabled = false;
    validateReviewRows();
  }
}

function validateReviewRows() {
  const edition = document.getElementById('editionSummary').textContent;
  const editionMatch = edition.match(/(\d{4}-\d{2}-\d{2}) → (\d{4}-\d{2}-\d{2})/);
  const startDate = editionMatch ? editionMatch[1] : '';
  const endDate = editionMatch ? editionMatch[2] : '';
  const rows = [...document.querySelectorAll('#lineupTableBody tr[data-index]')];
  let invalidRows = 0;

  rows.forEach((row, rowIndex) => {
    const value = field => row.querySelector(`[data-field="${field}"]`)?.textContent.trim() || '';
    const issues = [];
    const day = value('day');
    const validTime = time => {
      const match = /^(\d{2}):(\d{2})$/.exec(time);
      return Boolean(match && Number(match[1]) <= 23 && Number(match[2]) <= 59);
    };
    if (!value('artistName')) issues.push('sin artista');
    if (!value('stage')) issues.push('escenario pendiente');
    if (!validTime(value('startTime')) || !validTime(value('endTime'))) issues.push('horario pendiente o inválido');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) issues.push('día pendiente o inválido');
    else if (startDate && endDate && (day < startDate || day > endDate)) {
      issues.push(`${day} fuera de ${startDate}–${endDate}`);
    }

    const validationCell = row.querySelector('[data-field="validation"]');
    validationCell.textContent = issues.length ? `Fila ${rowIndex + 1}: ${issues.join('; ')}` : 'Correcta';
    validationCell.style.color = issues.length ? '#fca5a5' : '#10b981';
    if (issues.length) {
      invalidRows++;
      row.style.backgroundColor = 'rgba(239, 68, 68, 0.12)';
    } else {
      row.style.backgroundColor = '';
    }
  });

  const summary = document.getElementById('reviewValidation');
  summary.style.display = invalidRows ? 'block' : 'none';
  summary.textContent = invalidRows ? `${invalidRows} actuaciones pendientes para Excel. Puedes guardar el avance en Studio.` : '';
  const comparisonReviewed = document.getElementById('comparisonReviewed')?.checked;
  document.getElementById('btnApproveImport').disabled = rows.length === 0 || invalidRows > 0 || !currentPreviewHash || !comparisonReviewed;
  return invalidRows === 0 && rows.length > 0;
}

async function approveImport() {
  const approvedLineup = collectApprovedLineup();
  const feedback = document.getElementById('saveFeedback');

  if (!validateReviewRows()) {
    feedback.style.display = 'block';
    feedback.style.color = '#ef4444';
    feedback.textContent = 'Corrige primero todas las filas resaltadas en rojo.';
    return;
  }

  if (approvedLineup.length === 0) {
    feedback.style.display = 'block';
    feedback.style.color = '#ef4444';
    feedback.textContent = 'No hay actuaciones válidas para importar.';
    return;
  }

  feedback.style.display = 'block';
  feedback.style.color = '#eab308'; // Warning color (yellow)
  feedback.textContent = 'Guardando cambios en Excel...';

  try {
    const res = await fetch('/api/import/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        importId: activeImportId,
        lineup: approvedLineup,
        previewHash: currentPreviewHash
      })
    });
    
    const data = await res.json();
    if (res.ok) {
      feedback.style.color = 'var(--success-color)';
      advanceDirty = false;
      document.getElementById('advanceSave').disabled = true;
      feedback.textContent = `¡Importación finalizada con éxito! ${approvedLineup.length} actuaciones guardadas en AgendaFest.xlsx.`;
      document.getElementById('publishCard').style.display = 'block';
      
      // Refresh status log to show save completion
      pollImportStatus(); 
    } else {
      feedback.style.color = '#ef4444';
      feedback.textContent = `Error al guardar: ${data.error}`;
    }
  } catch (err) {
    feedback.style.color = '#ef4444';
    feedback.textContent = `Error de comunicación: ${err.message}`;
  }
}

let activePlanId = null;
let publishPollInterval = null;

async function resetImport() {
  advanceDirty = false;
  await cancelActiveImportQuietly();
  activeImportId = null;
  activePlanId = null;
  currentPreviewHash = '';
  if (statusPollInterval) clearInterval(statusPollInterval);
  if (publishPollInterval) clearInterval(publishPollInterval);
  document.getElementById('importProgress').style.display = 'none';
  document.getElementById('importReview').style.display = 'none';
  document.getElementById('saveFeedback').style.display = 'none';
  document.getElementById('publishCard').style.display = 'none';
  if (document.getElementById('buildLogs')) {
    document.getElementById('buildLogs').style.display = 'none';
    document.getElementById('deployLogs').style.display = 'none';
    document.getElementById('v3Checks').style.display = 'none';
    document.getElementById('validationFeedback').style.display = 'none';
    document.getElementById('btnGeneratePlan').disabled = true;
    document.getElementById('btnValidate').disabled = true;
    document.getElementById('btnBuild').disabled = false;
    document.getElementById('btnBuild').textContent = 'Compilar Local';
    document.getElementById('btnGeneratePlan').textContent = 'Generar Plan';
    document.getElementById('btnValidate').textContent = 'Iniciar Validación V3';
    document.getElementById('planDetails').style.display = 'none';
  }
}

async function publishBuild() {
  const btn = document.getElementById('btnBuild');
  const logs = document.getElementById('buildLogs');
  btn.disabled = true;
  btn.textContent = 'Compilando...';
  logs.style.display = 'block';
  logs.textContent = 'Iniciando compilación local (sincronización Excel y empaquetado Vite)...';

  try {
    const res = await fetch('/api/publish/build', { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      logs.textContent = data.logs;
      logs.scrollTop = logs.scrollHeight;
      document.getElementById('btnGeneratePlan').disabled = false;
      btn.textContent = 'Compilación Completada';
    } else {
      logs.textContent += `\n\nERROR: ${data.error}`;
      btn.disabled = false;
      btn.textContent = 'Reintentar Compilar';
    }
  } catch (err) {
    logs.textContent += `\n\nERROR DE COMUNICACIÓN: ${err.message}`;
    btn.disabled = false;
    btn.textContent = 'Reintentar Compilar';
  }
}

async function generatePublishPlan() {
  const btn = document.getElementById('btnGeneratePlan');
  btn.disabled = true;
  btn.textContent = 'Generando Plan...';
  
  try {
    const res = await fetch('/api/publish/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ importId: activeImportId })
    });
    const data = await res.json();
    if (res.ok) {
      const plan = data.plan;
      activePlanId = plan.planId;
      
      document.getElementById('planIdText').textContent = plan.planId;
      document.getElementById('planCommitMsg').textContent = plan.commitMessage;
      
      const expiryDate = new Date(plan.expiresAt);
      document.getElementById('planExpiry').textContent = expiryDate.toLocaleTimeString();
      
      const filesList = document.getElementById('planFilesList');
      filesList.innerHTML = '';
      plan.files.forEach(f => {
        const li = document.createElement('li');
        li.innerHTML = `📄 <code style="color: #34d399;">${f.name}</code> (SHA-256: <span style="font-family: monospace; color: #a7f3d0;">${f.sha256.substring(0, 16)}...</span>)`;
        filesList.appendChild(li);
      });
      
      document.getElementById('planDetails').style.display = 'block';
      btn.textContent = 'Plan Generado';
    } else {
      alert('Error al generar el plan de publicación: ' + data.error);
      btn.disabled = false;
      btn.textContent = 'Generar Plan';
    }
  } catch (err) {
    alert('Error de comunicación: ' + err.message);
    btn.disabled = false;
    btn.textContent = 'Generar Plan';
  }
}

function resetPublishPlan() {
  activePlanId = null;
  document.getElementById('planDetails').style.display = 'none';
  const btn = document.getElementById('btnGeneratePlan');
  btn.disabled = false;
  btn.textContent = 'Generar Plan';
}

async function publishDeploy() {
  const btn = document.getElementById('btnConfirmDeploy');
  const logs = document.getElementById('deployLogs');
  btn.disabled = true;
  btn.textContent = 'Desplegando...';
  logs.style.display = 'block';
  logs.textContent = `Enviando confirmación de un solo uso para plan ${activePlanId}...`;

  try {
    const res = await fetch('/api/publish/deploy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: activePlanId })
    });
    const data = await res.json();
    if (res.ok) {
      logs.textContent = 'Commit y push exitosos en backend. Esperando tracking de CI/CD...\n';
      document.getElementById('planDetails').style.display = 'none';
      
      startPublishStatusPolling(activePlanId);
    } else {
      logs.textContent += `\n\nERROR: ${data.error}`;
      btn.disabled = false;
      btn.textContent = 'Confirmar y Desplegar (Git Push)';
    }
  } catch (err) {
    logs.textContent += `\n\nERROR DE COMUNICACIÓN: ${err.message}`;
    btn.disabled = false;
    btn.textContent = 'Confirmar y Desplegar (Git Push)';
  }
}

function startPublishStatusPolling(planId) {
  if (publishPollInterval) clearInterval(publishPollInterval);
  const logs = document.getElementById('deployLogs');
  
  publishPollInterval = setInterval(async () => {
    try {
      const res = await fetch(`/api/publish/status/${planId}`);
      if (!res.ok) {
        clearInterval(publishPollInterval);
        logs.textContent += '\nError al consultar estado del plan de publicación.';
        return;
      }
      const data = await res.json();
      const plan = data.plan;
      
      logs.textContent = plan.logs.join('\n');
      logs.scrollTop = logs.scrollHeight;
      
      if (plan.state === 'PUBLICADA') {
        clearInterval(publishPollInterval);
        document.getElementById('btnValidate').disabled = false;
        publishValidate();
      } else if (plan.state === 'ERROR_DESPLIEGUE') {
        clearInterval(publishPollInterval);
        logs.textContent += '\n\nERROR DE DESPLIEGUE DETECTADO.';
      }
    } catch (err) {
      console.error('Error polling status:', err);
    }
  }, 3000);
}

async function publishValidate() {
  const btn = document.getElementById('btnValidate');
  const checksDiv = document.getElementById('v3Checks');
  const feedback = document.getElementById('validationFeedback');
  
  btn.disabled = true;
  btn.textContent = 'Verificando...';
  checksDiv.style.display = 'block';
  feedback.style.display = 'none';

  const resetChk = (id) => {
    const el = document.getElementById(id);
    el.style.backgroundColor = '#374151';
    el.textContent = 'WAIT';
  };
  resetChk('chkWeb');
  resetChk('chkManifest');
  resetChk('chkSW');
  resetChk('chkEdition');

  try {
    const statusRes = await fetch(`/api/import/status/${activeImportId}`);
    if (!statusRes.ok) {
      feedback.style.display = 'block';
      feedback.style.color = '#ef4444';
      feedback.textContent = 'No se pudo obtener información de la transacción activa.';
      btn.disabled = false;
      btn.textContent = 'Reintentar Validación';
      return;
    }

    const transaction = await statusRes.json();
    const targetUrl = transaction.url;
    const edicionId = transaction.result ? transaction.result.edition.id : 'resurrection-fest-2026';

    const res = await fetch('/api/publish/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: targetUrl, edicionId })
    });
    
    const data = await res.json();
    if (res.ok) {
      const updateChk = (id, result) => {
        const el = document.getElementById(id);
        el.style.backgroundColor = result.passed ? '#059669' : '#dc2626';
        el.textContent = result.passed ? 'OK' : 'FAIL';
        el.title = result.message;
      };

      updateChk('chkWeb', data.results.webStatus);
      updateChk('chkManifest', data.results.manifest);
      updateChk('chkSW', data.results.serviceWorker);
      updateChk('chkEdition', data.results.editionCheck);

      const allPassed = data.results.webStatus.passed &&
                        data.results.manifest.passed &&
                        data.results.serviceWorker.passed &&
                        data.results.editionCheck.passed;

      feedback.style.display = 'block';
      if (allPassed) {
        feedback.style.color = 'var(--success-color)';
        feedback.textContent = '¡Verificación V3 Completada! Todos los recursos remotos y caché PWA auditados con éxito.';
      } else {
        feedback.style.color = '#eab308';
        feedback.textContent = 'Validación completada con advertencias. Revisa los elementos fallidos (pasa el cursor sobre FAIL para ver el motivo).';
      }
      btn.disabled = false;
      btn.textContent = 'Ejecutar Validación V3 de nuevo';
    } else {
      feedback.style.display = 'block';
      feedback.style.color = '#ef4444';
      feedback.textContent = `Fallo en el validador: ${data.error}`;
      btn.disabled = false;
      btn.textContent = 'Reintentar Validación';
    }
  } catch (err) {
    feedback.style.display = 'block';
    feedback.style.color = '#ef4444';
    feedback.textContent = `Error de comunicación: ${err.message}`;
    btn.disabled = false;
    btn.textContent = 'Reintentar Validación';
  }
}

// Auto load
loadStatus();
checkGit();
 
// Progressive review shares the existing editable performance table.
const advanceList = document.getElementById('advanceList');
const advanceStatus = document.getElementById('advanceStatus');
const advanceFields = document.getElementById('advanceFields');
const advanceLabels = { name:'Festival', year:'Año', startDate:'Inicio', endDate:'Fin', location:'Localidad y país', timezone:'Zona horaria (Europe/Madrid)' };
let advances = [], advanceProposals = [], advanceResources = [], advanceDirty = false, advanceNeedsSave = false;
function selectedAdvance() {
  const d = advances.find(item => item.id === advanceList.value);
  return d && { id:d.id, revision:d.revision };
}
async function loadAdvances(selected = '') {
  try {
    const response = await fetch('/api/import/advances', {cache:'no-store'});
    if (!response.ok) throw Error();
    advances = await response.json();
    advanceList.replaceChildren(new Option('Nueva edición',''));
    for (const d of advances) advanceList.add(new Option(d.name + ' · ' + d.year + ' · ' + d.count + ' actuaciones · ' +
      (d.pending.length ? 'Pendiente de ' + d.pending.join(', ') : 'Programa completo'), d.id));
    advanceList.value = selected;
  } catch {
    document.getElementById('advanceHint').textContent = 'No se pudieron cargar los avances. Recarga Studio antes de continuar una edición.';
  }
}
function advanceEdition() {
  return Object.fromEntries([...advanceFields.querySelectorAll('input')].map(i => [i.name,i.value.trim()]));
}
function drawAdvance(rows) {
  advanceNeedsSave = true;
  invalidateExcelComparison();
  renderReviewTable({edition:advanceEdition(),lineup:rows}, advanceResources);
}
function showAdvance(result, resources) {
  advanceResources = resources;
  document.getElementById('prepareAnnouncement').disabled = !selectedAdvance() || !!result.proposal;
  document.getElementById('advanceSave').disabled = false;
  advanceProposals = [...(result.proposal?.lineup || [])];
  advanceFields.replaceChildren();
  for (const [key,label] of Object.entries(advanceLabels)) {
    const wrapper = document.createElement('label'), input = document.createElement('input');
    const proposed = result.proposal?.edition[key];
    input.name = key;
    input.value = result.edition[key] || proposed || '';
    if (key.endsWith('Date')) input.type = 'date';
    wrapper.append(label, input);
    if (proposed && String(proposed) !== input.value) wrapper.append('Nueva fuente propone ' + proposed);
    advanceFields.append(wrapper);
  }
  advanceNeedsSave = !!result.proposal || !!result.pending?.length;
  advanceDirty = !!result.proposal;
  advanceStatus.textContent = (result.pending?.length ? 'Pendiente de ' + result.pending.join(', ') :
    'Programa completo. Revisa la comparación antes de confirmar.') + ' ' + (result.sources || []).join(' · ');
  renderReviewTable(result,resources);
  if (result.report) renderImportReport(document.getElementById('comparisonContent'),result.report);
  drawProposals();
}
function drawProposals() {
  const panel = document.getElementById('advanceProposal');
  panel.replaceChildren();
  if (!advanceProposals.length) return;
  panel.append('Nuevas propuestas. Confirma la actuación correspondiente antes de incorporar cambios. Se conservan las filas anteriores y sus metadatos.');
  const rows = collectApprovedLineup();
  const names = new Set(rows.map(r => r.artistName.toLowerCase()));
  const additions = advanceProposals.filter(p => !names.has(p.artistName.toLowerCase()));
  if (additions.length > 1) {
    const add = document.createElement('button');
    add.className = 'btn btn-secondary';
    add.textContent = 'Añadir las ' + additions.length + ' actuaciones sin coincidencia de nombre';
    add.onclick = () => {
      const current = collectApprovedLineup();
      if (current.length !== rows.length || current.some((r,i) => rows[i].artistName !== r.artistName)) return drawProposals();
      advanceProposals = advanceProposals.filter(p => !additions.includes(p));
      drawAdvance([...current,...additions]); drawProposals();
    };
    panel.append(add);
  }
  for (const proposed of advanceProposals) {
    const line = document.createElement('div'), label = document.createElement('span'), target = document.createElement('select');
    const format = r => [r.artistName,r.day,r.stage,r.startTime,r.endTime].filter(Boolean).join(' · ');
    label.textContent = format(proposed);
    target.add(new Option('Selecciona una acción',''));
    target.add(new Option('Añadir como otra actuación','add'));
    target.add(new Option('Omitir esta propuesta','skip'));
    rows.forEach((r,i) => {
      if (r.artistName.toLowerCase() === proposed.artistName.toLowerCase())
        target.add(new Option('Actualizar ' + (i+1) + ' · ' + format(r),String(i)));
    });
    const button = document.createElement('button');
    button.className = 'btn btn-secondary'; button.textContent = 'Aplicar';
    button.onclick = () => {
      const current = collectApprovedLineup(), action = target.value;
      if (!action) return;
      if (action === 'add') current.push(proposed);
      else if (action !== 'skip') {
        const row = current[Number(action)];
        if (!row || format(row) !== format(rows[Number(action)])) return drawProposals();
        for (const k of ['day','stage','startTime','endTime']) if (proposed[k]) row[k] = proposed[k];
      }
      advanceProposals = advanceProposals.filter(p => p !== proposed);
      drawAdvance(current); drawProposals();
    };
    line.append(label,target,button); panel.append(line);
  }
}
if (advanceList) {
  loadAdvances();
  advanceList.onchange = async () => {
    document.getElementById('transferNotice').hidden = true;
    if (activeImportId) {
      if (advanceDirty && !confirm('¿Descartar la revisión sin guardar y cambiar de edición?')) {
        advanceList.value = advanceList.dataset.opened || '';
        return;
      }
      await resetImport();
    }
    const draft = advances.find(d => d.id === advanceList.value);
    document.getElementById('importUrl').value = draft?.url || '';
    for (const id of ['importAnnouncement','importAftermovieUrl','resourceCartel','resourceLogo','resourceMapa','resourceHorarios'])
      document.getElementById(id).value = '';
    updateManualResourceCount();
    document.getElementById('advanceHint').textContent = draft ?
      'Abre sin extracción para editar lo guardado o indica una nueva fuente y pulsa Analizar fuente con Gemini. Los adjuntos nuevos sustituyen a los del mismo tipo.' :
      'Nueva edición. Indica una fuente oficial para comenzar.';
  };
  document.getElementById('prepareAnnouncement').onclick = async event => {
    const draft = selectedAdvance(), e = advanceEdition();
    if (!draft || advanceDirty) return;
    if (!confirm('¿Has comprobado la fuente oficial y los datos de ' + e.name + ' ' + e.year +
      '? Se prepararán para la app el enlace público, datos de la edición y ' + collectApprovedLineup().length +
      ' actuaciones con los días y escenarios disponibles. No se publicará ahora.')) return;
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const importId=activeImportId;
      const prepare = decisions => fetch('/api/import/announcement',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({ importId, revision:draft.revision, reviewed:true, decisions })});
      let response=await prepare([]), result=await response.json();
      if (response.status===409 && result.missing) {
        const decisions=[];
        for (const item of result.missing) {
          const label=(item.cancelled?'Cancelación de ':'Reincorporación de ')+item.name+' · '+item.url;
          const source=prompt(label+'\nEnlace al comunicado en el mismo sitio oficial de la edición');
          const date=source && prompt(label+'\nFecha del comunicado (AAAA-MM-DD)');
          if (!date) throw Error('Revisión interrumpida. Se conserva la ficha anterior.');
          decisions.push({...item,source,date});
        }
        if (advanceDirty || activeImportId!==importId) throw Error('Vuelve a abrir la revisión guardada.');
        response=await prepare(decisions);
        result=await response.json();
      }
      if (!response.ok) throw Error(result.error);
      advanceStatus.textContent = 'Ficha preparada en desarrollo · ' + result.id + ' · Pendiente de publicación.';
    } catch (error) { advanceStatus.textContent = error.message; button.disabled = advanceDirty; }
  };
  advanceFields.oninput = () => { advanceNeedsSave = true; invalidateExcelComparison(); validateReviewRows(); };
  document.getElementById('advanceAdd').onclick = () => {
    drawAdvance([...collectApprovedLineup(),{artistName:''}]);
    document.querySelector('#lineupTableBody tr:last-child [data-field="artistName"]')?.focus();
  };
  document.getElementById('advanceSave').onclick = async event => {
    if (advanceProposals.length) { advanceStatus.textContent = 'Revisa primero las propuestas pendientes.'; return; }
    const button = event.currentTarget, importId = activeImportId;
    button.disabled = true;
    try {
      const response = await fetch('/api/import/advance', {method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({ importId, edition:advanceEdition(), lineup:collectApprovedLineup() })});
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      if (activeImportId !== importId) return;
      showAdvance(data.result,data.resources);
      for (const id of ['importAnnouncement','importAftermovieUrl','resourceCartel','resourceLogo','resourceMapa','resourceHorarios'])
        document.getElementById(id).value = '';
      updateManualResourceCount();
      advanceStatus.textContent = 'Avance guardado · Revisión ' + data.draft.revision + '. ' + advanceStatus.textContent;
      advanceList.dataset.opened = data.draft.id;
      await loadAdvances(data.draft.id);
      document.getElementById('prepareAnnouncement').disabled = !selectedAdvance();
    } catch (error) { advanceStatus.textContent = error.message; }
    finally { button.disabled = false; }
  };
}
function evidenceLabel(check) {
  return [check.status,'Nombre '+check.name,'País '+check.country,'Género '+check.genre,'Discografía '+check.discography].join(' · ');
}

function renderImportReport(parent, audit) {
  if (!audit) return;
  const details=document.createElement('details'), summary=document.createElement('summary');
  summary.textContent='Informe de importación · '+audit.total+' actuaciones · '+audit.changes.length+' cambios · '+audit.duplicates.length+' posibles duplicados · '+audit.errors.length+' errores · '+audit.exceptions.length+' avisos y pendientes';
  details.append(summary);
  const fields={country:'País',genre:'Género',description:'Descripción',bio:'Biografía',artistName:'Banda',imageUrl:'Foto',spotifyUrl:'Spotify'};
  for (const [title,items] of [['Errores',audit.errors],['Posibles duplicados',audit.duplicates],['Transformaciones',audit.changes],['Contraste de Spotify',audit.checks],['Avisos y pendientes',audit.exceptions]]) {
    if (!items.length) continue;
    const group=document.createElement('details'), heading=document.createElement('summary'), list=document.createElement('ul');
    heading.textContent=title+' ('+items.length+')';
    for (const item of items) {
      const li=document.createElement('li');
      const detail=item.status ? evidenceLabel(item) : item.before!==undefined ? item.before+' → '+(item.after || 'retirado') : item.message;
      li.textContent=[item.row && 'Fila '+item.row,item.name && !item.status ? item.name : item.artist,fields[item.field] || item.field,item.other && item.other+(item.first?' (fila '+item.first+')':''),item.profile,item.spotifyUrl,detail].filter(Boolean).join(' · ');
      list.append(li);
    }
    group.append(heading,list); details.append(group);
  }
  const download=document.createElement('button');
  download.type='button'; download.textContent='Descargar informe JSON';
  download.addEventListener('click',()=>{
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(audit,null,2)],{type:'application/json'}));
    link.download='AgendaFest-informe.json'; link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  });
  details.append(download); parent.append(details);
}

