import {validateCompletionInventoryJournal} from "../free-mode/completion-inventory-journal.mjs?v=0.73.249-item-stacks";
import {maxClearMask,maxPreviewMask} from '../free-mode/max-progress-meta.mjs';
import {decompressRecordText} from '../entry/local-record-codec.mjs';

const display = 'KONGMING-DISPLAY-STATS/1\n';
const compact = 'KONGMING-LOCAL-COMPACT/1\n';
const historic = 'KONGMING-WUZHANG-HISTORICAL-POST-MANUAL/1\n';
const luoyang = 'KONGMING-LUOYANG-II-POST-MANUAL/1\n';
const completed = 'KONGMING-LUOYANG-II-COMPLETION-MENU-MANUAL/1\n';

// Cheap rejection of unrelated records, before checksumming or expanding a full save.
export function inspectFramePrefix(raw) {
  if (raw.startsWith(compact)) {
    const start = raw.indexOf('\n', compact.length);
    if (start < 0 || start - compact.length > 16) return false;
    const first = JSON.parse(raw.slice(start + 1))[0];
    raw = typeof first?.plain === 'string' ? first.plain : decompressRecordText(first?.compressed).text;
    if (raw.length > 196608) return false;
  }
  if (!raw.startsWith(display)) return false;
  const tag = /^[1-9][0-9]{0,2}\n/.exec(raw.slice(display.length, display.length + 4));
  if (!tag || +tag[0] > 512) return false;
  const offset = display.length + tag[0].length + (+tag[0]);
  const start = display.length + tag[0].length;
  return {
    clear: [historic, luoyang, completed].some(prefix => raw.startsWith(prefix, offset)),
    replay: raw.startsWith('{"version":2,', start)
  };
}

const same = (value, expected) => JSON.stringify(value) === JSON.stringify(expected);
const fields = (value, keys) => value && typeof value === 'object' && same(Object.keys(value), keys.split(' '));
function validateLuoyang(record, turns) {
  const current=record?.version==='chapter5-luoyang-two-post-manual/4';
  return fields(record, 'version channel saveCursor turns map48Anchor map48AnchorTurns map48Suffix map49Tape'+(current?' settings sharedTurns':'')) &&
    ['chapter5-luoyang-two-post-manual/1', 'chapter5-luoyang-two-post-manual/2', 'chapter5-luoyang-two-post-manual/3','chapter5-luoyang-two-post-manual/4'].includes(record.version) &&
    (!current || typeof record.sharedTurns==='boolean' && record.settings && Object.keys(record.settings).sort().join(',')==='battleAnimation,enemyMovement,gameSpeed' && ['on','off'].includes(record.settings.battleAnimation) && ['on','off'].includes(record.settings.enemyMovement) && ['normal','fast'].includes(record.settings.gameSpeed)) &&
    record.channel === 'manual' && record.turns === turns && same(record.saveCursor, [5, 3, 2, 0, 14]) &&
    (typeof record.map48Anchor === 'string' && record.map48Anchor.length > 0 ||
      fields(record.map48Anchor, 'role body') && ['suspend','terminal'].includes(record.map48Anchor.role) && !!record.map48Anchor.body) &&
    Array.isArray(record.map48Suffix) && Array.isArray(record.map49Tape) &&
    record.map49Tape.length > 0 && record.map48Suffix.length + record.map49Tape.length <= 32000;
}

// This is a read-only title check of the checksummed completion envelope, not
// gameplay admission. Opening the selected slot still uses its native proof codec.
export function classifyBonusFrame(frame) {
  if (!frame) return null;
  const {body, turns, nativeTurns,freeWins=0} = frame;
  if (nativeTurns !== (turns === null ? null : turns & 65535)) return null;
  const prefix = [historic, luoyang, completed].find(candidate => body.startsWith(candidate));
  if (!prefix) return null;
  const payload = body.slice(prefix.length);
  const record = JSON.parse(payload);
  if (JSON.stringify(record) !== payload) return null;
  let label, maxMask = 0, goodEnding = false;
  if (prefix === historic) {
    // The reward handoff leaves the authored historical proof unchanged.
    // This remains cheap metadata; opening the save validates the native proof
    // and the full reward projection before attaching anything to the game.
    const reward = record?.freeWuzhangV1;
    const legacy = fields(record, 'version role channel saveCursor turns proof');
    const rewarded = fields(record, 'version role channel saveCursor turns proof freeWuzhangV1') &&
      fields(reward, 'version credit patch') && reward.version === 2 &&
      Number.isInteger(reward.credit) && reward.credit >= 1 && reward.credit <= 3323 &&
      fields(reward.patch, 'version party warehouse discoveries') && reward.patch.version === 1 &&
      Array.isArray(reward.patch.party) && reward.patch.party.length <= 236 &&
      Array.isArray(reward.patch.warehouse) && reward.patch.warehouse.length <= 255 &&
      Array.isArray(reward.patch.discoveries) && reward.patch.discoveries.length <= 255;
    if ((!legacy && !rewarded) || record.version !== 1 ||
        record.role !== 'wuzhang-historical-authored-mode1' || record.channel !== 'manual' ||
        !same(record.saveCursor, [4, 3, 17, 1, 17]) || record.turns !== nativeTurns ||
        typeof record.proof !== 'string' || record.proof.length < 1 || record.proof.length > 1900000) return null;
    label = '史實五丈原・通關';
  } else {
    // Only metadata here. Starting Max replays the native proof and every receipt.
    goodEnding = true;
    maxMask = maxPreviewMask(record.freeMaxVictories) | freeWins;
    const priorThree = record.freeThreeProjection;
    if (Object.hasOwn(record,'freeThreeProjection')) {
      // Match the canonical writer's bounded cumulative projection. The actual
      // item/party deltas and preceding story are verified on selected load.
      if (!fields(priorThree,'version credit patch') || priorThree.version !== 2 ||
          !Number.isInteger(priorThree.credit) || priorThree.credit < 1 || priorThree.credit > 3323 ||
          !fields(priorThree.patch,'version party warehouse discoveries') || priorThree.patch.version !== 1 ||
          !Array.isArray(priorThree.patch.party) || priorThree.patch.party.length > 236 ||
          !Array.isArray(priorThree.patch.warehouse) || priorThree.patch.warehouse.length > 255 ||
          !Array.isArray(priorThree.patch.discoveries) || priorThree.patch.discoveries.length > 255) return null;
      maxMask |= 512;
    }
    if(Object.hasOwn(record,"completionInventoryV1")){try{validateCompletionInventoryJournal(record.completionInventoryV1,record.freeMaxVictories?.length??0)}catch{return null;}delete record.completionInventoryV1;}
    delete record.freeMaxVictories;
    delete record.freeThreeProjection;
    if (prefix === luoyang ? !validateLuoyang(record, nativeTurns) :
        !fields(record, 'version channel sourceCursor turns authored') ||
        record.version !== 'chapter5-luoyang-two-completion-menu-manual/1' || record.channel !== 'manual' ||
        !same(record.sourceCursor, [5, 3, 9, 1, 54]) || record.turns !== nativeTurns ||
        !validateLuoyang(record.authored, nativeTurns)) return null;
    label = '洛陽好結局・通關';
  }
  return Object.freeze({label: label + (turns === null ? '' : '\n累計回合：' + turns), goodEnding, maxMask, max:goodEnding&&maxMask===maxClearMask});
}
