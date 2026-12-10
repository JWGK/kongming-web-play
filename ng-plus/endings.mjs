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

export function connectReplayMenu({ ending, readCompletion, isCurrent, readScreen, repaint, onError }) {
  let state = 'ready';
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
      if (!launchCampaign || (await launchCampaign({ ending, origin, campaign, settings, previousCycle, isCurrent: current })) !== true) {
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
      if (view.screen !== 'held-native-replay-success') return repaint();
      void start();
      return true;
    },
    get failed() { return state === 'failed'; },
    retry() { if (state === 'failed') void start(); }
  });
}
