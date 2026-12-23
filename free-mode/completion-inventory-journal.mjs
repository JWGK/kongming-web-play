import {stackActionTypes,validateStackAction} from "../engine/town-stack-actions.mjs?v=0.73.249";
// Versioned post-clear non-shop item journal; no direct storage access.
// Append only after authenticated native proof and current owner validation.
const LIMIT=512;
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const exact=(o,keys)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).sort().join(',')===keys;
const need=(ok,msg)=>{if(!ok)throw new RangeError(msg);};
const endpoint=e=>e?.ownerDefinitionIndex===null?
 exact(e,'itemSlotId,ownerDefinitionIndex')&&int(e.itemSlotId,0,255):
 exact(e,'inventoryIndex,ownerDefinitionIndex')&&int(e.ownerDefinitionIndex,0,511)&&int(e.inventoryIndex,3,12);
export function validateCompletionInventoryAction(action){
 const a=action;if(stackActionTypes.includes(a?.type)&&a.type!=='stackBuy')return validateStackAction(a);
 switch(a?.type){
 case 'equip':need(exact(a,'definitionIndex,itemSlotId,type')&&int(a.definitionIndex,0,511)&&int(a.itemSlotId,0,254),'completion_equip');break;
 case 'unequip':need(exact(a,'definitionIndex,inventoryIndex,type')&&int(a.definitionIndex,0,511)&&int(a.inventoryIndex,0,2),'completion_unequip');break;
 case 'exchange':need(exact(a,'from,to,type')&&endpoint(a.from)&&endpoint(a.to),'completion_exchange');break;
 case 'use':need(exact(a,'definitionIndex,inventoryIndex,type')&&int(a.definitionIndex,0,511)&&int(a.inventoryIndex,3,12),'completion_use');break;
 default:throw new RangeError('completion_unknown_action');
 }
 return a;
}
export function validateCompletionInventoryJournal(journal,freeVictoryCount){
 if(journal===undefined)return [];
 need(Array.isArray(journal)&&journal.length>0&&journal.length<=LIMIT,'completion_inventory_journal');
 let last=-1,count=0;
 for(const row of journal){
   need(exact(row,'actions,afterVictoryCount')&&int(row.afterVictoryCount,Math.max(0,last),freeVictoryCount)&&
     Array.isArray(row.actions)&&row.actions.length>0,'completion_inventory_row');
   last=row.afterVictoryCount;count+=row.actions.length;need(count<=LIMIT,'completion_inventory_capacity');
   for(const action of row.actions)validateCompletionInventoryAction(action);
 }
 return journal;
}
export function appendCompletionInventoryJournal(journal,freeVictoryCount,actions){
 need(Array.isArray(actions)&&actions.length>0,'completion_inventory_actions');
 const next=[...(journal??[]),{afterVictoryCount:freeVictoryCount,actions:structuredClone(actions)}];
 return validateCompletionInventoryJournal(next,freeVictoryCount);
}
export function completionInventoryReplay(journal,freeVictoryCount,apply){
 const rows=validateCompletionInventoryJournal(journal,freeVictoryCount);
 need(typeof apply==='function','completion_inventory_native_operation');
 let cursor=0,lastIndex=-1;
 function before(index,campaign){
   need(index===lastIndex+1&&index<=freeVictoryCount,'completion_inventory_replay_order');
   lastIndex=index;
   let next=campaign;
   while(cursor<rows.length&&rows[cursor].afterVictoryCount===index){
    next=apply(next,rows[cursor++].actions);
    need(next?.persistentState,'completion_inventory_replay_result');
   }
   return next;
 }
 function assertComplete(){need(lastIndex===freeVictoryCount&&cursor===rows.length,'completion_inventory_replay_incomplete');}
 return {before,assertComplete};
}
