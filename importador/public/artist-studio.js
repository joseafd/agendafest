(() => {
  const search = document.getElementById('artistSearchForm');
  if (!search) return;
  const node = id => document.getElementById(id);
  const editor = node('artistEditor');
  const matches = node('artistMatches');
  const status = node('artistStatus');
  const feedback = node('artistSaveStatus');
  const save = node('artistSave');
  const sourceName = node('artistSourceName');
  const sourceUrl = node('artistSourceUrl');
  const fields = new Map();
  let state;
  let requestVersion = 0;
  let intakeContext;

  async function request(url, options) {
    const response = await fetch('/api/artists' + url, options);
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'No se pudo acceder al directorio.');
    return body;
  }

  function verificationLink(anchor, value) {
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' && !url.username && !url.password) {
        anchor.href = url.href;
        anchor.hidden = false;
        return;
      }
    } catch { /* field does not contain a link */ }
    anchor.removeAttribute('href');
    anchor.hidden = true;
  }

  function renderEditor(result, message = '') {
    state = result;
    const artist = result.artist;
    const container = node('artistEditorFields');
    fields.clear();
    container.replaceChildren();
    node('artistEditorTitle').textContent = artist?.fields.displayName || artist?.name || 'Nueva ficha de banda';
    const quality = node('artistQuality');
    quality.replaceChildren();
    quality.hidden = !artist;
    if (artist) {
      const summary = document.createElement('p');
      const issues = result.quality ?? [];
      summary.textContent = `Control local: ${issues.filter(i => i.severity === 'error').length} errores, ${issues.filter(i => i.severity === 'review').length} advertencias y ${issues.filter(i => i.severity === 'pending').length} pendientes. No certifica el contenido.`;
      quality.append(summary);
      const list = document.createElement('ul');
      for (const issue of issues) {
        const row = document.createElement('li');
        row.textContent = `${result.fields[issue.field]?.[0] ?? issue.field}: ${issue.message}${issue.protected ? ' (protegido)' : ''}${issue.related?.length ? ' · ' + issue.related.map(a => a.name).join(', ') : ''}`;
        list.append(row);
      }
      quality.append(list);
    }
    for (const [key, [title, limit]] of Object.entries(result.fields)) {
      const group = document.createElement('div');
      group.className = 'form-group';
      const label = document.createElement('label');
      const input = document.createElement(key === 'description' ? 'textarea' : 'input');
      const isUrl = key.endsWith('Url') || key === 'officialWebsite';
      // Existing malformed legacy links must not prevent editing unrelated
      // fields; changed links are validated on the server.
      if (input.tagName === 'INPUT') input.type = 'text';
      if (isUrl) input.inputMode = 'url';
      input.id = `artist-field-${key}`;
      input.maxLength = limit;
      input.value = artist?.fields[key] ?? '';
      if (key === 'genre') input.placeholder = 'Ej.: Metal progresivo, Post-metal';
      label.htmlFor = input.id;
      label.textContent = title;
      group.append(label, input);
      if (isUrl) {
        const anchor = document.createElement('a');
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.textContent = 'Abrir para comprobar';
        anchor.setAttribute('aria-label', `Abrir ${title} para comprobar`);
        verificationLink(anchor, input.value);
        input.addEventListener('input', () => verificationLink(anchor, input.value));
        group.append(anchor);
      }
      const lockLine = document.createElement('div');
      const lock = document.createElement('input');
      lock.type = 'checkbox';
      lock.checked = artist?.locked.includes(key) ?? false;
      lock.setAttribute('aria-label', `${title}: verificado y bloqueado`);
      const lockLabel = document.createElement('label');
      lockLabel.append(lock, document.createTextNode(' Verificado y bloqueado'));
      lockLine.append(lockLabel);
      group.append(lockLine);
      container.append(group);
      fields.set(key, { input, lock, initial: input.value, initialLock: lock.checked });
    }
    const sources = node('artistSources');
    sources.replaceChildren();
    for (const source of artist?.sources ?? []) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.textContent = source.name + ' · ' + new URL(source.url).hostname;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      verificationLink(link, source.url);
      item.append(link);
      sources.append(item);
    }
    sourceName.value = '';
    sourceUrl.value = '';
    sourceName.required = sourceUrl.required = !artist;
    node('artistHomonymReview').hidden = !!artist;
    node('artistHomonymUrl').value = '';
    node('artistHomonymReason').value = '';
    status.textContent = '';
    feedback.textContent = message;
    editor.hidden = false;
  }

  async function open(id, focusEditor = true, context) {
    const current = ++requestVersion;
    status.textContent = 'Abriendo ficha…';
    try {
      const result = await request('/' + encodeURIComponent(id));
      if (current !== requestVersion) return;
      renderEditor(result);
      intakeContext = context;
      if (context && (result.artist?.id === id || (id==='new' && !result.artist))) {
        sourceName.value = context.name; sourceUrl.value = context.url;
        for(const [key,value] of Object.entries(context.draft??{})) {
          const field=fields.get(key); const explicitPhoto=!!context.replaceProtectedPhoto && key==='imageUrl' && !!result.artist && (field?.lock.checked || result.artist.fields?.imageUrl===null);
          if(!field || !value || (!explicitPhoto && (field.lock.checked || result.artist?.fields?.[key]===null))) continue;
          if(field.initial && key!=='imageUrl') continue;
          field.input.value=value; field.input.dispatchEvent(new Event('input'));
        }
        feedback.textContent = `Propuesta: ${context.evidence}. Revisa los datos y pulsa Guardar ficha para conservarlos en el directorio local.`;
        editor.scrollIntoView?.({ block: 'start' });
      }
      if (context?.replaceProtectedPhoto) node('artist-field-imageUrl').focus();
      else if (focusEditor) node('artist-field-displayName').focus();
    } catch (error) {
      if (current === requestVersion) status.textContent = error.message;
    }
  }

  document.addEventListener('agendafest:open-artist-intake', event => {
    const detail = event.detail;
    if (!detail?.id || !detail.name || !detail.url || !detail.evidence || save.disabled) return;
    const dirty = state && ([...fields.values()].some(field => field.input.value !== field.initial || field.lock.checked !== field.initialLock) || sourceName.value || sourceUrl.value);
    if (dirty && !window.confirm('Hay cambios sin guardar en el editor de bandas. ¿Abrir otra ficha y descartar esos cambios?')) return;
    void open(detail.id, false, detail);
  });

  search.addEventListener('submit', async event => {
    event.preventDefault();
    const current = ++requestVersion;
    status.textContent = 'Buscando…';
    matches.replaceChildren();
    try {
      const result = await request('?q=' + encodeURIComponent(node('artistSearch').value));
      if (current !== requestVersion) return;
      for (const artist of result.artists) {
        const row = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-secondary';
        button.textContent = [artist.name, artist.country, artist.genre].filter(Boolean).join(' · ');
        button.addEventListener('click', () => { if (!save.disabled) void open(artist.id); });
        row.append(button);
        if (artist.locked) row.append(document.createTextNode(` · ${artist.locked} campo(s) bloqueado(s)`));
        matches.append(row);
      }
      status.textContent = result.total ? `${result.total} coincidencia(s). Selecciona la ficha que corresponda.` : 'No hay coincidencias. Puedes crear una ficha si has comprobado la identidad.';
    } catch (error) {
      if (current === requestVersion) status.textContent = error.message;
    }
  });

  node('artistNew').addEventListener('click', () => { if (!save.disabled) void open('new'); });
  editor.addEventListener('submit', async event => {
    event.preventDefault();
    if (!state || save.disabled) return;
    const current = state;
    const context = intakeContext;
    const patch = {};
    const locked = [];
    for (const [key, { input, lock, initial }] of fields) {
      if (input.value !== initial) patch[key] = input.value.trim() || null;
      if (lock.checked) locked.push(key);
    }
    save.disabled = true;
    feedback.textContent = 'Guardando…';
    try {
      const result = await request('/' + (state.artist?.id || 'new'), {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision: current.revision, patch, locked, source: sourceName.value || sourceUrl.value ? {
          name: sourceName.value, url: sourceUrl.value,
        } : null, distinctIdentity: !state.artist && node('artistHomonymUrl').value ? { url: node('artistHomonymUrl').value, reason: node('artistHomonymReason').value } : undefined }),
      });
      if (state === current) {
        renderEditor(result, 'Ficha guardada en local. Pendiente de publicación en la web.');
        if (context && (result.artist?.id === context.id || context.id==='new') && result.artist.sources?.some(source =>
          source.name.trim() === context.name.trim() && source.url.replace(/\/$/, '') === context.url.replace(/\/$/, ''))) {
          document.dispatchEvent(new CustomEvent('agendafest:intake-artist-saved', { detail: { source: { name: context.name, url: context.url }, artist: result.artist, protectedPhotoSaved: !!context.replaceProtectedPhoto && result.artist.fields?.imageUrl===context.draft?.imageUrl } }));
        }
        intakeContext = undefined;
      }
    } catch (error) {
      if (state === current) feedback.textContent = error.message;
    } finally { save.disabled = false; }
  });
})();
