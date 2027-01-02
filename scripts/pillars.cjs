const {chromium}=require('playwright-core');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
  try {
    for(const width of [360,400,440]){
      const page=await browser.newPage({viewport:{width,height:880},locale:'es-ES',hasTouch:true,isMobile:true,serviceWorkers:'block'});
      page.setDefaultTimeout(12000);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.name));
      const origin='https://piloto.agendafest.app';
      // No requests leave this browser context. Serve the built assets under the expected origin.
      await page.route('**/*',async route=>{
        const url=new URL(route.request().url());
        if(url.hostname.endsWith('.supabase.co')){
          const user={id:'test-id',email:'test@example.invalid'};
          const answers={
            '/auth/v1/verify':{user,access_token:'test',refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600},
            '/rest/v1/rpc/af_cuenta':{owner:user.id,data:{},version:0},
            '/rest/v1/rpc/af_amigos':{self:'Cuenta de ensayo',friends:[],pending:[],preview:route.request().postDataJSON()?.accion==='ver'?'Amiga de ensayo':null},
            '/rest/v1/rpc/af_social':{edition:route.request().postDataJSON()?.ed,attendanceVisible:false,bandsVisible:false,friends:[],blocked:[]},
            '/rest/v1/rpc/af_quedadas':[]
          };
          if(answers[url.pathname]) return route.fulfill({json:answers[url.pathname],headers:{'access-control-allow-origin':origin}});
        }
        if(url.origin!==origin) return route.abort();
        const file=path.resolve('dist','.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
        if(!file.startsWith(path.resolve('dist')+path.sep)) return route.abort();
        try {await route.fulfill({path:file});} catch {await route.abort();}
      });
      await page.goto(origin+'/');
      const nav=page.locator('.af-pillar-nav');
      const button=name=>page.getByRole('button',{name,exact:typeof name==='string'}).first();
      const go=async name=>{
        await nav.getByRole('button',{name,exact:true}).click();
        await nav.locator('[aria-current=page][aria-label="'+name+'"]').waitFor();
        await page.waitForTimeout(600);
        const metrics=await page.evaluate(()=>{
          const visible=[...document.querySelectorAll('button,input')].filter(e=>e.getClientRects().length);
          const small=visible.filter(e=>Math.min(e.offsetHeight,e.offsetWidth)<40);
          return {overflow:document.documentElement.scrollWidth-innerWidth,
            small:small.length,examples:small.slice(0,3).map(e=>[e.getAttribute('aria-label')||e.textContent.slice(0,22),e.offsetWidth,e.offsetHeight]),
            nav:[...document.querySelectorAll('.af-pillar-nav button')].map(e=>[e.offsetWidth,e.offsetHeight]),
            text:document.querySelector('.af-shell-body').innerText.trim().slice(0,170)};
        });
        console.log('AF_SCREEN',width,name,JSON.stringify(metrics));
        assert.ok(metrics.overflow<=1);
      };
      await go('Mis amigos');
      await nav.locator('.af-session').click();
      await page.locator('input[type=email]').waitFor();
      await page.keyboard.press('Escape');
      await go('Mis bandas');
      await button('Seguidas').waitFor();
      await button('Buscar banda').click();
      await page.getByRole('searchbox',{name:'Buscar banda'}).waitFor();
      assert.equal(await page.evaluate(()=>document.activeElement.type),'search');
      await go('Mi agenda');
      await go('Mis festivales');
      await button('Explorar festivales').waitFor();
      await button('Histórico').click();
      await button('Explorar').click();
      await button(/^Karmøygeddon Metal Festival .*2027/).click();
      await button(/^Horarios$/i).click();
      await button(/^Guardar en Mi agenda: Sylosis · 22:05/i).click();
      await button(/^Guardar en Mi agenda: Fury · 23:05/i).click();
      await page.getByText('5 minutos de solape',{exact:true}).first().waitFor();
      await button('Mantener todas').click();
      await page.reload();
      await go('Mi agenda');
      await button(/^Revisar solapes · Karmøygeddon/i).click();
      await page.locator('.af-agenda-conflicts:focus').filter({hasText:'5 min'}).waitFor();
      await page.locator('.af-personal-agenda').filter({hasText:/Sylosis/i}).filter({hasText:/Fury/i}).first().waitFor();
      await go('Mis amigos');
      await button('Acceder a mi cuenta').click();
      await page.locator('input[type=email]').fill('test@example.invalid');
      await button('Ya tengo un código').click();
      await page.locator('input[name=code]').fill('123456');
      await button('Confirmar y entrar').click();
      await nav.locator('.af-session[data-signed=true]').waitFor();
      await nav.locator('[aria-current=page][aria-label="Mis amigos"]').waitFor();
      await page.getByText(/Solo tú puedes ver tu agenda completa/).waitFor();
      // Same document, including a second invitation with the friends view mounted.
      await go('Mi agenda');
      for(const digit of ['a','b']){
        await page.goto(origin+'/#amigo='+digit.repeat(64));
        await page.getByRole('heading',{name:/Invitación de Amiga de ensayo/}).waitFor();
        assert.equal(page.url(),origin+'/');
        await button('Rechazar').click();
        await button('Crear invitación').waitFor();
      }
      assert.deepEqual(errors,[]);
      console.log('AF_PILLARS_OK',width);
      await page.close();
    }
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
