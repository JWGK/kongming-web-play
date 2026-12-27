// The title uses the same timed screens and localized image planes as the campaign.
const menuLabels = {
  resume: '從中斷處繼續', records: '讀取記錄', new: '從頭開始', delete: '刪除記錄',
  biographies: '武將列傳', free: '自由模式', bonus: '通關特典', start: '立即開始遊戲', 'long-prologue': '觀看序章'
};
const stageNames = {boot: '啟動', title: '標題畫面', titleSecret: '輸入特典秘技', menu: '選單', newGame: '選單', loadSlots: '讀取記錄', deleteSlots: '刪除記錄', freeSlots: '自由模式', bonusSlots: '通關特典', maxSlots: '通關特典 Max', maxSecret: '通關特典 Max・輸入秘技'};

function addLabel(parent, text, box, size, {opacity = 1, color = '#fff4cf', align = 'center', role = '', image} = {}) {
  const el = document.createElement(image ? 'img' : 'span');
  if (image) { el.src = './' + image; el.alt = ''; }
  else el.textContent = text;
  el.className = ('entry-image-label ' + role).trimEnd();
  Object.assign(el.style, {
    left: box.x / 240 * 100 + '%', top: box.y / 160 * 100 + '%',
    width: box.width / 240 * 100 + '%', height: box.height / 160 * 100 + '%',
    fontSize: size / 240 * 100 + 'cqw', opacity, color, textAlign: align,
    justifyContent: align === 'left' ? 'flex-start' : 'center'
  });
  parent.append(el);
}

export async function mountTitle({data, launch, loadRecords, sound, freeInspect = null, mountFreeBattle, openTransfer, openFreeMode = false, openMainMenu = false, returnNotice = false}) {
  const byId = id => document.getElementById(id);
  const begin = byId('entry-begin'), next = byId('entry-next'), back = byId('entry-back'), skip = byId('entry-skip');
  const options = byId('entry-options'), image = byId('entry-image'), overlay = byId('entry-image-overlay');
  const error = byId('entry-error'), status = byId('entry-loading-status'), prompt = byId('entry-prompt');
  const events = new AbortController();
  const listen = (el, event, handler) => el.addEventListener(event, handler, {signal: events.signal});
  if (!data?.bootFrames?.length || !data.screens?.title) throw new Error('Title assets unavailable');

  let stage = 'gate', frame = 0, entries = [], selected = null, timer = 0, generation = 0;
  const secret = Object.freeze(['ArrowUp','ArrowLeft','ArrowRight','ArrowDown','ArrowDown','ArrowRight','ArrowLeft']);
  let secretInput = [], secretState = null, maxDonor = null;
  const isSecret = () => stage === 'titleSecret' || stage === 'maxSecret';
  const countWins = mask => Array.from({length:10},(_,i)=>Number(!!(mask & (1<<i)))).reduce((a,b)=>a+b,0);
  let pending = false, disposed = false, resumingFrame = false, paused = false;
  let records, recordRequest;
  let suspend, slots = [], clearSlots = [], freeRevision = 0, freeBattle = null;
  const images = new Map();
  function requestImage(screen) {
    const url = './' + screen.asset;
    if (!images.has(url)) {
      const request = new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Title image unavailable'));
        img.src = url;
      });
      request.catch(() => { if (images.get(url) === request) images.delete(url); });
      images.set(url, request);
    }
    return images.get(url);
  }

  function screen() {
    if (stage === 'boot') return data.bootFrames[frame];
    if (stage === 'menu') return entries.find(row => row.id === selected)?.focusScreen ?? data.screens.mainMenu;
    if (stage === 'title' || isSecret()) return data.screens.title;
    if (stage === 'newGame') return data.screens.newGame;
    return data.screens.saveSlots;
  }
  let expectedTitleImage = null;
  function syncTitleImage() {
    // An img can keep painting its previous (boot) image until its new
    // resource is available. Never paint that behind the new title labels.
    const matches = image.complete && image.naturalWidth > 0 &&
      image.currentSrc === expectedTitleImage;
    image.style.visibility = expectedTitleImage && !matches ? 'hidden' : '';
  }
  listen(image, 'load', syncTitleImage);
  listen(image, 'error', syncTitleImage);
  function draw() {
    const asset = screen(), url = './' + asset.asset;
    expectedTitleImage = asset.role === 'title' ? new URL(url, document.baseURI).href : null;
    if (image.getAttribute('src') !== url) image.src = url;
    syncTitleImage();
    image.alt = '三國志孔明傳・原作畫面';
    overlay.replaceChildren();
    const spec = asset.overlay || {}, opacity = spec.opacity ?? 1;
    if (asset.role === 'boot-tagline') addLabel(overlay, '模擬角色扮演遊戲', spec.box, 14, {opacity});
    if (asset.role === 'title') {
      addLabel(overlay, '三國志\n孔明傳', spec.titleBox, 28, {opacity, role: 'title'});
      if (stage === 'title' && spec.showPrompt !== false) addLabel(overlay, '按下「開始」', spec.promptBox, 12, {opacity});
      if (spec.showCopyright !== false) addLabel(overlay, spec.copyrightText ?? '©1996-2005 KOEI Co., Ltd. 版權所有。', spec.copyrightBox, 8, {opacity});
    }
    if (spec.portraitBox) addLabel(overlay, '', spec.portraitBox, 12, {image: 'assets/zhuge-portrait.png'});
    if (spec.nativePanelBox) {
      for (const row of entries) {
        const color = !row.enabled ? '#899080' : row.id === selected ? '#f6df9e' : '#fff4cf';
        if (!row.nativeBounds) continue;
        addLabel(overlay, row.label, row.nativeBounds, 12, {color, align: 'left'});
      }
    }
  }

  function refreshRecords() {
    const detail = stage === 'loadSlots' || stage === 'deleteSlots' || stage === 'freeSlots';
    suspend = records.readSuspend();
    if (['menu','bonusSlots','maxSlots'].includes(stage)) suspend.cycleLabel = records.readClearSlot(0, suspend.raw)?.cycleLabel;
    slots = Array.from({length: 5}, (_, i) => records.readSlot(i + 1, detail));
    if (['menu','bonusSlots','maxSlots'].includes(stage)) clearSlots = slots.map((record, i) => ({...record, ending: records.readClearSlot(i + 1, record.raw)}));
  }
  function rows() {
    if (stage === 'newGame') return data.newGameMenu.map(row => ({...row, enabled: true, label: menuLabels[row.id]}));
    if (stage === 'loadSlots' || stage === 'deleteSlots' || stage === 'freeSlots') return slots.map((record, i) => ({
      id: 'slot:' + (i + 1), slot: i + 1, record,
      enabled: !!record.exists && (stage === 'deleteSlots' || record.valid !== false),
      label: (i + 1) + '：' + (record.label ?? (record.unavailable ? '無法讀取儲存空間。' : record.exists ? '記錄詳情待核對' : '記錄沒有資料。'))
    }));
    if (stage === 'bonusSlots' || stage === 'maxSlots') return clearSlots.flatMap((record, i) => (stage === 'maxSlots' ? record.ending?.goodEnding : record.ending?.label) ? [{
      id: 'slot:' + (i + 1), slot: i + 1, record, enabled: stage !== 'maxSlots' || record.ending.max,
      label: (i + 1) + '：' + record.ending.label + (stage === 'maxSlots' ? '\n自由模式已破 ' + countWins(record.ending.maxMask) + '／10' : '')
    }] : []);
    if (stage !== 'menu') return [];
    const available = {
      resume: !!suspend.exists && suspend.valid !== false, records: slots.some(r => r.exists && r.valid !== false),
      delete: slots.some(r => r.exists), new: true, biographies:true, free: !!freeInspect
    };
    const reasons = {resume: '中斷沒有資料。', records: '記錄沒有資料。', delete: '記錄沒有資料。',
      free: '此版本尚未加入自由模式。'};
    return data.mainMenu.map(row => ({
      ...row, label: menuLabels[row.id] + (row.id === 'resume' && suspend.cycleLabel ? ' · ' + suspend.cycleLabel : ''), enabled: !!available[row.id],
      reason: ((row.id === 'resume' && suspend.unavailable) || (['records','delete'].includes(row.id) && slots.every(r => r.unavailable)))
        ? '無法讀取儲存空間。' : reasons[row.id]
    })).concat({id: 'bonus', label: menuLabels.bonus, enabled: clearSlots.some(r => r.ending?.label),
      reason: slots.every(r => r.unavailable) ? '無法讀取儲存空間。' : '需要史實五丈原或洛陽好結局的通關記錄。'},
      {id:'maxBonus',label:'通關特典 Max',enabled:true});
  }
  function focusRow(id) {
    if (selected === id) return;
    selected = id;
    for (const el of options.querySelectorAll('button')) el.setAttribute('aria-pressed', String(el.dataset.option === id));
    draw();
  }
  function cancelFrame() {
    generation++;
    clearTimeout(timer);
  }
  function inputTitleDirection(key) {
    if (!isSecret() || pending || disposed || secretState === 'accepted' ||
        !['ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].includes(key)) return;
    secretState = null;
    secretInput.push(key);
    if (secretInput.length === secret.length) {
      if (secret.every((expected, i) => expected === secretInput[i])) {
        secretState = 'accepted';
        sound?.playTitleSecret?.();
        if (stage === 'maxSecret' && maxDonor) {
          void start({kind:'maxReplay',slot:maxDonor.slot,expectedRaw:maxDonor.raw,sequence:[...secretInput]});
          return;
        }
      } else {
        secretInput = [];
        secretState = 'rejected';
      }
      render(true);
    } else {
      updateSecretPrompt();
    }
  }
  function updateSecretPrompt() {
    prompt.textContent = secretState === 'accepted' ? '秘技成功。可以用特典開始新遊戲。' :
      secretState === 'rejected' ? '秘技不正確，請重新輸入。' :
      '請輸入方向鍵組合。已輸入 ' + secretInput.length + '／' + secret.length + '。';
  }
  function setStage(value) {
    cancelFrame();
    ++freeRevision;
    stage = value;
    frame = 0;
    selected = null;
    secretInput = [];
    secretState = null;
    paused = false;
    byId('entry-resume').hidden = true;
    error.hidden = true;
    render(true);
  }
  async function openRecordStage(value) {
    if (disposed || pending) return;
    if (records) { setStage(value); return; }
    const token = generation;
    if (recordRequest === token) return;
    recordRequest = token;
    const fromGate = stage === 'gate';
    const notice = fromGate ? status : prompt;
    error.hidden = true;
    notice.textContent = '正在載入記錄選單…';
    notice.hidden = false;
    try {
      records = await loadRecords();
      if (disposed || pending || token !== generation) return;
      setStage(value);
    } catch (failure) {
      if (disposed || pending || token !== generation) return;
      notice.hidden = !fromGate;
      if (fromGate) notice.textContent = '請點按開始。';
      error.textContent = '暫時未能載入記錄選單。請關閉遊戲再開啟；存檔未被更改。';
      error.hidden = false;
      console.warn('Unable to load title records', failure);
    } finally {
      if (recordRequest === token) recordRequest = undefined;
    }
  }
  function render(moveFocus) {
    if (disposed || pending) return;
    const gate = stage === 'gate';
    byId('entry-gate').hidden = !gate;
    byId('entry-content').hidden = gate;
    begin.disabled = false;
    if (gate) return;
    if (['menu', 'loadSlots', 'deleteSlots', 'freeSlots', 'bonusSlots', 'maxSlots'].includes(stage)) refreshRecords();
    entries = rows();
    if (!entries.some(r => r.enabled && r.id === selected)) selected = entries.find(r => r.enabled)?.id ?? null;
    next.hidden = stage !== 'title';
    back.hidden = !['titleSecret', 'menu', 'newGame', 'loadSlots', 'deleteSlots', 'freeSlots', 'bonusSlots', 'maxSlots', 'maxSecret'].includes(stage);
    skip.hidden = stage !== 'boot';
    if (stage === 'boot') skip.textContent = '跳過開場';
    for (const el of [next,back,skip]) el.disabled = false;
    next.textContent = stage === 'title' ? '開始' : '下一步';
    byId('entry-stage').textContent = stageNames[stage];
    prompt.hidden = true;
    options.classList.toggle('title-record-list', stage === 'loadSlots' || stage === 'deleteSlots' || stage === 'freeSlots' || stage === 'bonusSlots' || stage === 'maxSlots');
    options.replaceChildren();
    if (stage === 'bonusSlots') { prompt.textContent = entries.length ? '選擇要使用的通關記錄。' : '沒有符合資格的通關記錄。'; prompt.hidden = false; }
    if (stage === 'maxSlots') { prompt.textContent = '同一份存檔須有洛陽好結局及自由模式十關全數通關的記錄，不限評級。'; prompt.hidden = false; }
    if (stage === 'freeSlots') { prompt.textContent = '選擇一份主線手動存檔，再選擇關卡。'; prompt.hidden = false; }
    if (stage === 'title' || isSecret()) {
      const control = (label, action) => {
        const button = document.createElement('button');
        button.type = 'button'; button.textContent = label;
        button.dataset.secretAction = action;
        return button;
      };
      if (stage === 'title') {
        options.append(control('輸入特典秘技', 'open'));
      } else {
        const announce = document.createElement('div');
        announce.setAttribute('role','status');
        announce.setAttribute('aria-live','polite');
        announce.className = 'sr-only';
        announce.textContent = secretState === 'accepted' ? '秘技成功' :
          secretState === 'rejected' ? '秘技不正確，請重新輸入' : '';
        options.append(announce);
        updateSecretPrompt();
        prompt.hidden = false;
        if (secretState === 'accepted') {
          options.append(control(stage === 'maxSecret' ? '用特典 Max 開始新遊戲' : '用特典開始新遊戲', 'launch'));
        } else {
          const pad = document.createElement('div');
          pad.className = 'entry-controls';
          pad.setAttribute('role','group'); pad.setAttribute('aria-label','秘技方向鍵');
          for (const [label,key,name] of [['↑','ArrowUp','上'],['←','ArrowLeft','左'],['→','ArrowRight','右'],['↓','ArrowDown','下']]) {
            const button = document.createElement('button');
            button.type = 'button'; button.textContent = label; button.dataset.titleDirection = key;
            button.setAttribute('aria-label',name);
            pad.append(button);
          }
          options.append(pad, control('清除重輸', 'reset'));
        }
      }
    }
    for (const row of entries) {
      const holder = document.createElement('div'), button = document.createElement('button');
      button.type = 'button'; button.textContent = row.label; button.disabled = !row.enabled;
      button.dataset.option = row.id;
      button.setAttribute('aria-pressed', String(row.id === selected));
      if (row.record?.exists) button.className = 'record-metadata-label';
      holder.append(button);
      if (row.reason && !row.enabled) {
        const reason = document.createElement('small');
        reason.id = 'title-reason-' + row.id; reason.textContent = row.reason;
        button.setAttribute('aria-describedby', reason.id);
        holder.append(reason);
      }
      options.append(holder);
    }
    draw();
    sound?.selectBgm(stage === 'boot' ? data.bootFrames[frame].bgmId : stage === 'newGame' ? 0 : 7);
    if (stage === 'boot') scheduleFrame();
    if (moveFocus) (stage === 'boot' ? skip : stage === 'title' ? next : options.querySelector(isSecret() ? 'button' : 'button[aria-pressed="true"]') ?? back).focus({preventScroll:true});
  }

  function failFrame() {
    resumingFrame = true;
    cancelFrame();
    stage = 'gate';
    begin.textContent = '重新載入';
    status.textContent = '請按「重新載入」再試。';
    error.textContent = '啟動畫面未能載入。';
    error.hidden = false;
    render(false);
    begin.focus({preventScroll:true});
  }
  function scheduleFrame() {
    const token = generation;
    if (document.hidden || paused) return;
    const upcoming = data.bootFrames.slice(frame + 1, frame + 5).map(requestImage);
    timer = setTimeout(async () => {
      try {
        if (upcoming.length) await upcoming[0];
      } catch {
        if (token === generation && !disposed) failFrame();
        return;
      }
      if (disposed || token !== generation || document.hidden || pending || paused) return;
      if (++frame === data.bootFrames.length) { setStage('title'); return; }
      draw();
      sound?.selectBgm(data.bootFrames[frame].bgmId);
      scheduleFrame();
    }, data.bootFrames[frame].durationMs);
  }
  async function playOpening() {
    if (disposed || pending || begin.disabled || stage !== 'gate') return;
    paused = false;
    byId('entry-resume').hidden = true;
    sound?.unlock();
    error.hidden = true;
    begin.disabled = true;
    begin.textContent = '正在載入…';
    if (!resumingFrame) frame = 0;
    const token = ++generation;
    try { await requestImage(data.bootFrames[frame]); }
    catch { if (token === generation && !disposed) failFrame(); return; }
    if (disposed || token !== generation) return;
    resumingFrame = false;
    status.textContent = '請點按開始。';
    begin.textContent = '點按開始';
    stage = 'boot';
    render(true);
  }

  const transfer = document.createElement('details'), summary = document.createElement('summary');
  transfer.id = 'title-save-transfer'; transfer.className = 'save-transfer';
  summary.textContent = '本機存檔備份與匯入'; transfer.append(summary);
  byId('app-error').before(transfer);
  let transferPending=false, realTransfer=null;
  async function showTransfer(){
    if(disposed||pending||transferPending||!transfer.open||!openTransfer)return;
    transferPending=true;
    summary.textContent='正在載入存檔備份與匯入…';
    try{
      const panel=await openTransfer();
      if(disposed)return;
      if(!panel||panel.id!=='save-transfer')throw new Error('Missing native transfer panel');
      realTransfer=panel;
      transfer.hidden=true;
      panel.dataset.titleTransferReady="";
      panel.hidden=false;
      panel.open=true;
      panel.querySelector('summary')?.focus({preventScroll:true});
      refreshVisible();
    }catch(error){
      errorMessage('暫未能開啟存檔備份與匯入，請再試。');
      transfer.open=false;
    }finally{
      transferPending=false;summary.textContent='本機存檔備份與匯入';
    }
  }
  function errorMessage(message){error.textContent=message;error.hidden=false;}
  function commit() {
    if (disposed) return;
    disposed = true;
    closeFreeBattle();
    events.abort(); cancelFrame(); images.clear();
    if(realTransfer){realTransfer.open=false;realTransfer.hidden=false;}
    transfer.remove();
    image.style.visibility = '';
    prompt.hidden = true;
    byId('entry-shell').removeAttribute('aria-busy');
    for (const el of [begin,next,back,skip]) el.disabled = false;
    sound?.release();
  }
  async function start(action) {
    if (disposed || pending || freeBattle) return;
    if (Object.hasOwn(action, 'expectedRaw')) {
      const current = action.kind === 'resume' ? records.readSuspend() : records.readSlot(action.slot);
      if (action.kind === 'maxReplay' && (current.raw !== action.expectedRaw || !records.readClearSlot(action.slot,current.raw)?.max)) {
        maxDonor = null; setStage('maxSlots');
        error.textContent = '這格記錄已變更，請重新選擇。'; error.hidden = false;
        return;
      }
      if (current.unavailable || current.raw !== action.expectedRaw || (stage === 'bonusSlots' && !records.readClearSlot(action.slot, current.raw)?.label)) {
        render(true);
        error.textContent = current.unavailable ? '無法讀取儲存空間。請再試一次。' : '這格記錄已變更，請重新選擇。';
        error.hidden = false;
        return;
      }
    }
    // Keep the exact current menu artwork and option states before locking its controls.
    const resumeMenu = action.kind === 'resume' && stage === 'menu' ? byId('entry-shell').cloneNode(true) : null;
    if (resumeMenu) resumeMenu.querySelector('#entry-error').hidden = true;
    pending = true;
    cancelFrame();
    error.hidden = true;
    sound?.unlock();
    byId('entry-shell').setAttribute('aria-busy','true');
    for (const el of [begin,next,back,skip,...options.querySelectorAll('button')]) el.disabled = true;
    try { await launch(action, commit, sound, resumeMenu); commit(); }
    catch (failure) {
      if (disposed) return;
      pending = false;
      byId('entry-shell').removeAttribute('aria-busy'); transfer.open = false;
      render(true);
      if (stage === 'gate') status.textContent = '請點按開始。';
      error.textContent = '遊戲資料未能載入。請再選一次重試。';
      if (failure?.reloadTitle) {
        error.textContent = '遊戲程式未能載入。請重新開啟標題再試。';
        const reload = document.createElement('button');
        reload.type = 'button';
        reload.textContent = '重新載入標題';
        reload.onclick = () => window.location.reload();
        error.append(reload);
      }
      error.hidden = false;
      console.warn('Unable to open the selected game action', failure);
    }
  }
  function closeFreeBattle() {
    if (!freeBattle) return;
    freeBattle.destroy();
    freeBattle = null;
    byId('entry-shell').hidden = false;
    document.body.classList.remove('free-xinye-active');
    if (!disposed) { refreshVisible(); back.focus({preventScroll:true}); }
  }
  async function showFreePreparation(preparation, current) {
    const [{renderDeploymentCard,updateDeploymentCardButton},{campaignPreparationPortrait},{officerDisplayName}] = await Promise.all([
      import("../story/deployment-picker.mjs?v=0.73.274-shared-deployment"),
      import("../story/campaign-preparation-portraits.mjs?v=0.73.85-pursuit-roster"),
      import("../story/officer-display-name.mjs?v=0.73.183-officer-names")
    ]);
    if (!current()) return;
    const panel = byId('game-preparation').cloneNode(true);
    panel.id = 'free-xinye-preparation';
    panel.hidden = false;
    for (const child of panel.querySelectorAll('[id]')) child.id = 'free-' + child.id;
    panel.setAttribute('aria-labelledby','free-preparation-title');
    const stageLabel=preparation.title??'新野城';
    panel.querySelector('.eyebrow').textContent=stageLabel+'・出陣準備';
    const count = panel.querySelector('#free-preparation-count');
    const roster = panel.querySelector('#free-preparation-units');
    const deployBattle = panel.querySelector('#free-preparation-confirm');
    const result = document.createElement('p');
    result.setAttribute('role','status');
    const selected = new Set(), optionalButtons = new Map();
    const pickedIds = () => preparation.optional.map(a => a.definitionIndex).filter(id => selected.has(id));
    const displayName = actor => officerDisplayName(actor.name) + ' Lv.' + actor.level;
    const update = () => {
      count.textContent = '出陣人數：' + (preparation.required.length + selected.size) +
        ' / ' + (preparation.required.length + preparation.capacity);
      for (const [actor, control] of optionalButtons) {
        const picked=selected.has(actor.definitionIndex);
        control.disabled = false;
        updateDeploymentCardButton(control,{name:displayName(actor),selected:picked,atCapacity:!picked && selected.size>=preparation.capacity});
      }
    };
    const appendActor = (actor,required) => {
      const control=document.createElement('button');
      const path=campaignPreparationPortrait(actor.definitionIndex);
      roster.append(renderDeploymentCard(document,control,{
        name:displayName(actor),required,portraitUrl:path?new URL('../'+path,import.meta.url).href:null
      }));
      if(required)return;
      optionalButtons.set(actor,control);
      control.addEventListener('click',()=>{
        if (!current()) { refreshVisible(); return; }
        const id=actor.definitionIndex;
        if(selected.has(id))selected.delete(id);
        else if(selected.size<preparation.capacity)selected.add(id);
        result.textContent='';
        update();
      });
    };
    for(const actor of preparation.required)appendActor(actor,true);
    for(const actor of preparation.optional)appendActor(actor,false);
    deployBattle.addEventListener('click',async () => {
      const ids = pickedIds();
      // Navigation and storage events remain available during lazy load.
      // A request may only attach to the exact DOM panel and raw record that launched it.
      const active = () => current() && panel.isConnected && !document.hidden && !freeBattle;
      if (!active()) return;
      for (const el of panel.querySelectorAll('button')) el.disabled = true;
      result.textContent = '正在載入'+stageLabel+'…';
      sound?.unlock();
      let view = null, pendingPlay = null;
      try {
        const seed = crypto.getRandomValues(new Uint32Array(1))[0];
        const [{prepareFreeFieldArt}, play] = await Promise.all([
          import('../free-mode/xinye-view.mjs?v=0.73.263-written-zh'), preparation.openTactical(ids, seed).then(value=>{pendingPlay=value;return value;})
        ]);
        if (!active()) { play.result.revoke(); if (panel.isConnected) refreshVisible(); return; }
        const art=await prepareFreeFieldArt(play);
        if (!active()) { play.result.revoke(); if (panel.isConnected) refreshVisible(); return; }
        view=await mountFreeBattle({art,play,leave:closeFreeBattle,current:active,audio:sound});
        if(!view||!active()){if(view)view.destroy();else play.result.revoke();if(panel.isConnected)refreshVisible();return;}
        byId('entry-shell').hidden = true;
        document.body.classList.add('free-xinye-active');
        freeBattle = view;
        view.start();
      } catch (failure) {
        if (freeBattle === view && view) closeFreeBattle();
        else if(view)view.destroy();
        else pendingPlay?.result.revoke();
        if (active()) {
          deployBattle.disabled = false;
          update(); result.textContent = '未能開啟'+stageLabel+'，原存檔未被更改。';
        }
        console.warn('Free Mode '+(preparation.context??'6:0:0')+' confirm deployment',failure);
      }
    });
    deployBattle.dataset.freeLaunch = '1';
    panel.append(result);
    options.append(panel);
    update();
    panel.querySelector('button:not([disabled])')?.focus({preventScroll:true});
  }
  function showFreeStageChoices(row) {
    ++freeRevision;
    options.querySelector('#free-stage-choices')?.remove();
    options.querySelector('#free-xinye-preparation')?.remove();
    prompt.hidden = false;
    prompt.textContent = '第 ' + row.slot + ' 格：選擇自由模式關卡。';
    const field=document.createElement('fieldset');
    field.id='free-stage-choices';
    const legend=document.createElement('legend');
    legend.textContent='自由模式關卡';
    field.append(legend);
    for(const [stageId,label] of [[0,'新野城'],[1,'益州'],[2,'陽平關'],[3,'三江城'],[4,'南蠻總力戰'],[5,'街亭'],[6,'陳倉・祁山'],[7,'五丈原'],[8,'長安'],[9,'三國決戰']]) {
      const button=document.createElement('button');
      button.type='button';
      const cleared = !!((row.record.freeClearMask ?? 0) & (1 << stageId));
      button.textContent = cleared ? label + '　CLEAR' : label;
      if (cleared) button.dataset.freeCleared = '1';
      button.onclick=()=>{if(field.isConnected)void inspectFreeSlot(row,stageId,label);};
      field.append(button);
    }
    options.append(field);
    field.querySelector('button')?.focus({preventScroll:true});
  }
  async function inspectFreeSlot(row,stageId,label) {
    const revision = ++freeRevision, raw = row.record.raw;
    const slot = row.slot;
    const current = () => !disposed && stage === 'freeSlots' && freeRevision === revision &&
      records.readSlot(slot).raw === raw;
    if (!current()) { refreshVisible(); return; }
    options.querySelector('#free-xinye-preparation')?.remove();
    prompt.hidden = false;
    prompt.textContent = '正在核對第 ' + slot + ' 格記錄…';
    try {
      const result = await freeInspect(raw,stageId,slot);
      if (!current()) return;
      const messages = {
        ready: '已驗證：'+label+'已解鎖。請選擇出陣武將。',
        invalid: '未能驗證：記錄內容或來源不符。原存檔未被更改。',
        sourceUnavailable: '遊戲資料未能完整載入，請再按關卡重試。原存檔未被更改。',
        unsupported: '自由模式暫未支援此存檔。原存檔未被更改。',
        checkpoint: stageId===9?'三國決戰須使用洛陽之戰Ⅱ的通關存檔。原存檔未被更改。':'此存檔位置暫未支援獎勵寫回，記錄未被更改。',
        locked: '記錄已驗證，但未解鎖'+label+'。',
        unconfirmed: '記錄已驗證，但尚無資料確認'+label+'已解鎖。',
        rewardJournalFull: '此存檔的獎勵記錄已滿。請繼續故事至下一個存檔位置後再試。',
        roster: '記錄已驗證，但此版本未支援隊伍內部分武將、兵種或裝備。',
      };
      prompt.textContent = '第 ' + slot + ' 格：' + (messages[result.status] ?? messages.invalid) + (typeof result.diagnostic==='string'&&/^FREE-COLD-[A-Z]+$/.test(result.diagnostic)?'（'+result.diagnostic+'）':'');
      if (result.status === 'ready') await showFreePreparation(result.preparation, current);
    } catch (failure) {
      console.warn('Free Mode slot inspection failed',failure?.message);
      if (current()) prompt.textContent = '暫未能核對記錄，請再試。（FREE-COLD-ENTRY）';
    }
  }
  function choose(id) {
    if (disposed || pending) return;
    const row = entries.find(r => r.id === id && r.enabled);
    if (!row) return;
    if (stage === 'menu') {
      if (id === 'biographies') void import('../story/officer-biography-ui.mjs?v=0.73.255').then(m=>{if(!disposed&&!pending&&stage==='menu')m.openOfficerBiographies({document})}).catch(error=>{console.warn(error);prompt.textContent='暫時未能讀取武將列傳。'});
      else if (id === 'bonus') setStage('bonusSlots');
      else if (id === 'maxBonus') setStage('maxSlots');
      else if (id === 'free' && freeInspect) setStage('freeSlots');
      else if (id === 'resume') void start({kind:'resume',expectedRaw:suspend.raw});
      else setStage({records:'loadSlots',delete:'deleteSlots',new:'newGame'}[id]);
    } else if (stage === 'newGame') void start({kind:id === 'start' ? 'new' : 'prologue'});
    else if (row.slot && stage === 'maxSlots') {
      maxDonor = {slot:row.slot,raw:row.record.raw};
      setStage('maxSecret');
    } else if (row.slot && stage === 'freeSlots') showFreeStageChoices(row);
    else if (row.slot) void start({kind:stage === 'deleteSlots' ? 'delete' : 'load',slot:row.slot,expectedRaw:row.record.raw});
  }
  function goBack() {
    if (disposed || pending) return;
    if (stage === 'maxSecret') { maxDonor = null; setStage('maxSlots'); }
    else if (stage === 'menu' || stage === 'titleSecret') setStage('title');
    else if (['loadSlots','deleteSlots','newGame','freeSlots','bonusSlots','maxSlots'].includes(stage)) setStage('menu');
  }
  function refreshVisible() {
    if (disposed || pending || freeBattle || !['menu','loadSlots','deleteSlots','freeSlots','bonusSlots','maxSlots'].includes(stage)) return;
    if (stage === 'freeSlots') ++freeRevision;
    const focus = options.contains(document.activeElement); render(focus);
  }
  listen(begin,'click',playOpening);
  listen(skip,'click',() => {if (!pending && stage === 'boot') setStage('title');});
  listen(next,'click',() => {if (!pending && stage === 'title') void openRecordStage('menu');});
  listen(back,'click',goBack);
  listen(byId('game-new'),'click',() => {
    if (disposed || pending) return;
    resumingFrame = false; setStage('gate'); void playOpening();
  });
  listen(transfer,'toggle',()=>{if(transfer.open)void showTransfer();});
  listen(window,'km-title-record-change',refreshVisible);
  listen(options,'focusin',event => {const b = event.target.closest('button'); if (b?.dataset.option && !b.disabled && !pending) focusRow(b.dataset.option);});
  listen(window,'keydown', event => {
    if (!isSecret() || pending || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape') { event.preventDefault(); goBack(); return; }
    if (!secret.includes(event.key) || secretState === 'accepted') return;
    event.preventDefault();
    if (!event.repeat) inputTitleDirection(event.key);
  });
  listen(options,'click',event=>{
    const b = event.target.closest('button');
    if (!b || b.disabled || disposed || pending) return;
    if (stage === 'title' && b.dataset.secretAction === 'open') setStage('titleSecret');
    else if (isSecret()) {
      if (b.dataset.titleDirection) inputTitleDirection(b.dataset.titleDirection);
      else if (b.dataset.secretAction === 'launch' && secretState === 'accepted')
        void start(stage === 'maxSecret' ? {kind:'maxReplay',slot:maxDonor.slot,expectedRaw:maxDonor.raw,sequence:[...secretInput]} : {kind:'titleReplay',sequence:[...secretInput]});
      else if (b.dataset.secretAction === 'reset') setStage(stage);
    }
  });
  listen(options,'click',event => {const b = event.target.closest('button'); if (b?.dataset.option && !b.disabled) choose(b.dataset.option);});
  listen(options,'keydown',event => {
    const button = event.target.closest('button');
    if (!button || pending || isSecret()) return;
    if (event.key === 'Escape') { event.preventDefault(); goBack(); return; }
    if (!['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const visible = [...options.querySelectorAll('button:enabled')], i = visible.indexOf(button);
    if (visible.length) visible[event.key === 'Home' ? 0 : event.key === 'End' ? visible.length - 1 :
      (i + (event.key === 'ArrowUp' ? -1 : 1) + visible.length) % visible.length].focus();
  });
  listen(image,'click',event => {
    if (pending) return;
    if (stage === 'title') {void openRecordStage('menu'); return;}
    if (stage !== 'menu') return;
    const rect = image.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 240 / rect.width, y = (event.clientY - rect.top) * 160 / rect.height;
    for (const row of entries) {
      const b = row.nativeBounds;
      if (b && x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height) {choose(row.id); break;}
    }
  });
  function pauseOpening() {
    if (stage !== 'boot' || disposed || pending) return;
    cancelFrame();
    paused = true;
    skip.disabled = true;
    byId('entry-resume').hidden = false;
  }
  listen(byId('entry-resume'),'click',() => {
    if (!paused || pending || disposed) return;
    paused = false;
    byId('entry-resume').hidden = true;
    skip.disabled = false;
    sound?.unlock();
    skip.focus({preventScroll:true});
    scheduleFrame();
  });
  listen(window,'storage',refreshVisible);
  listen(window,'pagehide',pauseOpening);
  listen(window,'pageshow',refreshVisible);
  listen(document,'visibilitychange',() => {
    if (document.hidden) pauseOpening();
    else refreshVisible();
  });

  begin.textContent = '點按開始'; status.textContent = '請點按開始。';
  byId('game-new').disabled = false;
  byId('game-lobby').hidden = true;
  byId('game-save-status').textContent = '進度不會自動儲存。請使用「中斷」或原作的記錄提示／城內選單儲存。';
  byId('battle-title').textContent = '戰場'; byId('battle-victory').textContent = ''; byId('game-phase').textContent = '劇情';
  render(false);
  if(openFreeMode && freeInspect) await openRecordStage('freeSlots');
  else if(openMainMenu){await openRecordStage('menu');if(returnNotice)errorMessage('未能開啟所選記錄或遊戲，請再試。');}
  else {
    // Preload only these two small entry assets, not the campaign or save data.
    // Do not make either image a prerequisite for showing the opening button.
    void requestImage(data.bootFrames[0]);
    void requestImage(data.screens.title);
  }
  return {dispose:commit};
}

