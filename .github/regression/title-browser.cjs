// The CI runner uses the installed Google Chrome and a disposable mobile context.
// No real saves, credentials, or ROM uploads are used.
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');
const base = process.env.KM_TEST_URL || 'http://127.0.0.1:18729/';
(async()=>{
  const browser = await chromium.launch({executablePath:process.env.KM_CHROME || '/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--mute-audio']});
  try {
    const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const page = await context.newPage();
    const requests = [], errors = [];
    page.on('request',r=>requests.push(new URL(r.url()).pathname));
    page.on('pageerror',e=>errors.push(String(e)));
    // Audio is outside this regression's scope. Keep every request local.
    await page.route('**/*',r=>{
      const url=new URL(r.request().url());
      return url.origin!==new URL(base).origin || /\.(mp3|ogg|wav|m4a|flac|mid|aac)$/i.test(url.pathname) ? r.abort() : r.continue();
    });
    page.setDefaultTimeout(120000);
    await page.goto(base);
    await page.locator('#entry-begin').filter({hasText:'點按開始'}).tap();
    await page.locator('#entry-skip').tap();
    await page.locator('#entry-next').filter({hasText:'開始'}).tap();
    const options = page.locator('#entry-options');
    await options.getByRole('button',{name:'從頭開始',exact:true}).waitFor({state:'visible'});
    const labels = await options.getByRole('button').allTextContents();
    for(const label of ['從中斷處繼續','讀取記錄','從頭開始','刪除記錄','自由模式','通關特典 Max'])assert.ok(labels.includes(label),label);
    assert.equal(requests.some(p=>p.endsWith('/site.bundle.mjs')),false,'campaign runtime must not be fetched on cold title/main menu');
    console.log('PASS normal cold mobile title, menu controls and lazy campaign boundary');

    // Drive the actual title module against its real document using a synthetic
    // loading/tactical ownership transition; the user has no saves in this context.
    const ownership = await page.evaluate(async()=>{
      const module=await import('./entry/title-handoff.mjs?v=1');
      const e=document.getElementById('entry-shell'),f=document.getElementById('battle-workspace');
      const panel=document.getElementById('presentation-loading'),cancel=document.getElementById('presentation-loading-cancel');
      const oldField=f.hidden,oldPanel=panel.hidden,oldCancel=cancel.hidden;
      const copy=e.cloneNode(true);
      try{
        const finish=module.keepResumeMenuInView(document,copy);
        const host=document.getElementById('title-resume-view');
        const isolated=host.inert && host.shadowRoot.getElementById('entry-shell')===copy && document.querySelectorAll('#entry-shell').length===1;
        panel.hidden=false;cancel.hidden=false;
        await Promise.resolve();
        f.hidden=false;
        await Promise.resolve();
        const released=!document.getElementById('title-resume-view') && e.hasAttribute('data-stale-tactical-title');
        finish();
        return {isolated,released};
      }finally{f.hidden=oldField;panel.hidden=oldPanel;cancel.hidden=oldCancel;}
    });
    assert.deepEqual(ownership,{isolated:true,released:true});
    await page.waitForFunction(()=>!document.getElementById('entry-shell').hasAttribute('data-stale-tactical-title'));
    console.log('PASS synthetic tactical resume ownership on real mobile DOM, isolated title and cleanup');

    await options.getByRole('button',{name:'從頭開始',exact:true}).tap();
    await options.getByRole('button',{name:'立即開始遊戲',exact:true}).tap();
    await page.waitForFunction(()=>!document.body.classList.contains('title-only') && !document.body.classList.contains('title-hydrating') && document.getElementById('title-handoff').hidden);
    assert.ok(requests.some(p=>p.endsWith('/site.bundle.mjs')),'actual runtime loaded only after launch');
    assert.equal(await page.locator('#app-error').isVisible(),false);
    assert.equal(await page.locator('#entry-error').isVisible(),false);
    assert.equal(await options.getByRole('button',{name:'從頭開始',exact:true}).count(),0);
    await page.locator('#entry-next').waitFor({state:'visible'});
    assert.deepEqual(errors,[]);
    console.log('PASS real new-game chapter opening, title released, no page errors');
    await context.close();
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
