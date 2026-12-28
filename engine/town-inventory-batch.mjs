import {equipmentOwnerModel,equipmentClassName} from "./town-equipment-preview.mjs?v=0.73.296";
import {bagStack,stackCount,groupBagStacks,findBagDestination,validateItemStacks} from "./item-stacks.mjs?v=0.73.249";
import {planStackAllocationActions,executeTownStackAction} from "./town-stack-actions.mjs?v=0.73.249";
// Shared pure inventory planning. Existing native transactions remain canonical.
// A plan does NOT mutate user state; hosts preflight/replay their receipts and
// commit the whole detached result in one publication.
const EMPTY=255,CAP=99;
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const failure=(reason,extra={})=>Object.freeze({ok:false,reason,...extra});
const exact=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===keys;
export function validEquipmentBatchIntent(intent){
 if(!exact(intent,'changes,type')||intent.type!=='equipBatch'||!Array.isArray(intent.changes)||intent.changes.length<1||intent.changes.length>255)return false;
 const seen=new Set();
 for(const row of intent.changes){
  if(!exact(row,'definitionIndex,inventoryIndex,itemSlotId')||!int(row.definitionIndex,0,511)||!int(row.inventoryIndex,0,2)||!(row.itemSlotId===null||int(row.itemSlotId,0,254)))return false;
  const key=row.definitionIndex+':'+row.inventoryIndex;if(seen.has(key))return false;seen.add(key);
 }
 return true;
}
// Plan one native equip/unequip receipt per changed slot, on a detached stock
// simulation. Native equip returns the old item before decrementing the new
// stock; preserve that order. Reorder only explicitly selected independent
// slot changes to resolve stock dependencies; never remove unselected gear.
export function planEquipmentBatch(state,intent,{inspect,isAvailable=()=>true}={}){
 if(!validEquipmentBatchIntent(intent))return failure('invalid_selection');
 if(!Array.isArray(state?.party)||!Array.isArray(state.warehouseCounts)||state.warehouseCounts.length!==255||typeof inspect!=='function')return failure('invalid_inventory');
 const stock=[...state.warehouseCounts],pending=[];
 try{
  for(const row of intent.changes){
   const actor=state.party.find(a=>a.definitionIndex===row.definitionIndex&&isAvailable(a));
   if(!actor||!Array.isArray(actor.itemSlots)||actor.itemSlots.length!==13)return failure('no_available_owner');
   const old=actor.itemSlots[row.inventoryIndex],next=row.itemSlotId===null?EMPTY:row.itemSlotId;
   if(!int(old,0,255))return failure('invalid_inventory');
   if(next!==EMPTY){
    const inspected=inspect(next,actor.definitionIndex);
    if(!inspected||inspected.itemSlotId!==next||inspected.category!==row.inventoryIndex||inspected.eligible!==true)return failure('incompatible_class',{definitionIndex:row.definitionIndex,itemSlotId:next});
   }
   if(old!==next)pending.push({...row,old,next});
  }
 }catch{return failure('invalid_selection');}
 pending.sort((a,b)=>a.definitionIndex-b.definitionIndex||a.inventoryIndex-b.inventoryIndex);
 const actions=[];
 while(pending.length){
  const runnable=pending.findIndex(r=>(r.old===EMPTY||stock[r.old]<CAP)&&(r.next===EMPTY||stock[r.next]>0));
  if(runnable<0){
   const blocked=pending.find(r=>r.old!==EMPTY&&stock[r.old]>=CAP);
   return failure(blocked?'replaced_item_warehouse_capacity':'item_not_in_warehouse',{itemSlotId:blocked?.old??pending[0].next});
  }
  const r=pending.splice(runnable,1)[0];
  if(r.old!==EMPTY)stock[r.old]++;
  if(r.next!==EMPTY){stock[r.next]--;actions.push(Object.freeze({type:'equip',definitionIndex:r.definitionIndex,itemSlotId:r.next}));}
  else actions.push(Object.freeze({type:'unequip',definitionIndex:r.definitionIndex,inventoryIndex:r.inventoryIndex}));
 }
 return Object.freeze({ok:true,actions:Object.freeze(actions)});
}

export function planInventoryBatch(state,intent,{inspect,isAvailable=()=>true}){
 const valid=Array.isArray(state?.party)&&state.party.every(a=>Number.isInteger(a.definitionIndex)&&Array.isArray(a.itemSlots)&&a.itemSlots.length===13&&a.itemSlots.every(x=>int(x,0,255)))&&new Set(state.party.map(a=>a.definitionIndex)).size===state.party.length&&Array.isArray(state?.warehouseCounts)&&state.warehouseCounts.length===255&&state.warehouseCounts.every(n=>int(n,0,255));
 if(!valid)throw Error('invalid_inventory');
 if(intent?.type==='equipBatch')return planEquipmentBatch(state,intent,{inspect,isAvailable});
 const owner=id=>state.party.find(a=>a.definitionIndex===id&&isAvailable(a));
 const actions=[];
 if(intent.type==='strip'||intent.type==='stripAllCarried'){
  const all=intent.type==='stripAllCarried';
  const owners=intent.definitionIndex===null?state.party.filter(isAvailable):[owner(intent.definitionIndex)];
  if(!owners[0])return failure('no_available_owner');
  const add=new Map(),isTool=id=>inspect(id).category===3;
  try{
   for(const a of owners){
    if(all)validateItemStacks(a,isTool);
    for(let i=0;i<(all?13:3);i++){
     const slot=a.itemSlots[i];if(slot===EMPTY)continue;
     const quantity=i<3?1:stackCount(a,i);
     if(i>=3&&!isTool(slot))return failure('not_non_equipment',{itemSlotId:slot});
     const next=(add.get(slot)??0)+quantity;
     if(state.warehouseCounts[slot]+next>CAP)return failure('warehouse_item_capacity',{itemSlotId:slot,quantity:next,warehouseCount:state.warehouseCounts[slot]});
     add.set(slot,next);
     // Each slot is an established native receipt; no implicit compaction, deletion or new save format.
     if(i<3)actions.push({type:'unequip',definitionIndex:a.definitionIndex,inventoryIndex:i});
     else actions.push({type:'stackMove',from:{ownerDefinitionIndex:a.definitionIndex,inventoryIndex:i},to:{ownerDefinitionIndex:null,itemSlotId:slot},quantity});
    }
   }
  }catch(error){if(error instanceof RangeError)return failure(error.message);throw error;}
 }else if(['allocate','organize','use','return','transfer'].includes(intent.type)){
  const a=owner(intent.definitionIndex);if(!a)return failure('no_available_owner');
  const isTool=id=>inspect(id).category===3;
  try{
   validateItemStacks(a,isTool);
   if(intent.type==='organize'){
     const next=structuredClone(a);groupBagStacks(next,isTool);
     if(JSON.stringify(next)!==JSON.stringify(a))actions.push({type:'stackGroup',definitionIndex:a.definitionIndex});
   }else if(intent.type==='allocate'){
     if(!Array.isArray(intent.items)||intent.items.length>255)return failure('invalid_selection');
     const qty=new Map();
     for(const row of intent.items){const {itemSlotId:id,quantity:n}=row??{};
       if(!int(id,0,254)||!int(n,1,99))return failure('invalid_selection');
       qty.set(id,(qty.get(id)??0)+n);
     }
     const next=structuredClone(a);groupBagStacks(next,isTool);
     if(JSON.stringify(next)!==JSON.stringify(a))actions.push({type:'stackGroup',definitionIndex:a.definitionIndex});
     actions.push(...planStackAllocationActions(next,state.warehouseCounts,[...qty].map(([itemSlotId,quantity])=>({itemSlotId,quantity})),isTool));
   }else{
     const {inventoryIndex,quantity}=intent;
     if(!int(inventoryIndex,3,12)||!int(quantity,1,99))return failure('invalid_selection');
     const id=a.itemSlots[inventoryIndex];
     if(id===255||!isTool(id)||quantity>stackCount(a,inventoryIndex))return failure('item_not_owned');
     if(intent.type==='use'){
       if(!inspect(id).townUsable)return failure('not_usable_in_town');
       for(let i=0;i<quantity;i++)actions.push({type:'use',definitionIndex:a.definitionIndex,inventoryIndex});
     }else if(intent.type==='return'){
       if(state.warehouseCounts[id]+quantity>CAP)return failure('warehouse_item_capacity');
       actions.push({type:'stackMove',from:{ownerDefinitionIndex:a.definitionIndex,inventoryIndex},to:{ownerDefinitionIndex:null,itemSlotId:id},quantity});
     }else{
       const target=owner(intent.targetDefinitionIndex);
       if(!target||target===a)return failure('no_available_owner');
       const draft=structuredClone(target);groupBagStacks(draft,isTool);
       if(JSON.stringify(draft)!==JSON.stringify(target))actions.push({type:'stackGroup',definitionIndex:target.definitionIndex});
       let left=quantity;
       while(left){
         const slot=findBagDestination(draft,id);if(slot<3)return failure('bag_full');
         const n=Math.min(left,CAP-stackCount(draft,slot));
         actions.push({type:'stackMove',from:{ownerDefinitionIndex:a.definitionIndex,inventoryIndex},to:{ownerDefinitionIndex:target.definitionIndex,inventoryIndex:slot},quantity:n});
         // model recipient only for destination planning, source slot never compacts.
         const ids=bagStack(draft,slot);
         draft.itemSlots[slot]=id;
         if(ids.length+n>1)(draft.itemStacks??={})[slot]=[...ids,...Array(n).fill(id)];
         left-=n;
       }
     }
   }
  }catch(error){if(error instanceof RangeError)return failure(error.message);throw error;}
 }else throw Error('invalid_intent');
 const freeze=a=>{if(a.from)Object.freeze(a.from);if(a.to)Object.freeze(a.to);return Object.freeze(a)};
 return Object.freeze({ok:true,actions:Object.freeze(actions.map(freeze))});
}
export function previewInventoryOperations({persistentState,rngState,actions,operate}){
 let p=structuredClone(persistentState),r=rngState,events=[];
 for(const action of actions){
   const result=operate({persistentState:p,rngState:r,action});
   if(!result.applied)return {applied:false,reason:result.reason};
   p=result.persistentState;r=result.rngState??r;events.push(...result.events??[]);
 }
 return {applied:true,persistentState:p,rngState:r,events};
}

// A transaction's host retains authority over exact ownership, source receipts
// and journal limits. No mutation is published unless the entire preparation
// succeeded. Legacy single operations pass a one-element array to the same port.
export function runInventoryTransaction({actions,prepare,commit}){
 if(!Array.isArray(actions)||typeof prepare!=='function'||typeof commit!=='function')
   throw new TypeError('invalid_inventory_transaction');
 if(!actions.length)return Object.freeze({applied:true,noop:true});
 const candidate=prepare(Object.freeze([...actions]));
 if(!candidate||candidate.applied!==true)return candidate??Object.freeze({applied:false,reason:'prepare_failed'});
 return commit(candidate);
}

// Render-only projection. Do not publish full persistent/proof state to modal.
export function inventoryBatchView({persistentState,stage,transaction,inventory,isAvailable=()=>true}){
 if(transaction?.type!=='manage'||!['owners','inventoryView'].includes(stage))return null;
 try{
 const owners=persistentState.party.filter(isAvailable).map(actor=>({
   definitionIndex:actor.definitionIndex,nameJa:actor.nameJa,classIndex:actor.classIndex,classNameJa:equipmentClassName(actor.classIndex),equipmentModel:equipmentOwnerModel(actor,persistentState),
   equipmentCount:actor.itemSlots.slice(0,3).filter(x=>x!==EMPTY).length,
   bagFree:actor.itemSlots.slice(3).filter(x=>x===EMPTY).length,
   bag:actor.itemSlots.flatMap((id,index)=>index>=3&&id!==EMPTY?[{itemSlotId:id,inventoryIndex:index,quantity:stackCount(actor,index)}]:[])
 }));
 const warehouseRows=inventory('warehouse');
 const equipmentWarehouse=warehouseRows.filter(row=>int(row.category,0,2)&&int(row.count,1,255)&&int(row.itemSlotId,0,254)&&int(row.definitionId,0,254)).map(row=>({itemSlotId:row.itemSlotId,definitionId:row.definitionId,nameJa:row.nameJa,category:row.category,count:row.count}));
 const warehouse=warehouseRows.filter(row=>row.category===3&&int(row.count,1,255)&&int(row.itemSlotId,0,254)).map(row=>({
   itemSlotId:row.itemSlotId,nameJa:row.nameJa,category:row.category,count:row.count
 }));
 const bag=Number.isInteger(transaction.owner)?inventory(transaction.owner).filter(row=>row.category===3&&row.inventoryIndex>=3).map(row=>({
   itemSlotId:row.itemSlotId,inventoryIndex:row.inventoryIndex,nameJa:row.nameJa,
   count:owners.find(a=>a.definitionIndex===transaction.owner)?.bag.find(r=>r.inventoryIndex===row.inventoryIndex)?.quantity??1,
   townUsable:!!row.townUsable,townUseEligible:row.townUseEligible!==false
 })):[];return {stage,owner:transaction.owner??null,owners,warehouse,equipmentWarehouse,bag};
 }catch(error){console.warn('Batch inventory projection unavailable',error);return null;}
}
