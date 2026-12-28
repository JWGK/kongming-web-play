import {queuePreviousSaveBackup} from "../entry/previous-record-backup.mjs?v=0.73.298";
import {createCampaignStorage} from '../campaign-storage.mjs';

// Slot selection gives the exact stored (possibly compressed) bytes. The story
// owner validates both logical records and supplies the permitted successor.
// This layer changes only that manual key, never the shared suspend or another slot.
export function createFreeRewardWriter({storage,slot,expectedRaw,codec,validateSuccessor,finish=(old,next)=>next,onRecordReplaced=queuePreviousSaveBackup}={}) {
  if(!Number.isInteger(slot)||slot<1||slot>5||typeof expectedRaw!=='string'||!expectedRaw.length||
    typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||
    typeof validateSuccessor!=='function'||typeof finish!=='function'||!['compress','expand','checksum'].every(k=>typeof codec?.[k]==='function'))
    throw new TypeError('Exact manual slot, codec, and story owner required');
  const key='kongming-first-battle.slot.v1.'+slot;
  let spent=false;
  function write(nextLogical){
    if(spent)return 'spent';
    if(storage.getItem(key)!==expectedRaw)return 'changed';
    if(typeof nextLogical!=='string'||!nextLogical.length||nextLogical.length>2000550||
       !nextLogical.startsWith('KONGMING-DISPLAY-STATS/1\n'))return 'invalid';

    // Stage compression off-storage. Never pass the ordinary save's retire
    // callbacks, even if the shared codec configuration has them.
    const map=new Map([[key,expectedRaw]]);
    const io={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
    const transport={compress:codec.compress,expand:codec.expand,checksum:codec.checksum};
    const stage=createCampaignStorage(io,transport);
    const oldLogical=stage.getItem(key);
    if(validateSuccessor(oldLogical,nextLogical)!==true)return 'invalid';
    // Only the already-admitted reward may record a scoped victory. Include
    // it in the same physical write, not a separate shared progress counter.
    nextLogical=finish(oldLogical,nextLogical);
    if(typeof nextLogical!=='string'||!nextLogical.startsWith('KONGMING-DISPLAY-STATS/1\n')||nextLogical.length>2000550)return 'invalid';
    // A no-op still binds to the selected slot and cannot be applied twice.
    if(nextLogical!==oldLogical)stage.setItem(key,nextLogical);
    if(createCampaignStorage(io,transport).getItem(key)!==nextLogical)return 'invalid';
    const physical=map.get(key);
    // Re-read after all validation and packing; comparing only during
    // compression would miss a change since deployment (including small saves).
    if(storage.getItem(key)!==expectedRaw)return 'changed';
    if(physical===expectedRaw){spent=true;return 'unchanged';}
    // No await between this final compare and set. This does not pretend
    // localStorage has a cross-process transactional compare-and-swap.
    storage.setItem(key,physical);
    spent=true;
    try{
      if(storage.getItem(key)!==physical)return 'unconfirmed';
      try{onRecordReplaced?.({key,previousPhysical:expectedRaw,nextLogical,isCurrent:()=>storage.getItem(key)===physical})}catch{}
      return 'written';
    }catch{return 'unconfirmed';}
  }
  return Object.freeze({write});
}
