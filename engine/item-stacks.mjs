// Web inventory extension. The native 13-slot array remains the source of
// concrete item identities. Only non-equipment bag cells have extra copies.
// Absent itemStacks means the exact old representation (no save rewrite).
export const EMPTY_ITEM = 255;
export const STACK_CAP = 99;
const validInt = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
const bagIndex = i => validInt(i,3,12);
const assert = (condition, text) => { if (!condition) throw new RangeError(text); };

export function validateItemStacks(actor, isTool = () => true) {
  assert(Array.isArray(actor?.itemSlots) && actor.itemSlots.length === 13 &&
    actor.itemSlots.every(v => validInt(v,0,255)), 'invalid_item_slots');
  if (actor.itemStacks === undefined) return undefined;
  const stacks = actor.itemStacks;
  assert(stacks && Object.getPrototypeOf(stacks) === Object.prototype, 'invalid_item_stacks');
  const entries = Object.entries(stacks);
  assert(entries.length > 0 && entries.length <= 10, 'invalid_item_stacks');
  const result = {};
  for (const [key, ids] of entries) {
    const i = Number(key);
    assert(String(i) === key && bagIndex(i) && Array.isArray(ids) &&
      validInt(ids.length,2,STACK_CAP) && ids[0] === actor.itemSlots[i] &&
      Array.from(ids).every(id => validInt(id,0,254) && id === ids[0] && isTool(id)),
      'invalid_item_stack');
    result[i] = [...ids];
  }
  return result;
}
export function copyItemStacks(actor, isTool) {
  const normalized = validateItemStacks(actor,isTool);
  return normalized ? {itemStacks:normalized} : {};
}
export function bagStack(actor,index) {
  assert(bagIndex(index), 'invalid_bag_index');
  const ids = actor.itemStacks?.[index];
  return ids ? [...ids] : actor.itemSlots[index] === EMPTY_ITEM ? [] : [actor.itemSlots[index]];
}
export function stackCount(actor,index) {return bagStack(actor,index).length;}
export function setBagStack(actor,index,ids) {
  assert(bagIndex(index) && Array.isArray(ids) && ids.length <= STACK_CAP &&
    Array.from(ids).every(id => validInt(id,0,254) && id===ids[0]), 'invalid_item_stack');
  actor.itemSlots[index] = ids[0] ?? EMPTY_ITEM;
  if (ids.length > 1) (actor.itemStacks ??= {})[index] = [...ids];
  else if (actor.itemStacks) {
    delete actor.itemStacks[index];
    if (!Object.keys(actor.itemStacks).length) delete actor.itemStacks;
  }
}
export function takeBagItem(actor,index,expectedId) {
  const ids=bagStack(actor,index);
  assert(ids.length && (expectedId===undefined||ids[0]===expectedId),'item_not_owned');
  const id = ids.shift();
  setBagStack(actor,index,ids);
  return id;
}
export function findBagDestination(actor,id,{allowStack=true}={}) {
  assert(validInt(id,0,254),'invalid_item_instance');
  if (allowStack) for(let i=3;i<13;i++)
    if(actor.itemSlots[i]===id && stackCount(actor,i)<STACK_CAP) return i;
  return actor.itemSlots.findIndex((v,i)=>i>=3&&v===EMPTY_ITEM);
}
export function putBagItem(actor,index,id,{allowStack=true}={}) {
  const ids=bagStack(actor,index);
  assert(validInt(id,0,254)&&ids.length<STACK_CAP&&
    (!ids.length||(allowStack&&ids[0]===id)),'bag_slot_incompatible');
  setBagStack(actor,index,[...ids,id]);
}
export function compactBagStacks(actor) {
  const rows=Array.from({length:10},(_,i)=>bagStack(actor,i+3)).filter(ids=>ids.length);
  for(let i=3;i<13;i++)setBagStack(actor,i,rows[i-3]??[]);
}
// Explicit migration/normalization only. Never implicitly reinterpret historical
// action streams: their original slot indices must still replay identically.
export function groupBagStacks(actor,isTool) {
  validateItemStacks(actor,isTool);
  const rows=[];
  for(let i=3;i<13;i++)for(const id of bagStack(actor,i)){
    const row=isTool(id)?rows.find(x=>x[0]===id&&x.length<STACK_CAP):null;
    if(row)row.push(id);else rows.push([id]);
  }
  assert(rows.length<=10,'bag_full');
  for(let i=3;i<13;i++)setBagStack(actor,i,rows[i-3]??[]);
}
export function planTownStackAllocation(actor,warehouseCounts,items,isTool) {
  assert(Array.isArray(warehouseCounts)&&warehouseCounts.length===255,'invalid_warehouse');
  const draft=structuredClone(actor),counts=[...warehouseCounts],steps=[];
  validateItemStacks(draft,isTool);
  const seen=new Set();
  for(const {itemSlotId:id,quantity} of items){
    assert(validInt(id,0,254)&&isTool(id)&&validInt(quantity,1,99)&&!seen.has(id),'invalid_selection');
    seen.add(id);
    assert(counts[id]>=quantity,'item_not_owned');
    for(let n=0;n<quantity;n++){
      const index=findBagDestination(draft,id);
      assert(index>=3,'bag_full');
      putBagItem(draft,index,id);
      counts[id]--;
      steps.push({itemSlotId:id,inventoryIndex:index});
    }
  }
  return {actor:draft,warehouseCounts:counts,steps};
}
// Accounting includes every carried copy, not merely occupied cells.
export function allCarriedItemIds(actor){
  return [...actor.itemSlots.slice(0,3).filter(id=>id!==EMPTY_ITEM),
    ...Array.from({length:10},(_,i)=>bagStack(actor,i+3)).flat()];
}
export function replaceItemInventory(target,source,isTool){
  const extension=copyItemStacks(source,isTool);target.itemSlots=[...source.itemSlots];
  if(extension.itemStacks)target.itemStacks=extension.itemStacks;else delete target.itemStacks;
  return target;
}
export function isMappedStackTool(actor,id){
  const def=actor.statsSource?.itemInstances?.find(x=>x.slotId===id)?.definitionId;
  return Number.isInteger(def)&&def>=128&&def<=194;
}
export const stackToolFromPool=pool=>id=>{
  const def=pool?.[id]?.definitionId;
  return Number.isInteger(def)&&def>=128&&def<=194;
};
