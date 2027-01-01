// Injected by test runners into a new disposable device only.
(async () => {
  const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
  const issues=[];
  addEventListener('error',e=>issues.push((e.error?.name||'load')+':'+e.lineno));
  addEventListener('unhandledrejection',e=>issues.push(e.reason?.name||'promise'));
  for (let i=0;i<120 && !document.querySelector('#account-title');i++) {
    document.querySelector('.af-session')?.click();
    await wait(250);
  }
  if (!document.querySelector('#account-title') || !document.querySelector('input[type=email]')) throw Error(['account',window.Capacitor?.getPlatform?.(),location.protocol,location.pathname.length,
    document.readyState,document.querySelector('#root')?.childElementCount,
    ...['#af-start','.af-shell','.af-session','#account-title','input[type=email]'].map(sel=>!!document.querySelector(sel)),...issues].join('|'));
  const vault=(method,options={})=>window.Capacitor.nativePromise('AgendaFestVault',method,options);
  if ((await vault('read')).value) throw Error('occupied');
  try {
    for (const value of ['af-smoke-one','af-smoke-two']) {
      await vault('write',{value});
      if ((await vault('read')).value!==value) throw Error('read');
    }
  } finally { await vault('clear'); }
  if ((await vault('read')).value || localStorage.getItem('af:pilot:session')) throw Error('clear');
  const originalFetch=window.fetch;
  window.fetch=(url,...args)=>String(url).startsWith('https://api.counterapi.dev/')
    ? Promise.resolve(new Response('{}')) : originalFetch.call(window,url,...args);
  document.querySelector('.pilot-account').close();
  await wait(300);
  const restored=localStorage.getItem('af-smoke-phase')==='saved';
  const until=async (name,find)=>{
    for(let i=0;i<100;i++){
      const item=find();
      if(item) return item;
      await wait(100);
    }
    throw Error(name);
  };
  const button=(pattern)=>Array.from(document.querySelectorAll('button')).find(b=>
    !b.closest('[hidden]') && pattern.test((b.getAttribute('aria-label')||b.textContent).trim()));
  const click=async pattern=>{
    (await until(String(pattern),()=>button(pattern))).click();
    await wait(150);
  };
  const nav=async name=>{
    await click(new RegExp('^'+name+'
})().catch(error=>{window.afSmoke='failed-'+String(error.message).slice(0,150);});
,'i'));
    await until(name,()=>document.querySelector('.af-pillar-nav [aria-current=page]')?.getAttribute('aria-label')===name);
  };
  await nav('Inicio');
  await nav('Mis amigos');
  await nav('Mis bandas');
  await nav('Mis festivales');
  await click(/^Explorar$/);
  await click(/^Karmøygeddon Metal Festival .*2027/);
  await click(/^Horarios$/i);
  const selected=name=>new RegExp('^Quitar de Mi agenda: '+name+' ·','i');
  const save=name=>new RegExp('^Guardar en Mi agenda: '+name+' ·','i');
  await click(/^Sylosis22:05/i);
  const favorite=()=>document.querySelector('.af-band-quick-follow[aria-label="Seguir banda"]');
  const heart=await until('favorite',favorite);
  if(heart.getAttribute('aria-pressed')!==String(restored)) throw Error('favorite persistence');
  if(!restored) heart.click();
  await until('follow',()=>favorite()?.getAttribute('aria-pressed')==='true');
  await click(/Volver al cartel/i);
  if(!restored){
    await click(save('Sylosis'));
    await click(save('Fury'));
    await until('overlap',()=>document.querySelector('.af-clash')?.textContent.includes('5 minutos de solape'));
    await click(/^Cancelar$/);
    if(!button(selected('Sylosis')) || !button(save('Fury'))) throw Error('cancel');
    await click(save('Fury'));
    await click(/^Mantener todas$/);
  }
  for(const name of ['Sylosis','Fury']) await until('plan '+name,()=>button(selected(name)));
  await nav('Mi agenda');
  await click(/^Karmøygeddon .*2 actuaciones guardadas/i);
  await until('agenda',()=>['sylosis','fury'].every(name=>
    document.querySelector('.af-personal-agenda')?.textContent.toLowerCase().includes(name)));
  if(!restored) localStorage.setItem('af-smoke-phase','saved');
  await wait(500);
  window.afSmoke=restored?'passed':'saved';
})().catch(error=>{window.afSmoke='failed-'+String(error.message).slice(0,150);});
