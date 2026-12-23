import {allCarriedItemIds,copyItemStacks,replaceItemInventory,validateItemStacks,stackToolFromPool} from "../engine/item-stacks.mjs?v=0.73.249";
// Battle result -> story-resource delta. The story owner still has to
// authenticate the exact checkpoint and write via the shared same-slot writer.
// This helper never takes raw saves, changes a native battle frame or accesses storage.
import nativeCache from './xinye-source.mjs';

const cache = new Set(nativeCache.reward.tilePrizes.idsInOrder);
const award = 117;
const mayDiscover = new Set([...cache, award]);
const fields = 'definitionIndex,experience,itemSlots,lastLearnedStrategyMarker,level';
const int = (x,min,max) => Number.isInteger(x) && x>=min && x<=max;
const need = (pass,reason) => { if(!pass) throw new RangeError('FREE_CHENCANG_QISHAN_'+reason); };
const byteArray = (value,count) => Array.isArray(value) && value.length===count &&
  Array.from({length:count},(_,i)=>int(value[i],0,255)).every(Boolean);
const keys = (value,expected) => Object.keys(value??{}).sort().join(',')===expected;
const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);
const progress = (u) => ({
  definitionIndex:u.definitionIndex, experience:u.experience, itemSlots:[...u.itemSlots],...copyItemStacks(u),
  lastLearnedStrategyMarker:u.lastLearnedStrategyMarker, level:u.level,
});
const bit = (bytes,id) => (bytes[id>>3] & (1<<(id&7)))!==0;

function validateProgress(before, after, isTool) {
  validateItemStacks(after,isTool);
  need(keys(after,after.itemStacks===undefined?fields:"definitionIndex,experience,itemSlots,itemStacks,lastLearnedStrategyMarker,level") && int(after.level,before.level,99) &&
    int(after.experience,0,255) && int(after.lastLearnedStrategyMarker,0,255) &&
    byteArray(after.itemSlots,13),'RESULT_UNIT');
  if(after.level===before.level)
    need(after.experience>=before.experience &&
      after.lastLearnedStrategyMarker===before.lastLearnedStrategyMarker,'RESULT_PROGRESS_BACKWARD');
  if(before.level===99)
    need(after.level===99&&after.experience===before.experience,'RESULT_LEVEL_CAP');
  if(after.level!==before.level || after.experience!==before.experience)
    need(after.experience<100,'RESULT_EXPERIENCE_REMAINDER');
}

function inventory(p) {
  const counts=[...p.warehouseCounts];
  for(const u of p.party)for(const id of allCarriedItemIds(u))counts[id]++;
  return counts;
}

function validateLoot(before,after,credit=1) {
  need(before.discoveryBytes.every((v,i)=>(v & after.discoveryBytes[i])===v) &&
    !(after.discoveryBytes[31]&~before.discoveryBytes[31]&128) &&
    bit(after.discoveryBytes,award),'RESULT_DISCOVERY');
  const previous=inventory(before), current=inventory(after);
  let cachesWon=0;
  for(let id=0;id<255;id++){
    const increased=current[id]-previous[id];
    const newDiscovery=bit(after.discoveryBytes,id)&&!bit(before.discoveryBytes,id);
    need(!newDiscovery||mayDiscover.has(id),'RESULT_NON_STAGE_DISCOVERY');
    need(!newDiscovery||before.itemInstances[id]?.definitionId!==255,'RESULT_EMPTY_INSTANCE');
    if(increased>0){
      need(bit(after.discoveryBytes,id)&&mayDiscover.has(id),'RESULT_NON_STAGE_GAIN');
      if(id===award)need(increased<=credit,'RESULT_AWARD_LIMIT');
      else cachesWon+=increased;
    }
    need(after.warehouseCounts[id]<=Math.max(99,before.warehouseCounts[id]),'RESULT_WAREHOUSE_CAP');
  }
  need(cachesWon<=2*credit,'RESULT_CACHE_LIMIT');
}

// Build an independently replayable one-win delta for the authenticated
// checkpoint. It cannot project cash, item definitions, story fields, or an
// off-squad unit change. Multiple wins should be sequential against the
// already verified last projected checkpoint, not re-based on a stale one.
export function projectChencangQishanVictory(prior,receipt,selection) {
  need(Array.isArray(prior?.party)&&prior.itemInstances?.length===255&&
    prior.itemInstances[award]?.slotId===award&&prior.itemInstances[award].definitionId===award&&
    byteArray(prior.warehouseCounts,255)&&byteArray(prior.discoveryBytes,32),'RESULT_BASELINE');
  need(Array.isArray(selection),'RESULT_SELECTION');
  const squad=new Set(selection);
  need(squad.size===selection.length&&squad.has(0)&&squad.size<=15&&
    selection.every(id=>int(id,0,235)&&prior.party.some(u=>u.definitionIndex===id)),'RESULT_SELECTION');
  need(receipt?.kind==='local-chencang-qishan-victory-exit'&&receipt.contextId==='6:0:6'&&receipt.sourceRecord===11&&
    receipt.returnCode===7&&int(receipt.rawTurns,1,25)&&receipt.currency===prior.currency&&
    byteArray(receipt.warehouseCounts,255)&&byteArray(receipt.discoveryBytes,32)&&
    Array.isArray(receipt.allies)&&receipt.allies.length<=squad.size,'RESULT_RECEIPT');
  const out=structuredClone(prior), seen=new Set(), slots=new Set();
  for(const earned of receipt.allies){
    const id=earned.definitionIndex;
    need(squad.has(id)&&!seen.has(id)&&int(earned.slotIndex,0,14)&&!slots.has(earned.slotIndex),'RESULT_ACTOR');
    seen.add(id);slots.add(earned.slotIndex);
    const target=out.party.find(unit=>unit.definitionIndex===id);
    need(target.classIndex===earned.classIndex&&byteArray(earned.itemSlots,13),'RESULT_ACTOR_CLASS');
    const patch=progress(earned);
    validateProgress(target,patch,stackToolFromPool(prior.itemInstances));
    Object.assign(target,patch);replaceItemInventory(target,patch,stackToolFromPool(prior.itemInstances));
  }
  out.warehouseCounts=[...receipt.warehouseCounts];
  out.discoveryBytes=[...receipt.discoveryBytes];
  validateLoot(prior,out);
  const patch={
    version:1,
    party:out.party.map(progress).filter(after=>!same(after,progress(prior.party.find(u=>u.definitionIndex===after.definitionIndex))))
      .sort((a,b)=>a.definitionIndex-b.definitionIndex),
    warehouse:out.warehouseCounts.flatMap((qty,id)=>qty===prior.warehouseCounts[id]?[]:[[id,qty]]),
    discoveries:Array.from({length:255},(_,id)=>id)
      .filter(id=>bit(out.discoveryBytes,id)&&!bit(prior.discoveryBytes,id)),
  };
  return {persistentState:out,patch};
}

function applyProjection(prior,patch,credit,partyLimit) {
  need(Array.isArray(prior?.party)&&prior.itemInstances?.length===255&&
    prior.itemInstances[award]?.slotId===award&&prior.itemInstances[award].definitionId===award&&
    byteArray(prior.warehouseCounts,255)&&byteArray(prior.discoveryBytes,32),'RESULT_BASELINE');
  need(keys(patch,'discoveries,party,version,warehouse')&&patch.version===1&&
    Array.isArray(patch.party)&&patch.party.length<=partyLimit&&Array.isArray(patch.warehouse)&&patch.warehouse.length<=255&&
    Array.isArray(patch.discoveries)&&patch.discoveries.length<=mayDiscover.size,'RESULT_PROJECTION');
  const out=structuredClone(prior);
  let last=-1;
  for(const actor of patch.party){
    const id=actor?.definitionIndex;
    need(int(id,last+1,235),'RESULT_PROJECTED_ACTOR');last=id;
    const target=out.party.find(u=>u.definitionIndex===id);
    need(target,'RESULT_PROJECTED_ACTOR');
    validateProgress(target,actor,stackToolFromPool(prior.itemInstances));Object.assign(target,progress(actor));replaceItemInventory(target,actor,stackToolFromPool(prior.itemInstances));
  }
  last=-1;
  for(const row of patch.warehouse){
    need(Array.isArray(row)&&row.length===2&&int(row[0],last+1,254)&&int(row[1],0,255),'RESULT_PROJECTED_QUANTITY');
    last=row[0];out.warehouseCounts[last]=row[1];
  }
  last=-1;
  for(const id of patch.discoveries){
    need(int(id,last+1,254)&&mayDiscover.has(id)&&!bit(prior.discoveryBytes,id),'RESULT_PROJECTED_DISCOVERY');
    last=id;out.discoveryBytes[id>>3]|=1<<(id&7);
  }
  validateLoot(prior,out,credit);
  return out;
}

export function restoreChencangQishanVictoryProjection(prior,patch){
  return applyProjection(prior,patch,1,15);
}

// One compact delta per source save, not an ever-growing list of wins.
// credit is only a bound on the magnitude of the accumulated item delta.
// Once it reaches the largest physically possible stack plus personal
// slots it can be saturated; further wins still award their native result.
const physicalCreditFor=(stock,patch)=>stock?.party?.some(a=>a.itemStacks)||patch?.party?.some(a=>a.itemStacks)?255+236*(3+990):255+236*13;
export function restoreChencangQishanCumulativeProjection(stock,projection){
  need(keys(projection,'credit,patch,version')&&projection.version===2&&
    int(projection.credit,1,physicalCreditFor(stock,projection.patch)),'RESULT_CUMULATIVE');
  return applyProjection(stock,projection.patch,projection.credit,stock.party.length);
}
export function advanceChencangQishanCumulativeProjection(stock,prior,receipt,selection){
  const before=prior===null?stock:restoreChencangQishanCumulativeProjection(stock,prior);
  const {persistentState:out}=projectChencangQishanVictory(before,receipt,selection);
  const patch={
    version:1,
    party:out.party.map(progress).filter(after=>!same(after,progress(stock.party.find(u=>u.definitionIndex===after.definitionIndex))))
      .sort((a,b)=>a.definitionIndex-b.definitionIndex),
    warehouse:out.warehouseCounts.flatMap((qty,id)=>qty===stock.warehouseCounts[id]?[]:[[id,qty]]),
    discoveries:Array.from({length:255},(_,id)=>id)
      .filter(id=>bit(out.discoveryBytes,id)&&!bit(stock.discoveryBytes,id)),
  };
  const result={version:2,credit:Math.min((prior?.credit??0)+1,physicalCreditFor(stock,patch)),patch};
  need(same(restoreChencangQishanCumulativeProjection(stock,result),out),'RESULT_CUMULATIVE_ROUNDTRIP');
  return result;
}
