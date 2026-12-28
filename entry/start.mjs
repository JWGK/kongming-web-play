import {mountTitle} from './title.mjs?v=0.73.274-shared-deployment';
import {createTitleAudio} from './title-audio.mjs?v=0.73.252-shared-title';
import {returnToMainMenu} from './title-navigation.mjs?v=0.73.252';
import {createRuntimeLoader, watchBattleTitleOwnership, keepResumeMenuInView} from './title-handoff.mjs?v=1';

const handoff = document.getElementById('title-handoff');
const heading = document.getElementById('title-handoff-heading');
const progress = document.getElementById('title-handoff-status');
const gate = document.getElementById('entry-begin');
const gateStatus = document.getElementById('entry-loading-status');
const gameUrl = new URL('../site.bundle.mjs?v=0.73.293-battle-outcome-preview', import.meta.url);
const loadRuntime = createRuntimeLoader(gameUrl);

async function prepareTitle() {
  gate.disabled = true;
  gate.onclick = null;
  gateStatus.textContent = '正在載入標題畫面…';
  let sound;
  try {
    const response = await fetch(new URL('./title-scenes.json', import.meta.url));
    if (!response.ok) throw new Error('Title images unavailable');
    const data = await response.json();
    // Boot does not inspect saves. The main menu can fetch the classifiers on demand.
    let recordsRequest;
    const loadRecords = () => recordsRequest ??= import('./title-records.mjs?v=0.73.264-nanman-clear')
      .then(({createTitleRecords}) => createTitleRecords(window))
      .catch(error => { recordsRequest = undefined; throw error; });
    sound = createTitleAudio(document);
    const freeInspect = async (raw, stageId, slot) => {
      const runtime=await loadRuntime();
      return stageId===9?runtime.inspectFreeThreeKingdomsSlot(raw,slot):stageId===8?runtime.inspectFreeSecondChanganSlot(raw,slot):stageId===7?runtime.inspectFreeWuzhangSlot(raw,slot):stageId===6?runtime.inspectFreeChencangQishanSlot(raw,slot):stageId===5?runtime.inspectFreeJietingSlot(raw,slot):stageId===4?runtime.inspectFreeNanmanTotalSlot(raw,slot):stageId===3?runtime.inspectFreeSanjiangSlot(raw,slot):stageId===2?runtime.inspectFreeYangpingSlot(raw,slot):stageId===1?runtime.inspectFreeYizhouSlot(raw,slot):runtime.inspectFreeXinyeSlot07340(raw,slot);
    };
    const initialUrl = new URL(window.location.href);
    const openFreeMode = initialUrl.searchParams.get("menu") === "free-mode";
    const openMainMenu = initialUrl.searchParams.get('menu') === 'main';
    const returnNotice=initialUrl.searchParams.get('title-notice')==='retry';
    if(initialUrl.searchParams.get('title-sound')==='on')sound.restoreEnabledPreference();
    await mountTitle({data, loadRecords, sound, freeInspect, openFreeMode, openMainMenu, returnNotice, openTransfer:async()=>{const runtime=await loadRuntime();return runtime.prepareSharedTitleTransfer(sound);}, mountFreeBattle:async args=>(await loadRuntime()).prepareFreeStockBattle(args), async launch(action, releaseTitle, _sound, resumeMenu) {
      const description = {
        resume: '正在從中斷處繼續',
        load: '正在讀取第 ' + action.slot + ' 格記錄',
        delete: '正在開啟記錄管理',
        transfer: '正在開啟存檔備份與匯入',
        prologue: '正在準備序章',
        new: '正在準備新遊戲',
        maxReplay: '正在驗證洛陽好結局同自由模式通關記錄',
        titleReplay: '正在準備秘技開局',
        menu: '正在開啟遊戲選單'
      };
      const endHandoff = action.kind === 'resume' ? keepResumeMenuInView(document, resumeMenu) : null;
      heading.textContent = description[action.kind];
      progress.textContent = '正在載入遊戲程式…';
      handoff.hidden = false;
      document.body.classList.add('title-hydrating');
      document.body.dataset.sharedTitleDispatch='';
      heading.focus({preventScroll:true});
      handoff.scrollIntoView({block:'nearest'});
      let committed = false;
      try {
        const runtime = await loadRuntime();
        const confirmTitle = () => {
          releaseTitle();
          committed = true;
          document.body.classList.remove('title-only', 'title-hydrating');
          handoff.hidden = true;
        };
        const report = message => { progress.textContent = message; };
        if (action.kind === 'maxReplay') {
          const {launchMaxReplay,validReplayCode} = await import('../ng-plus/endings.mjs?v=0.73.269-ending-max');
          if (!validReplayCode(action.sequence)) throw new Error('Invalid Max code');
          const eligible = await runtime.prepareMaxBonusReplay(action.slot,action.expectedRaw);
          if (!eligible) throw new Error('Max save no longer qualifies');
          await runtime.startFromTitle({kind:'menu'}, confirmTitle, sound, report);
          if (!await launchMaxReplay(action.sequence,eligible)) {
            const view = document.getElementById('entry-error');
            view.textContent = '未能開始通關特典 Max。請重新開啟遊戲再試；存檔未有改動。';
            view.hidden = false;
          }
        } else if (action.kind === 'titleReplay') {
          const {launchOriginalTitleReplay} = await import('../ng-plus/endings.mjs?v=0.73.269-ending-max');
          if (typeof launchOriginalTitleReplay !== 'function') throw Object.assign(new Error('Title code module is outdated'), {reloadTitle:true});
          // Initialize the stock application, then adopt its existing replay opening.
          const preview = new Image();
          preview.src = new URL('../assets/story-clean/scenes/common-palace-narration-0.png', import.meta.url);
          await preview.decode();
          await runtime.startFromTitle({kind:'menu'}, confirmTitle, sound, report);
          try {
            if (!await launchOriginalTitleReplay(action.sequence)) throw new Error('Original title opening was not adopted');
          } catch (error) {
            const view = document.getElementById('entry-error');
            view.textContent = '未能用秘技開局。請重新開啟遊戲再試；存檔未有改動。';
            view.hidden = false;
            throw error;
          }
        } else {
          const opened=await runtime.startFromTitle(action, confirmTitle, sound, report);
          if(opened===false)returnToMainMenu(window,{audio:sound.enabled,notice:true});
        }
      } finally {
        delete document.body.dataset.sharedTitleDispatch;
        endHandoff?.();
        handoff.hidden = true;
        document.body.classList.remove('title-hydrating');
        if (!committed) document.body.classList.add('title-only');
      }
    }});
    if (openFreeMode||openMainMenu||initialUrl.searchParams.has("title-sound")||returnNotice) {
      initialUrl.searchParams.delete("menu");
      initialUrl.searchParams.delete("title-sound");
      initialUrl.searchParams.delete("title-notice");
      history.replaceState(history.state, "", initialUrl.href);
    }
  } catch (error) {
    sound?.destroy();
    gate.disabled = false;
    gate.textContent = '重新載入標題';
    gateStatus.textContent = '標題畫面未能載入，請再試。';
    gate.onclick = prepareTitle;
    console.warn('Unable to open title', error);
  }
}

document.getElementById('map-biographies').addEventListener('click',()=>{const field=document.getElementById('battle-workspace'),panel=document.getElementById('map-utility-panel');if(field.hidden||panel.hidden||document.getElementById('map-settings').disabled)return;void import('../story/officer-biography-ui.mjs?v=0.73.255').then(m=>{if(!field.hidden&&!panel.hidden)m.openOfficerBiographies({document})});});
watchBattleTitleOwnership(document);
await prepareTitle();
