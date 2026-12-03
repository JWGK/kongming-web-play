import {readCampaignRecordBits} from '../engine/campaign-records.mjs';

// Called only after the caller's exact route owner has admitted the story
// record. A legacy ledger can be incomplete. Never guess from chapter labels.
export function readFreeModeUnlock(nativeRecordState,stageId){
  if(stageId!==0&&stageId!==1)return 'unsupported';
  try {
    return readCampaignRecordBits(nativeRecordState,'unlockSlots',stageId*8,1)?'unlocked':'locked';
  }catch(error){
    if(error instanceof RangeError&&error.message==='Source record condition is unknown')return 'unconfirmed';
    return 'invalid';
  }
}
