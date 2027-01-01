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
  window.afSmoke='passed';
})().catch(error=>{window.afSmoke='failed-'+String(error.message).slice(0,150);});
