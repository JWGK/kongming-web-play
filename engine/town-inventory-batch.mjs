// Shared pure inventory planning. Existing native transactions remain canonical.
// A plan does NOT mutate user state; hosts preflight/replay their receipts and
// commit the whole detached result in one publication.
const EMPTY=255,CAP=99;
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const failure=(reason,extra={})=>Object.freeze({ok:false,reason,...extra});
export function planInventoryBatch(state,intent,{inspect,isAvailable=()=>true}){
 const valid=Array.isArray(state?.party)&&state.party.every(a=>Number.isInteger(a.definitionIndex)&&Array.isArray(a.itemSlots)&&a.itemSlots.length===13&&a.itemSlots.every(x=>int(x,0,255)))&&new Set(state.party.map(a=>a.definitionIndex)).size===state.party.length&&Array.isArray(state?.warehouseCounts)&&state.warehouseCounts.length===255&&state.warehouseCounts.every(n=>int(n,0,255));
 if(!valid)throw Error('invalid_inventory');
 const owner=id=>state.party.find(a=>a.definitionIndex===id&&isAvailable(a));
 const actions=[];
 if(intent.type==='strip'){
  const owners=intent.definitionIndex===null?state.party.filter(isAvailable):[owner(intent.definitionIndex)];
  if(!owners[0])return failure('no_available_owner');
  const add=new Map();
  for(const a of owners)for(let i=0;i<3;i++){
   const slot=a.itemSlots[i];if(slot===EMPTY)continue;
   const next=(add.get(slot)??0)+1;
   if(state.warehouseCounts[slot]+next>CAP)return failure('warehouse_item_capacity',{itemSlotId:slot});
   add.set(slot,next);actions.push({type:'unequip',definitionIndex:a.definitionIndex,inventoryIndex:i});
  }
 }else if(intent.type==='allocate'){
  const a=owner(intent.definitionIndex);if(!a)return failure('no_available_owner');
  if(!Array.isArray(intent.items)||intent.items.length>255)return failure('invalid_selection');
  const qty=new Map();
  for(const row of intent.items){
   const {itemSlotId:id,quantity:n}=row??{};
   if(!int(id,0,254)||!int(n,1,10))return failure('invalid_selection');
   qty.set(id,(qty.get(id)??0)+n);
  }
  const availableSlots=a.itemSlots.slice(3).flatMap((slot,i)=>slot===EMPTY?[i+3]:[]);
  let total=0;
  for(const [id,n] of qty){
   if(!int(n,1,10))return failure('invalid_selection');
   if(inspect(id).category!==3)return failure('not_non_equipment',{itemSlotId:id});
   if(state.warehouseCounts[id]<n)return failure('item_not_owned',{itemSlotId:id});
   total+=n;
  }
  if(total>availableSlots.length)return failure('bag_full',{needed:total,available:availableSlots.length});
  for(const [id,n] of qty)for(let i=0;i<n;i++)actions.push({type:'exchange',from:{ownerDefinitionIndex:null,itemSlotId:id},to:{ownerDefinitionIndex:a.definitionIndex,inventoryIndex:availableSlots.shift()}});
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
   definitionIndex:actor.definitionIndex,nameJa:actor.nameJa,
   equipmentCount:actor.itemSlots.slice(0,3).filter(x=>x!==EMPTY).length,
   bagFree:actor.itemSlots.slice(3).filter(x=>x===EMPTY).length
 }));
 const warehouse=inventory('warehouse').filter(row=>row.category===3&&int(row.count,1,255)&&int(row.itemSlotId,0,254)).map(row=>({
   itemSlotId:row.itemSlotId,nameJa:row.nameJa,category:row.category,count:row.count
 }));
 return {stage,owner:transaction.owner??null,owners,warehouse};
 }catch(error){console.warn('Batch inventory projection unavailable',error);return null;}
}
