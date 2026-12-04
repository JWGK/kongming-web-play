import {readCampaignRecordBits} from '../engine/campaign-records.mjs';

// Native opcode 2B:08 at [5,2,1,12,14]. Unknown evidence is distinct
// from an explicitly locked slot. Only query an authenticated story save.
export function changanUnlockStatus(nativeRecordState){
 try{return readCampaignRecordBits(nativeRecordState,'unlockSlots',64,1)?'unlocked':'locked';}
 catch(error){
  return error instanceof RangeError&&error.message==='Source record condition is unknown'?'unconfirmed':'invalid';
 }
}
