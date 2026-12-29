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
    // An actual mobile DOM and stylesheet, with synthetic battlefield cells.
    // No game session changes, RNG consumption, or legal action dispatch.
    const range=await page.evaluate(async()=>{
      const {projectBattleRangePreview,paintBattlePreviewCell}=await import('./engine/battle-range-preview.mjs?v=0.73.292');
      const actor={slotIndex:0,classIndex:0,state15:2,troops:400,position:{x:2,y:2}};
      const enemy={slotIndex:15,classIndex:0,state15:2,troops:200,position:{x:3,y:2}};
      const state={boardVisible:true,board:{width:5,height:5},units:[actor,enemy],transaction:{confirmed:true}};
      const choices={phase:'player',stage:'postmove_action_menu',selection:0,strategies:[{strategyIndex:5,rangeCode:2,usable:true,targets:[15]}]};
      const grid=document.createElement('div');grid.className='original-map-grid';document.body.append(grid);
      try{
        const cell=document.createElement('button');cell.className='map-cell legal-destination';cell.setAttribute('aria-label','座標 3，3');cell.setAttribute('aria-disabled','false');grid.append(cell);
        const map=projectBattleRangePreview({state,choices,mode:{type:'strategy',strategyIndex:5},targetSlot:15});
        paintBattlePreviewCell(cell,map.get('2,2'));
        const result={effect:cell.getAttribute('data-km-preview')?.includes('effect'),pointerEvents:getComputedStyle(cell,'::after').pointerEvents,border:getComputedStyle(cell,'::after').borderTopStyle,legal:cell.classList.contains('legal-destination'),disabled:cell.getAttribute('aria-disabled')};
        paintBattlePreviewCell(cell,undefined);
        result.cleared=!cell.hasAttribute('data-km-preview');return result;
      }finally{grid.remove()}
    });
    assert.deepEqual(range,{effect:true,pointerEvents:'none',border:'double',legal:true,disabled:'false',cleared:true});
    console.log('PASS shared battle preview layers in actual mobile CSS, no input interception');

    const outcome=await page.evaluate(async()=>{
      const {paintBattleOutcomePreview}=await import('./engine/battle-outcome-preview.mjs?v=0.73.294');
      const stats={攻撃力:160,防御力:140,auxiliary:8,知力:130,最大兵数:700,最大策略値:200};
      const actor={slotIndex:0,classIndex:0,level:45,status24:2,status25:2,status26:0,state15:2,troops:400,position:{x:2,y:2},stats};
      const enemy={...actor,slotIndex:15,troops:200,position:{x:3,y:2}};
      const state={boardVisible:true,board:{width:5,height:5,terrain:Array(25).fill(0),terrainDefense:[10]},units:[actor,enemy],configurationScale:1,weather:0};
      const choices={phase:'player',stage:'postmove_action_menu',selection:0,attackTargets:[15]};
      const args={state,choices,mode:{type:'attack'},targetSlot:15};
      const status=document.getElementById('game-target-status'),node=document.getElementById('km-battle-outcome-preview');
      const old=status.hidden;
      try{
        status.hidden=false;paintBattleOutcomePreview(document,args);
        const result={text:node.textContent.includes('首次攻擊')&&node.textContent.includes('命中率')&&node.textContent.includes('傷害'),shown:!node.hidden&&getComputedStyle(node).display!=='none'};
        const magic={...args,mode:{type:'strategy',strategyIndex:5},choices:{...choices,strategies:[{strategyIndex:5,usable:true,targets:[15]}]}};
        paintBattleOutcomePreview(document,magic);
        result.magic=node.textContent.includes('主目標')&&node.textContent.includes('命中時傷害')&&node.textContent.includes('其他受影響部隊另計')&&!node.hidden;
        status.hidden=true;result.hiddenWithTarget=getComputedStyle(node).display==='none';
        paintBattleOutcomePreview(document,{...args,locked:true});result.cleared=node.hidden&&!node.textContent;
        return result;
      }finally{status.hidden=old;paintBattleOutcomePreview(document,null)}
    });
    assert.deepEqual(outcome,{text:true,shown:true,magic:true,hiddenWithTarget:true,cleared:true});
    console.log('PASS shared outcome estimate in mobile DOM, clears on lock and target dismissal');
    const tempo=await page.evaluate(async()=>{
      const {BATTLE_TEMPO_KEY,createBattleTempoPreference,createBattleTempoSettings}=await import('./engine/battle-presentation-tempo.mjs?v=0.73.295');
      const selector=document.getElementById('setting-presentation-tempo');
      const before=localStorage.getItem(BATTLE_TEMPO_KEY);
      const saveKeys=Object.keys(localStorage).filter(k=>k!==BATTLE_TEMPO_KEY).map(k=>[k,localStorage.getItem(k)]);
      try{
        localStorage.removeItem(BATTLE_TEMPO_KEY);
        const p=createBattleTempoPreference(),ui=createBattleTempoSettings(selector,p);ui.open();
        const values=Array.from(selector.options,o=>o.value),initial=selector.value;
        selector.value='fast';ui.cancel();const cancelled=selector.value==='normal'&&localStorage.getItem(BATTLE_TEMPO_KEY)===null;
        selector.value='extreme';ui.apply();
        return {values,initial,cancelled,reloaded:createBattleTempoPreference().get(),saveUnchanged:saveKeys.every(([k,v])=>localStorage.getItem(k)===v)};
      }finally{if(before===null)localStorage.removeItem(BATTLE_TEMPO_KEY);else localStorage.setItem(BATTLE_TEMPO_KEY,before);selector.value='normal'}
    });
    assert.deepEqual(tempo,{values:['normal','fast','extreme'],initial:'normal',cancelled:true,reloaded:'extreme',saveUnchanged:true});
    console.log('PASS actual mobile settings selector, browser-only preference and cancel');
    // Real native animation surface with synthetic, immutable combat receipt.
    // No audio playback: collect cue identifiers only. Compare the same final
    // frame and cue order, not machine-dependent exact timing.
    const playback=await page.evaluate(async()=>{
      const {preparePhysicalScene}=await import('./assets/native-battle/physical-renderer.mjs?v=0.73.295');
      const actor={slotIndex:0,definitionIndex:235,classIndex:0,troops:400,maximumTroops:500,terrainId:0,position:{x:2,y:2},name:'測試甲'};
      const target={...actor,slotIndex:15,definitionIndex:236,position:{x:3,y:2},name:'測試乙'};
      const event={attacker:actor,defender:target,afterTroops:250,animationSeed:123,critical:false,missed:false};
      const original=JSON.stringify(event),scene=await preparePhysicalScene(event),canvas=document.createElement('canvas');
      const results=[];
      for(const normalSpeed of [1,2,3]){
        const cues=[];let last=-1;const start=performance.now();
        const success=await scene.play(canvas,{normalSpeed,sfx:id=>cues.push(id),onFrame:(_,i)=>{last=i}});
        results.push({success,last,cues,duration:performance.now()-start,pixels:canvas.toDataURL()});
      }
      const abort=new AbortController();abort.abort();
      const cancelled=await scene.play(canvas,{normalSpeed:3,signal:abort.signal});
      return {same:results.every(x=>x.success&&x.last===scene.plan.frames.length-1&&x.pixels===results[0].pixels&&JSON.stringify(x.cues)===JSON.stringify(results[0].cues)),faster:results[1].duration<results[0].duration*.85&&results[2].duration<results[0].duration*.7,unchanged:JSON.stringify(event)===original,cancelled};
    });
    assert.deepEqual(playback,{same:true,faster:true,unchanged:true,cancelled:false});
    console.log('PASS actual native physical animation at all three speeds, final frame/cue order and abort unchanged');
    const inventoryFixture=await page.evaluate(async()=>{
      const {inventoryBatchView,planInventoryBatch}=await import('./engine/town-inventory-batch.mjs?v=0.73.297');
      const {equipmentCompatible}=await import('./engine/town-equipment-preview.mjs?v=0.73.296');
      const {appendInventoryBatchControls}=await import('./engine/town-inventory-batch-ui.mjs?v=0.73.297');
      const {replayItemDefinition}=await import('./ng-plus/item-catalog.mjs');
      const p=structuredClone((await (await fetch('./assets/free-roam/free-roam-data.json')).json()).initialPersistentState);
      p.warehouseCounts=Array(255).fill(0);
      const rows=p.itemInstances.flatMap(({slotId,definitionId})=>{
        const item=replayItemDefinition(definitionId);if(!item)return [];
        const category=item.family<=15?0:item.family<=20?1:item.family<=22?2:3;
        p.warehouseCounts[slotId]=1+slotId%5;
        return [{itemSlotId:slotId,definitionId,nameJa:item.nameJa,category,count:p.warehouseCounts[slotId]}];
      });
      const view=inventoryBatchView({persistentState:p,stage:'owners',transaction:{type:'manage'},inventory:()=>rows,isAvailable:()=>true});
      const host=document.createElement('div');host.id='qa-equipment-host';document.body.append(host);
      window.__qaEquipment={p,original:JSON.stringify(p),rows,submissions:[]};
      appendInventoryBatchControls(document,host,view,{current:()=>true,submit:intent=>{
        const planned=planInventoryBatch(p,intent,{inspect:(id,owner)=>{
          const item=rows.find(r=>r.itemSlotId===id),actor=p.party.find(a=>a.definitionIndex===owner);
          return item&&actor?{...item,eligible:equipmentCompatible(actor.classIndex,item)}:null;
        }});
        if(planned.ok)window.__qaEquipment.submissions.push({intent,actions:planned.actions});
        return planned.ok?{applied:true}:{applied:false,reason:planned.reason};
      }});
      return {model:!!view.owners.find(a=>a.definitionIndex===0)?.equipmentModel,cart:rows.find(r=>r.definitionId===123)?.itemSlotId};
    });
    assert.equal(inventoryFixture.model,true);
    await page.locator('#qa-equipment-host').getByRole('button',{name:'裝備瀏覽及比較'}).tap();
    const equipment=page.locator('dialog.equipment-browser');await equipment.waitFor({state:'visible'});
    await equipment.getByLabel('兵種篩選').selectOption('18');
    await equipment.getByLabel('武將',{exact:true}).selectOption('0');
    await equipment.getByLabel('裝備分類').selectOption('2');
    await equipment.getByLabel('排序',{exact:true}).selectOption('count');
    await equipment.getByLabel('可裝備物品').selectOption(String(inventoryFixture.cart));
    assert.match(await equipment.locator('.equipment-comparison').innerText(),/移動力/);
    assert.match(await equipment.locator('.equipment-comparison tr').filter({hasText:'移動力'}).innerText(),/\+3/);
    assert.equal(await equipment.getByRole('button',{name:'確認'}).isVisible(),false);
    await equipment.getByRole('button',{name:'返回'}).tap();
    assert.equal(await page.evaluate(()=>JSON.stringify(window.__qaEquipment.p)===window.__qaEquipment.original),true);
    assert.equal(await page.evaluate(()=>window.__qaEquipment.submissions.length),0);
    const batchButton=page.locator('#qa-equipment-host').getByRole('button',{name:'批量配裝',exact:true});
    await batchButton.tap();
    let batch=page.locator('dialog.equipment-browser');
    await batch.getByLabel('武將',{exact:true}).selectOption('0');
    await batch.getByLabel('武器',{exact:true}).selectOption('0');
    await batch.getByLabel('武將',{exact:true}).selectOption('1');
    await batch.getByLabel('武器',{exact:true}).selectOption('0');
    assert.equal(await batch.getByRole('button',{name:'確認整批配裝'}).isEnabled(),false);
    await batch.getByLabel('武器',{exact:true}).selectOption('1');
    assert.equal(await batch.getByRole('button',{name:'確認整批配裝'}).isEnabled(),true);
    assert.match(await batch.locator('.equipment-batch-review').innerText(),/待確認變更：2 項/);
    await batch.getByRole('button',{name:'取消'}).tap();
    assert.equal(await page.evaluate(()=>window.__qaEquipment.submissions.length),0);
    await batchButton.tap();batch=page.locator('dialog.equipment-browser');
    await batch.getByLabel('武將',{exact:true}).selectOption('0');
    await batch.getByLabel('武器',{exact:true}).selectOption('0');
    await batch.getByLabel('武將',{exact:true}).selectOption('1');
    await batch.getByLabel('武器',{exact:true}).selectOption('1');
    await batch.getByRole('button',{name:'確認整批配裝'}).tap();
    const receipt=await page.evaluate(()=>({submissions:window.__qaEquipment.submissions,unchanged:JSON.stringify(window.__qaEquipment.p)===window.__qaEquipment.original}));
    assert.equal(receipt.unchanged,true);
    assert.equal(receipt.submissions.length,1);
    assert.deepEqual(receipt.submissions[0].actions,[{type:'equip',definitionIndex:0,itemSlotId:0},{type:'equip',definitionIndex:1,itemSlotId:1}]);
    await page.evaluate(()=>{document.getElementById('qa-equipment-host').remove();delete window.__qaEquipment;});
    console.log('PASS actual mobile equipment browser and batch staging: class/category filter, shortage, cancel, one final submit');
    // Real browser IndexedDB and localStorage, isolated synthetic save bank.
    const backupFixture=await page.evaluate(async()=>{
      const {createCampaignStorage}=await import('./campaign-storage.mjs?v=0.73.298');
      const {recordTextChecksum}=await import('./entry/local-record-codec.mjs');
      const {createPreviousRecordArchive,createIndexedRecordBackupBackend}=await import('./entry/previous-record-backup.mjs?v=0.73.298');
      const {mountPreviousRecordBackup}=await import('./entry/previous-record-backup-ui.mjs?v=0.73.298');
      const archive=createPreviousRecordArchive(createIndexedRecordBackupBackend());
      const key=n=>'kongming-first-battle.slot.v1.'+n;
      const make=v=>{const body=JSON.stringify({kind:'synthetic',v}),fields={version:1,innerCodeUnits:body.length,channel:'manual',turns:10};const prefix='KONGMING-DISPLAY-STATS/1\n',header=JSON.stringify({...fields,checksum:recordTextChecksum(prefix+JSON.stringify(fields)+'\n'+body)});return prefix+header.length+'\n'+header+body;};
      const a=make('a'),b=make('b'),suspend='kongming-first-battle.suspend.v1';
      for(let n=1;n<=5;n++)localStorage.removeItem(key(n));
      localStorage.setItem(suspend,'synthetic-suspend');
      const storage=createCampaignStorage(localStorage,{checksum:recordTextChecksum,onManualRecordReplaced:r=>archive.capture(r)});
      storage.setItem(key(1),a);storage.setItem(key(1),b);
      const copied=await archive.read(1);
      const host=document.createElement('details');host.id='qa-backup-host';host.open=true;document.body.append(host);
      window.__qaPrevious={a,b,key,archive,suspend};
      mountPreviousRecordBackup({document,parent:host,storage,archive,validate:r=>r.text===a?{label:'合成測試',text:r.text}:null,restore:(token,target)=>{if(storage.getItem(target)!==null)throw Error('occupied');storage.setItem(target,token.text);return {saved:true}},exportRecord:()=>{}});
      return {archived:copied?.text===a,main:storage.getItem(key(1))===b};
    });
    assert.deepEqual(backupFixture,{archived:true,main:true});
    const backup=page.locator('#qa-backup-host');
    await backup.getByLabel('備份來源').locator('option[value="1"]').waitFor({state:'attached'});
    await backup.getByLabel('備份來源').selectOption('1');
    await backup.getByRole('button',{name:'驗證備份'}).tap();
    await backup.getByRole('status').filter({hasText:'完整驗證通過'}).waitFor();
    assert.equal(await backup.getByLabel('恢復至空白記錄').locator('option[value="1"]').count(),0);
    await backup.getByLabel('恢復至空白記錄').selectOption('2');
    await page.evaluate(()=>localStorage.setItem(window.__qaPrevious.key(2),'occupied'));
    await backup.getByRole('button',{name:'確認恢復至空白記錄'}).tap();
    await backup.getByRole('status').filter({hasText:'目標已變更'}).waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem(window.__qaPrevious.key(2))),'occupied');
    await backup.getByRole('button',{name:'驗證備份'}).tap();
    await backup.getByRole('status').filter({hasText:'完整驗證通過'}).waitFor();
    await backup.getByLabel('恢復至空白記錄').selectOption('3');
    await backup.getByRole('button',{name:'確認恢復至空白記錄'}).tap();
    await backup.getByRole('status').filter({hasText:'已複製至第 3 格'}).waitFor();
    assert.deepEqual(await page.evaluate(async()=>{const {a,b,key,archive,suspend}=window.__qaPrevious;return {main:localStorage.getItem(key(1))===b,occupied:localStorage.getItem(key(2))==='occupied',restored:localStorage.getItem(key(3))===a,archive:(await archive.read(1))?.text===a,suspend:localStorage.getItem(suspend)==='synthetic-suspend'}}),{main:true,occupied:true,restored:true,archive:true,suspend:true});
    console.log('PASS mobile IndexedDB previous-record backup: actual local persistence, verification, occupied-slot rejection, empty-slot restore');
    // Actual 390x844 touch-DOM deployment cards; raw Japanese/gaiji inputs
    // are synthetic, and the shared UI must retain a canonical name on tap.
    const names=await page.evaluate(async()=>{
      const {renderDeploymentCard,updateDeploymentCardButton}=await import('./story/deployment-picker.mjs?v=0.73.299-deployment-names');
      const host=document.createElement('section');host.id='qa-deployment-names';document.body.append(host);
      const cases=[[13,'\ue00c統','龐統'],[30,'李厳','李嚴'],[45,'趙広','趙廣'],[91,'張\ue003','張郃'],[131,'\ue00a艾','鄧艾']];
      return cases.map(([definitionIndex,name,expected])=>{
        const button=document.createElement('button');
        button.dataset.definitionIndex=String(definitionIndex);
        const identity={definitionIndex,name,level:49};
        host.append(renderDeploymentCard(document,button,identity));
        button.addEventListener('click',()=>updateDeploymentCardButton(button,{...identity,selected:true}));
        return {definitionIndex,expected,actual:button.textContent};
      });
    });
    for(const {definitionIndex,expected,actual} of names){
      assert.equal(actual,expected+' Lv.49　未選擇');
      const card=page.locator('#qa-deployment-names button[data-definition-index="'+definitionIndex+'"]');
      await card.tap();
      assert.equal(await card.textContent(),expected+' Lv.49　已選擇');
      assert.equal(await card.getAttribute('aria-pressed'),'true');
    }
    await page.evaluate(()=>document.getElementById('qa-deployment-names').remove());
    console.log('PASS actual shared deployment UI: difficult names, Free level, selection and touch');
    await context.close();
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
