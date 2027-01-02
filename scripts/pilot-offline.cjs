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
    await context.setOffline(true);
    const response=await page.reload();
    assert.ok(response.fromServiceWorker());
    await button('Mi agenda').click();
    await button(/^Karmøygeddon .*1 actuación guardada/i).click();
    await page.locator('.af-personal-agenda').filter({hasText:/Sylosis/i}).first().waitFor();
    console.log('AF_PILOT_OFFLINE_OK');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
