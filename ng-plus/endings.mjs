import {maxClearMask} from '../free-mode/max-progress-meta.mjs';
import {issueOriginalTitleOpening} from './benefits.mjs?v=0.73.171-max';

// Both ending menus and the title secret use the same stock campaign launcher.
let launchCampaign = null;

export function registerReplayStart(launch) {
  if (typeof launch !== 'function') throw new TypeError('Expected a campaign launcher');
  launchCampaign = launch;
}

const replayTarget = 0x08027f9a;
const nativeTitleKeys = Object.freeze(['ArrowUp','ArrowLeft','ArrowRight','ArrowDown','ArrowDown','ArrowRight','ArrowLeft']);
export function validReplayCode(input) {
  return Array.isArray(input) && input.length === nativeTitleKeys.length &&
    nativeTitleKeys.every((key,i)=>input[i]===key);
}
// Both authenticated completion entry points use the same exact ten-stage mask.
// Early mainline free-mode wins occupy the first nine bits only.
export function hasMaxReplayClears(verifiedMask, priorMask = 0) {
  return Number.isInteger(verifiedMask) && verifiedMask >= 0 && verifiedMask <= maxClearMask &&
    Number.isInteger(priorMask) && priorMask >= 0 && priorMask <= 511 &&
    (verifiedMask | priorMask) === maxClearMask;
}

export async function launchMaxReplay(input, verified) {
  if (!launchCampaign || !validReplayCode(input) || !verified?.isCurrent?.()) return false;
  return launchCampaign({...verified, ending:'luoyang-good-max', origin:'luoyang-good-max', max:true});
}

export async function launchOriginalTitleReplay(input) {
  if (!launchCampaign || !validReplayCode(input)) return false;
  return launchCampaign({
    ending:'title-code', origin:'title-code', campaign:issueOriginalTitleOpening(),
    settings:{battleAnimation:'off',enemyMovement:'on',gameSpeed:'normal'},
    previousCycle:1, isCurrent:()=>true
  });
}

export function connectReplayMenu({ ending, readCompletion, isCurrent, readScreen, repaint, onError, townStock }) {
  let state = 'ready';
  let inspector, inspectionGeneration=0;
  const isHeld = () => {
    if (!isCurrent()) return false;
    const view = readScreen();
    return view.screen === 'held-native-replay-success' && view.native === replayTarget;
  };

  async function start() {
    try {
      if (state === 'starting' || state === 'started' || !isHeld()) return;
      state = 'starting';
      repaint();
      const current = () => state === 'starting' && isHeld();
      const completion = readCompletion();
      if (!completion || !current()) throw new Error('The completion record has changed');
      const { origin, campaign, settings, previousCycle } = completion;
      const max = ending === 'luoyang' && completion.maxReplayEligible === true;
      if (!launchCampaign || (await launchCampaign({ ending, origin, campaign, settings, previousCycle, isCurrent: current, max })) !== true) {
        throw new Error('The second playthrough could not be started');
      }
      state = 'started';
    } catch (error) {
      state = 'failed';
      if (isCurrent()) {
        repaint();
        onError(error);
      }
    }
  }

  return Object.freeze({
    afterDispatch(view) {
      if (view.screen !== 'held-native-replay-success') {
        const result=repaint();
        if(ending==='luoyang'){
          const generation=++inspectionGeneration;
          if(view.screen==='stock-boundary'&&['units','items'].includes(view.id)){
            void import('./completion-inspection.mjs?v=0.73.250-all-carried').then(({createCompletionInspection})=>{
              if(generation!==inspectionGeneration||!isCurrent())return;
              const current=readScreen();
              if(current.screen!==view.screen||current.id!==view.id)return;
              inspector??=createCompletionInspection({readCompletion,isCurrent,readScreen,onError,townStock});
              inspector.show(current);
            }).catch(error=>{if(generation===inspectionGeneration&&isCurrent())onError(error);});
          }else inspector?.stop();
        }
        return result;
      }
      inspector?.stop();
      void start();
      return true;
    },
    get failed() { return state === 'failed'; },
    retry() { if (state === 'failed') void start(); }
  });
}
