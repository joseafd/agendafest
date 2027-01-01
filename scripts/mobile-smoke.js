// Injected by test runners into a new disposable device only.
(async () => {
  const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
  for (let i=0;i<120 && !document.querySelector('#account-title');i++) {
    if (document.querySelector('#root button')) window.dispatchEvent(new Event('af-open-account'));
    await wait(250);
  }
  if (!document.querySelector('#account-title') || !document.querySelector('input[type=email]')) throw Error('account');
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
})().catch(error=>{window.afSmoke='failed-'+String(error.message).slice(0,40);});
