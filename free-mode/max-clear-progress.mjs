// Web-only completion journal attached to one validated Luoyang II manual save.
// Native tactical proof remains unchanged. Each row is replayed through the
// same stage-specific reward validator used for an ordinary Free Mode win.
import {projectStoryFreeReward,shrinkReceipt,expandReceipt} from './xinye-story-reward.mjs?v=0.73.249';
import {projectChanganVictory} from './changan-free-result-projection.mjs?v=0.73.249';
import {projectThreeKingdomsVictory} from './three-kingdoms-free-result-projection.mjs?v=0.73.249';

import {maxPreviewMask,maxJournalLimit} from './max-progress-meta.mjs';
function project(campaign,stage,receipt,selected) {
  if (stage === 9) return projectThreeKingdomsVictory(campaign.persistentState,receipt,selected).persistentState;
  if (stage === 8) return projectChanganVictory(campaign.persistentState,receipt,selected).persistentState;
  // Once the good ending is verified, the earlier boards can be revisited
  // regardless of mutually exclusive mainline routes.
  return projectStoryFreeReward(stage,campaign,receipt,selected,{afterGoodEnding:true});
}

export function restoreMaxProgress(campaign,entries,legacyThree = false,before = null) {
  const mask = maxPreviewMask(entries) | (legacyThree ? 512 : 0);
  let current = campaign,index=0;
  for (const {stage,receipt,selected} of entries ?? []) {
    if(before)current=before(index,current);
    const full = expandReceipt(current.persistentState,receipt);
    current = {...current,persistentState:project(current,stage,full,selected)};index++;
  }
  if(before)current=before(index,current);
  return {campaign:current,mask};
}

export function appendMaxVictory(campaign,entries,stage,receipt,selected) {
  if ((entries?.length ?? 0) >= maxJournalLimit) throw new RangeError('Max journal full');
  const row = {stage,receipt:shrinkReceipt(campaign.persistentState,receipt),selected:[...selected]};
  const next = [...entries ?? [],row];
  maxPreviewMask(next);
  const persistentState = project(campaign,stage,receipt,selected);
  return {entries:next,persistentState};
}
