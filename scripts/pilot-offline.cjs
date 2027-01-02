const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  try {
    const context=await browser.newContext({locale:'es-ES',viewport:{width:400,height:880}});
    const page=await context.newPage();
    page.setDefaultTimeout(20000);
    await page.goto('http://127.0.0.1:8510/');
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    const button=name=>page.getByRole('button',{name,exact:typeof name==='string'}).first();
    await button('Mis festivales').click();
    await button('Explorar').click();
    await button(/^Karmøygeddon Metal Festival .*2027/).click();
    await button(/^Horarios$/i).click();
    await button(/^Guardar en Mi agenda: Sylosis · 22:05/i).click();
    await button(/^Quitar de Mi agenda: Sylosis/i).waitFor();
    const poster='/images/cartelkarmygeddonmetalfestival2027.jpg';
    const pack=action=>page.evaluate(({action,poster})=>new Promise((resolve,reject)=>{
      const channel=new MessageChannel();
      const timer=setTimeout(()=>reject(Error('edition pack timeout')),15000);
      channel.port1.onmessage=({data})=>{clearTimeout(timer);channel.port1.close();resolve(data);};
      navigator.serviceWorker.controller.postMessage({
        type:'af-edition',edition:'karm-ygeddon-metal-festival-2027',images:[poster],action
      },[channel.port2]);
    }),{action,poster});
    assert.equal((await pack('save')).status,'ready');
    await context.setOffline(true);
    const response=await page.reload();
    assert.ok(response.fromServiceWorker());
    await button('Mi agenda').click();
    await button(/^Karmøygeddon .*1 actuación guardada/i).click();
    await page.locator('.af-personal-agenda').filter({hasText:/Sylosis/i}).first().waitFor();
    assert.equal((await pack('status')).status,'ready');
    assert.ok(await page.evaluate(async path=>{
      const response=await fetch(path);
      if(navigator.onLine || !response.ok) return false;
      const image=await createImageBitmap(await response.blob());
      const valid=image.width>0 && image.height>0;
      image.close();
      return valid;
    },poster));
    // Simulate eviction only inside this disposable browser context.
    await page.evaluate(async path=>{
      for(const key of await caches.keys()){
        if(key.startsWith('agendafest-public-media-')) await (await caches.open(key)).delete(path);
      }
    },poster);
    assert.equal((await pack('status')).status,'partial');
    await context.setOffline(false);
    assert.equal((await pack('save')).status,'ready');
    console.log('AF_PILOT_OFFLINE_OK poster decoded, eviction detected and repaired');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
