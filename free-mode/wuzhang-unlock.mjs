import {readCampaignRecordBits} from '../engine/campaign-records.mjs';

// Only use a verified, already-selected manual save's native ledger. This helper
// does not authenticate raw saves, create System5 data, or infer unlocks from progress.
export function wuzhangUnlockStatus(nativeRecordState) {
  try {
    return readCampaignRecordBits(nativeRecordState,'unlockSlots',56,1)?'unlocked':'locked';
  } catch (error) {
    return error instanceof RangeError && error.message === 'Source record condition is unknown'?'unconfirmed':'invalid';
  }
}
