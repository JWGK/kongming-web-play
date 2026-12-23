// Versioned explicit inventory receipts, distinct from the GBA legacy tuple
// operations. Historical receipts decode unchanged and never auto-compact.
import {bagStack,findBagDestination,putBagItem,takeBagItem,groupBagStacks,validateItemStacks,STACK_CAP} from './item-stacks.mjs?v=0.73.249';
const exact = (o, keys) => o && Object.getPrototypeOf(o)===Object.prototype && Object.keys(o).sort().join(',')===keys;
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const check=(v,reason)=>{if(!v)throw new RangeError(reason);};
const owner=(p,id)=>p.party.find(a=>a.definitionIndex===id&&[0,6].includes(a.entityControlClass));
const endpoint = e => e?.ownerDefinitionIndex===null
 ? exact(e,'itemSlotId,ownerDefinitionIndex')&&int(e.itemSlotId,0,254)
 : exact(e,'inventoryIndex,ownerDefinitionIndex')&&int(e.ownerDefinitionIndex,0,511)&&int(e.inventoryIndex,3,12);
export const stackActionTypes=Object.freeze(['stackMove','stackGroup','stackUse','stackBuy']);
export function validateStackAction(action){
 switch(action?.type){
 case 'stackMove':
  check(exact(action,'from,quantity,to,type')&&endpoint(action.from)&&endpoint(action.to)&&
   !(action.from.ownerDefinitionIndex===null&&action.to.ownerDefinitionIndex===null)&&
   int(action.quantity,1,STACK_CAP),'invalid_stack_move');
  break;
 case 'stackGroup':
  check(exact(action,'definitionIndex,type')&&int(action.definitionIndex,0,511),'invalid_stack_group');break;
 case 'stackBuy':
  check(exact(action,'cityId,itemSlotId,shop,targetDefinitionIndex,type')&&int(action.cityId,0,255)&&['weapons','tools'].includes(action.shop)&&int(action.itemSlotId,0,254)&&int(action.targetDefinitionIndex,0,511),'invalid_stack_buy');break;
 case 'stackUse':
  check(exact(action,'definitionIndex,inventoryIndex,quantity,type')&&int(action.definitionIndex,0,511)&&
    int(action.inventoryIndex,3,12)&&int(action.quantity,1,STACK_CAP),'invalid_stack_use');break;
 default:throw new RangeError('unknown_stack_action');
 }
 return action;
}
const encodeEnd=e=>[e.ownerDefinitionIndex??-1,e.ownerDefinitionIndex===null?e.itemSlotId:e.inventoryIndex];
const decodeEnd=(owner,id)=>owner===-1?{ownerDefinitionIndex:null,itemSlotId:id}:{ownerDefinitionIndex:owner,inventoryIndex:id};
export function encodeStackAction(a){
 validateStackAction(a);
 switch(a.type){
 case 'stackMove':return [7,...encodeEnd(a.from),...encodeEnd(a.to),a.quantity];
 case 'stackGroup':return [8,a.definitionIndex];
 case 'stackUse':return [9,a.definitionIndex,a.inventoryIndex,a.quantity];
 case 'stackBuy':return [10,a.cityId,a.shop==='weapons'?0:1,a.itemSlotId,a.targetDefinitionIndex];
 }
}
export function decodeStackAction(tuple){
 check(Array.isArray(tuple)&&Array.from(tuple).every(Number.isInteger),'invalid_stack_tuple');
 const [opcode,a,b,c,d,q]=tuple;let action;
 if(opcode===7&&tuple.length===6)action={type:'stackMove',from:decodeEnd(a,b),to:decodeEnd(c,d),quantity:q};
 else if(opcode===8&&tuple.length===2)action={type:'stackGroup',definitionIndex:a};
 else if(opcode===9&&tuple.length===4)action={type:'stackUse',definitionIndex:a,inventoryIndex:b,quantity:c};
 else if(opcode===10&&tuple.length===5&&(b===0||b===1))action={type:'stackBuy',cityId:a,shop:b===0?'weapons':'tools',itemSlotId:c,targetDefinitionIndex:d};
 else throw new RangeError('invalid_stack_tuple');
 return validateStackAction(action);
}
// Operate on a detached state and publish exactly once. The one-item native
// callback is the sole authority for eligibility, caps, class effects and RNG.
export function executeTownStackAction({persistentState,rngState,action,isTool,operateOne}){
 validateStackAction(action);
 const initial=persistentState;
 let state=structuredClone(initial),rng=rngState,events=[];
 const result=()=>({applied:true,persistentState:state,events,...rng===undefined?{}:{rngState:rng}});
 const reject=reason=>({applied:false,reason,persistentState:structuredClone(initial),events:[],...rngState===undefined?{}:{rngState}});
 try{
  if(action.type==='stackGroup'){
   const a=owner(state,action.definitionIndex);check(a,'no_available_owner');
   groupBagStacks(a,isTool);events.push({type:'townBagStacked',definitionIndex:a.definitionIndex});return result();
  }
  if(action.type==='stackBuy'){
   const a=owner(state,action.targetDefinitionIndex);
   check(a&&isTool(action.itemSlotId),'not_non_equipment');
   check(typeof operateOne==='function','missing_native_buy');
   groupBagStacks(a,isTool);
   const count=actor=>actor.itemSlots.slice(3).reduce((sum,id,i)=>sum+(id===action.itemSlotId?bagStack(actor,i+3).length:0),0);
   const before=count(a);
   const next=operateOne({persistentState:state,rngState:rng,action:{...action,type:'buy'},forceStack:true});
   if(!next.applied)return reject(next.reason);
   const changed=owner(next.persistentState,action.targetDefinitionIndex);
   check(changed&&count(changed)===before+1,'incorrect_native_purchase');
   check(next.events?.some(e=>e.type==='townItemBought'&&e.itemSlotId===action.itemSlotId&&e.targetDefinitionIndex===action.targetDefinitionIndex),'missing_native_purchase_receipt');
   state=next.persistentState;rng=next.rngState??rng;events.push(...next.events);
   return result();
  }
  if(action.type==='stackUse'){
   const a=owner(state,action.definitionIndex);check(a,'no_available_owner');
   const ids=bagStack(a,action.inventoryIndex);
   check(ids.length>=action.quantity&&isTool(ids[0]),'item_not_owned');
   check(typeof operateOne==='function','missing_native_use');
   for(let i=0;i<action.quantity;i++){
    const next=operateOne({persistentState:state,rngState:rng,action:{type:'use',definitionIndex:action.definitionIndex,inventoryIndex:action.inventoryIndex}});
    if(!next.applied)return reject(next.reason);
    const changed=owner(next.persistentState,action.definitionIndex);
    check(changed&&bagStack(changed,action.inventoryIndex).length===ids.length-i-1,'incorrect_native_consumption');
    state=next.persistentState;rng=next.rngState??rng;events.push(...next.events??[]);
   }
   return result();
  }
  const {from,to,quantity}=action;
  const src=from.ownerDefinitionIndex===null?null:owner(state,from.ownerDefinitionIndex);
  const dst=to.ownerDefinitionIndex===null?null:owner(state,to.ownerDefinitionIndex);
  check((src||from.ownerDefinitionIndex===null)&&(dst||to.ownerDefinitionIndex===null),'no_available_owner');
  check(!src||src!==dst||from.inventoryIndex!==to.inventoryIndex,'same_inventory_slot');
  const id=src?src.itemSlots[from.inventoryIndex]:from.itemSlotId;
  check(int(id,0,254)&&isTool(id),'not_non_equipment');
  check(src?bagStack(src,from.inventoryIndex).length>=quantity:state.warehouseCounts[id]>=quantity,'item_not_owned');
  if(dst){
   const ids=bagStack(dst,to.inventoryIndex);
   check((!ids.length||ids[0]===id)&&ids.length+quantity<=STACK_CAP,'bag_slot_incompatible');
  }else check(to.itemSlotId===id&&state.warehouseCounts[id]+quantity<=STACK_CAP,'warehouse_item_capacity');
  for(let n=0;n<quantity;n++){
    if(src)takeBagItem(src,from.inventoryIndex,id);else state.warehouseCounts[id]--;
    if(dst)putBagItem(dst,to.inventoryIndex,id);else state.warehouseCounts[id]++;
  }
  events.push({type:'townItemsStackMoved',itemSlotId:id,quantity,from:structuredClone(from),to:structuredClone(to)});
  return result();
 }catch(e){if(e instanceof RangeError)return reject(e.message);throw e;}
}
// Return an explicit single receipt per (item ID, destination) to avoid 99
// journal entries for a single selection. No implicit bag sorting.
export function planStackAllocationActions(actor,warehouseCounts,items,isTool){
 const draft=structuredClone(actor),counts=[...warehouseCounts],actions=[];
 validateItemStacks(draft,isTool);
 const seen=new Set();
 for(const {itemSlotId:id,quantity} of items){
   check(int(id,0,254)&&isTool(id)&&int(quantity,1,STACK_CAP)&&!seen.has(id),'invalid_selection');
   seen.add(id);check(counts[id]>=quantity,'item_not_owned');
   let remaining=quantity;
   while(remaining>0){
      const index=findBagDestination(draft,id);check(index>=3,'bag_full');
      const n=Math.min(remaining,STACK_CAP-bagStack(draft,index).length);
      for(let j=0;j<n;j++)putBagItem(draft,index,id);
      counts[id]-=n;remaining-=n;
      actions.push({type:'stackMove',from:{ownerDefinitionIndex:null,itemSlotId:id},to:{ownerDefinitionIndex:actor.definitionIndex,inventoryIndex:index},quantity:n});
   }
 }
 return actions;
}

// The old exchange receipt stays byte-identical for histories with no stacks.
// Once either selected endpoint contains a real stack, exchange one copy,
// keeping the remaining quantity in place. Different incoming tools use an
// available compatible/empty bag cell; the operation remains atomic.
export function executeStackAwareExchange({persistentState,action,isTool,rngState}){
 const reject=reason=>({applied:false,reason,persistentState:structuredClone(persistentState),events:[],...rngState===undefined?{}:{rngState}});
 try{
  check(action?.type==='exchange','invalid_exchange');
  const p=structuredClone(persistentState);
  const resolve=e=>{
    if(e.ownerDefinitionIndex===null){
      const slot=e.itemSlotId;check(int(slot,0,255)&&(slot===255||p.warehouseCounts[slot]>0),'item_not_owned');return {warehouse:true,slot};
    }
    const a=owner(p,e.ownerDefinitionIndex),index=e.inventoryIndex;
    check(a&&int(index,3,12),'invalid_selection');
    return {a,index,slot:a.itemSlots[index]};
  };
  const from=resolve(action.from),to=resolve(action.to);
  check(!(from.warehouse&&to.warehouse)&&!(from.a&&from.a===to.a&&from.index===to.index),'same_inventory_slot');
  for(const e of [from,to])check(e.slot===255||isTool(e.slot),'not_non_equipment');
  if(from.slot===255&&to.slot===255)return reject('empty_inventory_slot');
  function remove(e){if(e.slot===255)return;if(e.warehouse)p.warehouseCounts[e.slot]--;else takeBagItem(e.a,e.index,e.slot);}
  function add(e,id){
    if(id===255)return;
    if(e.warehouse){check(p.warehouseCounts[id]<99,'warehouse_item_capacity');p.warehouseCounts[id]++;return;}
    const current=e.a.itemSlots[e.index],q=bagStack(e.a,e.index).length;
    const index=current===255||current===id&&q<STACK_CAP?e.index:findBagDestination(e.a,id);
    check(index>=3,'bag_full');putBagItem(e.a,index,id);
  }
  if(from.slot!==255&&from.slot===to.slot){remove(from);add(to,from.slot);}
  else{remove(from);remove(to);add(from,to.slot);add(to,from.slot);}
  return {applied:true,persistentState:p,events:[{type:'townItemsExchanged',from:structuredClone(action.from),to:structuredClone(action.to),fromItemSlotId:from.slot,toItemSlotId:to.slot}],...rngState===undefined?{}:{rngState}};
 }catch(error){if(error instanceof RangeError)return reject(error.message);throw error;}
}
