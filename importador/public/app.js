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
  const selectPhotos = document.getElementById('catalogSelectPhotos');
  const approvePhotos = document.getElementById('catalogApprovePhotos');
  const photoSelection = document.getElementById('catalogPhotoSelection');
  const initialSelectionMessage = 'Contrasta las fotos candidatas antes de validarlas. La revisión es temporal: no guarda ni vincula fichas.';
  const fieldLabels = { description: 'Biografía', country: 'Origen', genre: 'Género', imageUrl: 'Foto', spotifyUrl: 'Spotify', logoUrl: 'Logo', officialWebsite: 'Web oficial', youtubeUrl: 'YouTube', instagramUrl: 'Instagram', facebookUrl: 'Facebook', tiktokUrl: 'TikTok', xUrl: 'X', bandcampUrl: 'Bandcamp' };
  let checkedSource = '';
  function updateSelection() {
    const visible = [...photoResults.children].filter(row => !row.hidden);
    const available = visible.map(row => row.querySelector('input[type="checkbox"]')).filter(input => input && !input.disabled);
    const selected = available.filter(input => input.checked).length;
    const reviewed = photoResults.querySelectorAll('[data-reviewed="yes"]').length;
    selectPhotos.disabled = !available.length;
    selectPhotos.textContent = available.length && selected === available.length ? 'Deseleccionar visibles' : 'Seleccionar candidatas visibles';
    approvePhotos.disabled = !selected;
    approvePhotos.textContent = `Validar selección (${selected})`;
    photoSelection.textContent = `${reviewed ? `${reviewed} fotos revisadas por ti en esta consulta. ` : ''}${initialSelectionMessage}`;
    for (const row of photoResults.children) row.dataset.selected = row.querySelector('input[type="checkbox"]')?.checked ? 'yes' : 'no';
    const metric = metrics.querySelector('[data-metric="reviewed"] strong');
    if (metric) metric.textContent = reviewed;
  }
  function filterPhotoRows() {
    let visible = 0;
    for (const row of photoResults.children) {
      row.hidden = photoFilter.value === 'all' ? false : photoFilter.value === 'reviewed' ? row.dataset.reviewed !== 'yes' :
        photoFilter.value === 'exceptions' ? row.dataset.covered === 'yes' || row.dataset.reviewed === 'yes' : row.dataset.category !== photoFilter.value;
      if (row.hidden) { const input = row.querySelector('input[type="checkbox"]'); if (input) input.checked = false; }
      if (!row.hidden) visible++;
    }
    photoEmpty.hidden = visible !== 0;
    updateSelection();
  }
  photoFilter.addEventListener('change', filterPhotoRows);
  selectPhotos.addEventListener('click', () => {
    const inputs = [...photoResults.children].filter(row => !row.hidden).map(row => row.querySelector('input[type="checkbox"]')).filter(input => input && !input.disabled);
    const next = inputs.some(input => !input.checked);
    for (const input of inputs) input.checked = next;
    updateSelection();
  });
  approvePhotos.addEventListener('click', () => {
    // This is a local visual acknowledgement, not accreditation or a save.
    for (const row of photoResults.children) {
      const input = row.querySelector('input[type="checkbox"]');
      if (row.hidden || !input || input.disabled || !input.checked) continue;
      input.checked = false; input.disabled = true; input.parentElement.hidden = true;
      row.dataset.reviewed = 'yes'; row.querySelector('.studio-reviewed').hidden = false;
      row.querySelector('.studio-undo').hidden = false;
    }
    filterPhotoRows();
  });

  async function catalogRequest(endpoint, value) {
    const response = await fetch('/api/catalog/' + endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: value }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'No se pudo consultar el catálogo.');
    return data;
  }

  function clearPhotoReview() {
    photoReview.hidden = true; photoResults.replaceChildren();
    photoCoverage.textContent = ''; photoFilter.value = 'exceptions'; photoEmpty.hidden = true;
    intakeReviewPanel.hidden = true; intakeFields.replaceChildren(); newsItems.replaceChildren();
    newsStatus.textContent = ''; newsArchive.hidden = true; newsArchive.removeAttribute('href');
    newsStatus.textContent = 'Noticias pendientes de comprobación.';
    dashboard.hidden = true; metrics.replaceChildren(); resources.replaceChildren(); exceptions.replaceChildren();
    posterLink.hidden = true; posterLink.removeAttribute('href'); posterImage.removeAttribute('src');
    intakeReviewPanel.open = false; updateSelection();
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
    addMetric('photos', coverage ? `${coverage.current + coverage.accreditedNew}/${coverage.total}` : '—', 'Fotos por ID o alternativas');
    addMetric('candidate', coverage?.candidateNew ?? '—', 'Candidatas únicas');
    addMetric('reviewed', 0, 'Revisadas por mí');
    addMetric('identities', identities?.counts ? identities.counts.linked + identities.counts['verified-spotify'] : '—', 'Identidades del directorio');
    addMetric('news', Array.isArray(review?.news?.items) ? `${review.news.items.length}/3` : '—', 'Noticias oficiales');
    const identityPending = identities?.results?.filter(row => ['review', 'conflict'].includes(row.status)) ?? [];
    const qualityErrors = quality?.results?.filter(row => row.issues.some(i => i.severity === 'error')) ?? [];
    const warnings = quality?.results?.filter(row => row.issues.some(i => i.severity === 'review')) ?? [];
    const createGroup = (heading, rows, render, available) => {
      const details = document.createElement('details'), summary = document.createElement('summary'), list = document.createElement('ul');
      summary.textContent = `${heading} · ${available ? rows.length : 'sin comprobar'}`; details.append(summary, list); exceptions.append(details);
      if (!rows.length) appendText(list, available ? 'Ninguna detectada.' : 'Consulta no disponible.');
      for (const row of rows) render(list, row);
    };
    const photoIssues = photos?.results?.filter(row => ['ambiguous', 'missing', 'protected', 'conflict', 'pending'].includes(row.category) && !row.existing) ?? [];
    createGroup('Excepciones de fotografía', photoIssues, (list, row) => appendText(list, `${row.name.toUpperCase()} · ${({ ambiguous: 'Varias coincidencias', missing: 'Sin foto acreditada', protected: 'Protegida', conflict: 'Conflicto', pending: 'Consulta pendiente' })[row.category]}`), !!photos?.results);
    createGroup('Identidades por resolver', identityPending, (list, row) => {
      const entry = appendText(list, `${row.name.toUpperCase()} · ${row.status === 'conflict' ? 'Conflicto' : 'Posible ficha previa'}`);
      for (const candidate of row.candidates ?? []) for (const source of candidate.sources ?? []) { const link = makeLink(source.url, ` ${candidate.name}`); if (link) entry.append(' ', link); }
    }, !!identities?.results);
    createGroup('Sin ficha en el directorio', identities?.results?.filter(row => row.status === 'new') ?? [], (list, row) => appendText(list, row.name.toUpperCase()), !!identities?.results);
    const qualityRows = [...new Set([...qualityErrors, ...warnings])];
    createGroup('Errores y avisos de calidad', qualityRows, (list, row) => appendText(list, `${row.name.toUpperCase()} · ${row.issues.filter(i => i.severity !== 'pending').map(i => `${fieldLabels[i.field] ?? i.field}: ${i.message}`).join(' / ')}`), !!quality?.results);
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
      const { edition, publishEnabled, spotifyPhotoReview, intakeReview, identities, quality, officialSiteReview } = await catalogRequest('preview', requestedUrl);
      checkedSource = edition.source;
      const place = [edition.venue, edition.locality, edition.region, new Intl.DisplayNames('es', { type: 'region' }).of(edition.country)].filter(Boolean);
      status.textContent = edition.reviewOnly ? 'Piloto local · Consulta completada. No se puede publicar desde esta revisión.' : publishEnabled ? 'Consulta completada. Revisa las excepciones antes del alta.' : 'Consulta completada · Vista previa local, sin publicación.';
      follow.hidden = !publishEnabled;
      renderDashboard(edition, intakeReview, spotifyPhotoReview, identities, quality, place);
      renderIntakeReview(intakeReview);
      if (quality?.unavailable) appendText(intakeFields, 'Calidad de fichas: revisión no disponible. No se acredita la información.');
      else if (quality) {
        const c = quality.counts;
        const item = appendText(intakeFields, `Calidad de fichas: ${c.error} con errores, ${c.review} con advertencias, ${c.pending} solo pendientes y ${c.clear} sin alertas de este control. No equivale a verificación factual.`);
        if (quality.minimum) {
          const m = quality.minimum;
          appendText(intakeFields, `Mínimos prioritarios: ${m.identity}/${quality.total} identidades acreditadas en el directorio, ${m.artwork} fotos/logos disponibles o propuestos por ID, ${m.genre} géneros, ${m.music} enlaces musicales; ${m.complete} con los cuatro. Biografía y origen son complementarios.`);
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
        appendText(intakeFields, `Identidades: ${c.linked} vinculadas, ${c['verified-spotify']} por Spotify acreditado, ${c.review} coincidencias para revisar, ${c.conflict} conflictos y ${c.new} sin ficha coincidente.`);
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
        if (spotifyPhotoReview.notConfigured) status.textContent += ' Spotify no está configurado.';
        const coverage = spotifyPhotoReview.coverage;
        if (coverage) photoCoverage.textContent = `${coverage.current}/${coverage.total} con foto alternativa · ${coverage.accreditedNew} nuevas por ID acreditado · ${coverage.candidateNew} candidatas únicas · ${coverage.counts.ambiguous} ambiguas · ${coverage.counts.missing} sin foto acreditada.`;
        appendText(intakeFields, `Consultas Spotify: ${spotifyPhotoReview.requests} nuevas, ${spotifyPhotoReview.reused ?? 0} reutilizadas.`);
        if (spotifyPhotoReview.stopped) status.textContent += ' Spotify ha interrumpido la consulta; los resultados válidos se conservan temporalmente.';
        appendText(intakeFields, `Fotos Spotify: ${counts.spotify ?? 0}/${total} propuestas; ${counts.protected ?? 0} protegidas; ${counts['needs-identity'] ?? 0} sin ID acreditado; ${counts.deferred ?? 0} pendientes de otro lote; ${(counts.unavailable ?? 0) + (counts['no-photo'] ?? 0) + (counts['identity-conflict'] ?? 0)} excepciones. No se han publicado.`);
        appendText(intakeFields, `Búsqueda por nombre: ${searchCounts['candidate-photo'] ?? 0} candidatas únicas con foto, ${searchCounts.ambiguous ?? 0} apariciones ambiguas, ${searchCounts['no-match'] ?? 0} sin coincidencia exacta, ${searchCounts['no-photo'] ?? 0} sin foto y ${(searchCounts.deferred ?? 0) + (searchCounts.unavailable ?? 0)} pendientes. Las candidatas no acreditan identidad.`);
        intakeReviewPanel.hidden = false;
        const labels = { spotify: 'Foto por ID acreditado', protected: 'Protegida en Studio', 'needs-identity': 'Identidad por verificar', deferred: 'Consulta pendiente', unavailable: 'Spotify no disponible', 'no-photo': 'Sin foto válida', 'identity-conflict': 'Conflicto de identidad' };
        const searchLabels = { 'candidate-photo': 'Candidata única', ambiguous: 'Varias coincidencias', 'no-photo': 'Coincidencia sin foto', 'no-match': 'Sin coincidencia exacta', deferred: 'Búsqueda pendiente', unavailable: 'Búsqueda no disponible' };
        const validSpotify = value => /^https:\/\/open\.spotify\.com\/artist\/[A-Za-z0-9]{22}$/.test(value ?? '');
        const spotifyImage = value => { const src = officialLink(value); return src && /(^|\.)(scdn\.co|spotifycdn\.com)$/.test(new URL(src).hostname) ? src : ''; };
        const photoOwners = new Map();
        for (const result of spotifyPhotoReview.results) for (const link of new Set([result.spotifyUrl, ...(result.candidates ?? []).map(c => c.spotifyUrl)].filter(validSpotify))) photoOwners.set(link, (photoOwners.get(link) ?? 0) + 1);
        const appearanceKey = row => JSON.stringify([row.name, row.url]);
        const identityRows = new Map((identities?.results ?? []).map(row => [appearanceKey(row), row]));
        const qualityRows = new Map((quality?.results ?? []).map(row => [appearanceKey(row), row]));
        const programmeRows = new Map((edition.lineupWatch?.artists ?? edition.posterLineup?.artists ?? []).map(row => [appearanceKey({ ...row, url: row.url ?? edition.posterLineup?.source }), row.programme]));
        for (const result of spotifyPhotoReview.results) {
          const item = document.createElement('li');
          item.className = 'studio-band';
          item.dataset.category = result.category ?? 'pending';
          item.dataset.covered = result.category === 'existing' || (result.category === 'protected' && result.existing) ? 'yes' : 'no';
          item.dataset.reviewed = 'no';
          const photos = document.createElement('div'), body = document.createElement('div'), title = document.createElement('h4'), chip = document.createElement('span');
          photos.className = 'studio-band-photos'; body.className = 'studio-band-body'; title.textContent = result.name.toUpperCase();
          chip.className = 'studio-chip'; chip.textContent = result.searchState ? searchLabels[result.searchState] : labels[result.status] ?? 'Pendiente';
          if (result.category === 'existing' || result.category === 'accredited') chip.dataset.state = 'checked';
          if (result.category === 'conflict') chip.dataset.state = 'conflict';
          body.append(title, chip);
          const programme = programmeRows.get(appearanceKey(result));
          if (programme?.date || programme?.stage) { const info = document.createElement('p'); info.textContent = [programme.date, programme.stage].filter(Boolean).join(' · '); body.append(info); }
          const match = identityRows.get(appearanceKey(result));
          if (match) { const info = document.createElement('p'); info.textContent = ({ linked: 'Ficha vinculada', 'verified-spotify': 'Identidad acreditada', review: 'Posible ficha previa', conflict: 'Conflicto de identidad', new: 'Sin ficha coincidente' })[match.status] ?? 'Identidad pendiente'; body.append(info); }
          const links = result.spotifyUrl ? [{name: 'Ver en Spotify', spotifyUrl: result.spotifyUrl, thumbnailUrl: result.thumbnailUrl}] : result.candidates ?? [];
          const fallback = officialLink(result.fallbackPhoto || (result.status === 'protected' ? result.preferredPhoto : ''));
          const placeholder = text => { const el = document.createElement('div'); el.className = 'studio-photo-placeholder'; el.textContent = text; return el; };
          let candidateImage;
          const displayFallback = fallback && (!result.spotifyUrl || !spotifyImage(result.thumbnailUrl));
          if (displayFallback) {
            const holder = document.createElement('div'); holder.className = 'studio-photo';
            const img = document.createElement('img'); img.src = fallback; img.alt = `Foto alternativa de ${result.name}`; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
            const caption = document.createElement('span'); caption.className = 'studio-photo-link'; caption.textContent = result.status === 'protected' ? 'Foto protegida' : 'Foto alternativa';
            img.addEventListener('error', () => img.replaceWith(placeholder('Foto alternativa no accesible')), { once: true }); holder.append(img, caption); photos.append(holder);
          }
          for (const candidate of links) {
            if (!validSpotify(candidate.spotifyUrl)) continue;
            const link = makeLink(candidate.spotifyUrl, ''), caption = document.createElement('span');
            caption.className = 'studio-photo-link'; caption.textContent = result.spotifyUrl ? 'Ver en Spotify' : `${candidate.name} · Spotify${candidate.existingVerifiedArtistId ? ' · ID previo' : ''}`;
            const src = spotifyImage(candidate.thumbnailUrl);
            if (!src && displayFallback && result.spotifyUrl) { link.append(caption); body.append(link); continue; }
            if (src) {
              const image = document.createElement('img'); image.alt = `${result.status === 'spotify' ? 'Foto' : 'Foto candidata por revisar'} de ${result.name} en Spotify`;
              image.loading = 'lazy'; image.referrerPolicy = 'no-referrer'; image.src = src;
              image.addEventListener('error', () => image.replaceWith(placeholder('Imagen no accesible')), { once: true });
              link.append(image); candidateImage = image;
            } else link.append(placeholder('Sin miniatura'));
            link.append(caption); photos.append(link);
          }
          if (!photos.children.length) photos.append(placeholder('Sin fotografía disponible'));
          const unique = result.candidates?.length === 1 ? result.candidates[0] : undefined;
          const qualityConflict = qualityRows.get(appearanceKey(result))?.issues.some(i => i.severity === 'error' && ['spotifyUrl', 'imageUrl'].includes(i.field));
          if (result.category === 'candidate' && (match?.status === 'conflict' || qualityConflict || (unique && photoOwners.get(unique.spotifyUrl) > 1))) {
            const notice = document.createElement('p'); notice.textContent = 'Revisión individual necesaria: ID compartido o conflicto de identidad/foto.'; body.append(notice);
          }
          if (result.category === 'candidate' && result.status === 'needs-identity' && result.searchState === 'candidate-photo' && unique?.hasPhoto && validSpotify(unique.spotifyUrl) && photoOwners.get(unique.spotifyUrl) === 1 && candidateImage && match?.status !== 'conflict' && !qualityConflict) {
            const label = document.createElement('label'), input = document.createElement('input'), reviewed = document.createElement('span'), undo = document.createElement('button');
            input.type = 'checkbox'; input.disabled = true; input.setAttribute('aria-label', `Seleccionar foto candidata de ${result.name}`);
            label.append(input, ' Seleccionar foto'); reviewed.className = 'studio-chip studio-reviewed'; reviewed.dataset.state = 'checked'; reviewed.textContent = 'Revisada por mí · no guardada'; reviewed.hidden = true;
            undo.type = 'button'; undo.className = 'studio-action studio-undo'; undo.textContent = 'Deshacer revisión'; undo.hidden = true;
            input.addEventListener('change', updateSelection);
            candidateImage.addEventListener('load', () => { if (item.dataset.reviewed !== 'yes') input.disabled = false; updateSelection(); });
            candidateImage.addEventListener('error', () => { input.checked = false; input.disabled = true; item.dataset.reviewed = 'no'; label.hidden = false; reviewed.hidden = true; undo.hidden = true; filterPhotoRows(); });
            if (candidateImage.complete && candidateImage.naturalWidth > 0) input.disabled = false;
            undo.addEventListener('click', () => { item.dataset.reviewed = 'no'; input.disabled = false; label.hidden = false; reviewed.hidden = true; undo.hidden = true; filterPhotoRows(); });
            body.append(label, reviewed, undo);
          }
          item.append(photos, body);
          photoResults.append(item);
        }
        photoReview.hidden = !spotifyPhotoReview.results.length;
        filterPhotoRows();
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
    spotifyBadge.textContent = data.spotifyConfigured ? 'Configurado' : 'No configurado';
    spotifyBadge.className = `status-badge ${data.spotifyConfigured ? 'status-online' : 'status-warning'}`;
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

// Test secure fetch endpoint for SSRF
async function testUrl() {
  const url = document.getElementById('targetUrl').value;
  const consoleOutput = document.getElementById('consoleOutput');
  consoleOutput.textContent = 'Enviando petición a la cola de verificación del servidor...\n';

  try {
    const res = await fetch('/api/fetch-url', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ url })
    });

    const data = await res.json();
    if (res.ok) {
      consoleOutput.textContent = `Petición EXITOSA.\n` +
        `HTTP Status: ${data.status}\n` +
        `Content-Type: ${data.contentType}\n` +
        `Extracto del Body Sanitizado:\n${data.body}`;
    } else {
      consoleOutput.textContent = `Petición BLOQUEADA / ERROR:\n${data.error}`;
    }
  } catch (err) {
    consoleOutput.textContent = `Error al comunicar con la API: ${err.message}`;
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

async function uploadSelectedResources(importId, resources, logsDiv) {
  validateSelectedResources(resources);
  for (const { type, file } of resources) {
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
  if (hasSocial) sources.push(`RRSS: ${item.socialSource || 'verificada'}`);
  return sources.length
    ? `<span class="metadata-sources">${sources.map(escapeHtml).join(' · ')}</span>`
    : '';
}

async function startImport() {
  const url = document.getElementById('importUrl').value;
  const aftermovieUrl = document.getElementById('importAftermovieUrl').value.trim();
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
      body: JSON.stringify({ url, aftermovieUrl })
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
      body: JSON.stringify({ importId: activeImportId })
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
    const res = await fetch(`/api/import/status/${activeImportId}`);
    if (!res.ok) return;
    const data = await res.json();

    stateSpan.textContent = data.state;
    logsDiv.textContent = data.logs.join('\n');
    // Scroll logs to bottom
    logsDiv.scrollTop = logsDiv.scrollHeight;

    if (data.state === 'PENDIENTE_REVISION') {
      clearInterval(statusPollInterval);
      renderReviewTable(data.result, data.resources || []);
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
    editionSummary.textContent = `${edition.name} · ${edition.startDate} → ${edition.endDate} · ${edition.location || ''} · ID: ${edition.id || ''}${aftermovieSummary}`;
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

  if (!result || !result.lineup || result.lineup.length === 0 || !edition || !edition.id || !edition.startDate || !edition.endDate) {
    tbody.innerHTML = '<tr><td colspan="14" style="text-align:center; padding:15px;">No se detectaron actuaciones.</td></tr>';
    return;
  }

  reviewLineup = result.lineup;
  result.lineup.forEach((item, index) => {
    const tr = document.createElement('tr');
    tr.style.borderBottom = '1px solid var(--border-color)';
    
    // Highlight if Spotify ID is missing
    if (!item.spotifyId) {
      tr.style.backgroundColor = 'rgba(245, 158, 11, 0.05)';
    }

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
      not_configured: ['No configurado', '#9ca3af'],
      auth_error: ['Credenciales inválidas', '#ef4444'],
      api_error: ['Error temporal', '#ef4444']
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
      <td style="padding: 8px; color: #9ca3af;">${item.spotifyPopularity !== undefined ? item.spotifyPopularity : '-'}</td>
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
  const errors = quality.filter(row => row.issues.some(issue => issue.severity === 'error'));
  currentPreviewHash = errors.length ? '' : preview?.previewHash || '';
  checkbox.checked = false;
  checkbox.disabled = !currentPreviewHash;

  if (!preview || !Array.isArray(preview.artists)) {
    summary.textContent = 'No se pudo generar la comparación. Pulsa “Actualizar comparación”.';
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
    if (!value('stage')) issues.push('sin escenario');
    if (!validTime(value('startTime')) || !validTime(value('endTime'))) issues.push('hora inválida');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) issues.push('fecha no ISO');
    else if (startDate && endDate && (day < startDate || day > endDate)) {
      issues.push(`${day} fuera de ${startDate}–${endDate}`);
    }

    const validationCell = row.querySelector('[data-field="validation"]');
    validationCell.textContent = issues.length ? `Fila ${rowIndex + 1}: ${issues.join('; ')}` : 'Correcta';
    validationCell.style.color = issues.length ? '#fca5a5' : '#10b981';
    if (issues.length) {
      invalidRows++;
      row.style.backgroundColor = 'rgba(239, 68, 68, 0.12)';
    } else if (!value('spotifyId')) {
      row.style.backgroundColor = 'rgba(245, 158, 11, 0.05)';
    } else {
      row.style.backgroundColor = '';
    }
  });

  const summary = document.getElementById('reviewValidation');
  summary.style.display = invalidRows ? 'block' : 'none';
  summary.textContent = invalidRows ? `${invalidRows} actuación(es) requieren corrección. Las filas aparecen resaltadas en rojo.` : '';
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
