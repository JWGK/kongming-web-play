import {validateCompletionInventoryJournal,appendCompletionInventoryJournal,completionInventoryReplay} from "./completion-inventory-journal.mjs?v=0.73.249-item-stacks";
// Optional resource delta within an existing physical Map49 ordinary frame.
// No extra save slot, storage writes or replacement of the original tactical proof.
import {advanceThreeKingdomsCumulativeProjection,restoreThreeKingdomsCumulativeProjection} from './three-kingdoms-free-result-projection.mjs?v=0.73.249';
import {readCampaignRecordBits} from '../engine/campaign-records.mjs';
const bases=['KONGMING-LUOYANG-II-POST-MANUAL/1\n','KONGMING-LUOYANG-II-COMPLETION-MENU-MANUAL/1\n'];
import {appendMaxVictory,restoreMaxProgress} from './max-clear-progress.mjs?v=0.73.249-item-stacks';
import {maxPreviewMask,maxJournalLimit} from './max-progress-meta.mjs';
const journalKey='freeMaxVictories';
const inventoryKey='completionInventoryV1';
const bound=1999488;
const key='freeThreeProjection';
const need=(ok,message)=>{if(!ok)throw new RangeError(message);};
const prefix=text=>typeof text==='string'&&bases.find(p=>text.startsWith(p));
const headerCap=550;

export function hasThreeKingdomsFrame(wire){
 return typeof wire==='string'&&wire.startsWith('KONGMING-DISPLAY-STATS/1\n')&&
  bases.some(x=>wire.slice(0,headerCap+x.length).includes(x));
}
export function splitThreeKingdomsClosure(text){
 const magic=prefix(text);
 if(!magic||!text.includes('"'+key+'":')&&!text.includes('"'+journalKey+'":')&&!text.includes('"'+inventoryKey+'":'))
   return Object.freeze({stockInner:text,projection:null,entries:undefined,inventory:undefined});
 need(text.length<=bound,'Bounded Luoyang Free Mode file');
 const raw=text.slice(magic.length),body=JSON.parse(raw);
 need(body&&JSON.stringify(body)===raw,'Canonical Luoyang Free Mode closure');
 const projection=Object.hasOwn(body,key)?body[key]:null,entries=body[journalKey];
 need(!Object.hasOwn(body,key)||projection,'Missing Free 三國決戰 projection');
 maxPreviewMask(entries);
 const inventory=body[inventoryKey];if(Object.hasOwn(body,inventoryKey))validateCompletionInventoryJournal(inventory,entries?.length??0);
 delete body[key];
 delete body[journalKey];delete body[inventoryKey];
 return Object.freeze({stockInner:magic+JSON.stringify(body),projection,entries,inventory});
}
export function restoreLuoyangFreeProgress(sourceApi,model,{projection,entries,inventory}){
 need(checkThreeKingdomsUnlock(sourceApi,model)==='unlocked','Exact original good ending required');
 let {campaign}=sourceApi.stockCarry(model);
 if(projection)campaign={...campaign,persistentState:restoreThreeKingdomsExtras(sourceApi,model,projection)};
 if(inventory===undefined)return restoreMaxProgress(campaign,entries,!!projection);
 const replay=completionInventoryReplay(inventory,entries?.length??0,(carry,actions)=>sourceApi.applyCompletionInventory(model,carry,actions));
 const out=restoreMaxProgress(campaign,entries,!!projection,replay.before);replay.assertComplete();return out;
}
export function appendLuoyangFreeVictory(sourceApi,model,innerText,stage,receipt,selected){
 const closure=splitThreeKingdomsClosure(innerText);
 need((closure.entries?.length??0)<maxJournalLimit,'Luoyang Free Mode record full');
 const magic=prefix(closure.stockInner);
 need(magic,'Expected native Map49 manual proof');
 const {campaign}=restoreLuoyangFreeProgress(sourceApi,model,closure);
 const {entries}=appendMaxVictory(campaign,closure.entries,stage,receipt,selected);
 const data=JSON.parse(closure.stockInner.slice(magic.length));
 if(closure.projection)data[key]=closure.projection;
 data[journalKey]=entries;
 if(closure.inventory)data[inventoryKey]=closure.inventory;
 const next=magic+JSON.stringify(data);
 need(next.length<=bound,'Luoyang Free Mode reward exceeds save limit');
 const reread=splitThreeKingdomsClosure(next);
 need(reread.stockInner===closure.stockInner,'Free reward altered native proof');
 restoreLuoyangFreeProgress(sourceApi,model,reread);
 return next;
}
export function checkThreeKingdomsUnlock(sourceApi,model){
 if(!sourceApi?.ownsModel?.(model))return 'invalid';
 const v=sourceApi.view(model);
 const cursor=JSON.stringify(v.sourceCursor);
 if(v.stage!=='held-native-bonus-cold'||
  !(v.nativeSaveOrigin==='authored-mode1'&&v.nativeManualMarker===1&&cursor==='[5,3,2,0,14]'||
    v.nativeSaveOrigin==='completion-menu'&&v.nativeManualMarker===0&&cursor==='[5,3,9,1,54]'))return 'checkpoint';
 const stock=sourceApi.stockCarry(model);
 try{return readCampaignRecordBits(stock.campaign.nativeRecordState,'unlockSlots',72,1)?'unlocked':'locked';}
 catch(error){return error instanceof RangeError&&error.message==='Source record condition is unknown'?'unconfirmed':'invalid';}
}
export function restoreThreeKingdomsExtras(sourceApi,model,projection){
 need(checkThreeKingdomsUnlock(sourceApi,model)==='unlocked','Exact original 三國決戰 gate record');
 return restoreThreeKingdomsCumulativeProjection(sourceApi.stockCarry(model).campaign.persistentState,projection);
}
export function appendThreeKingdomsReward({sourceApi,model,innerText,receipt,selection}){
 need(checkThreeKingdomsUnlock(sourceApi,model)==='unlocked','Exact original unlocked 洛陽通關存檔');
 const {stockInner,projection,inventory,entries}=splitThreeKingdomsClosure(innerText),magic=prefix(stockInner);
 if(inventory||entries)return appendLuoyangFreeVictory(sourceApi,model,innerText,9,receipt,selection);
 need(magic,'Expected native Map49 manual proof');
 const stock=sourceApi.stockCarry(model).campaign.persistentState;
 const next=advanceThreeKingdomsCumulativeProjection(stock,projection,receipt,selection);
 const body=JSON.parse(stockInner.slice(magic.length));
 const packed=magic+JSON.stringify({...body,[key]:next});
 need(packed.length<=bound,'Free 三國決戰 rewards exceed ordinary save limit');
 const reread=splitThreeKingdomsClosure(packed);
 need(reread.stockInner===stockInner,'Free 三國決戰 must preserve exact original Map49 proof');
 restoreThreeKingdomsExtras(sourceApi,model,reread.projection);
 return packed;
}

export function appendLuoyangCompletionInventory(sourceApi,model,innerText,actions){
 const closure=splitThreeKingdomsClosure(innerText);
 const magic=prefix(closure.stockInner);need(magic,'Expected native completion proof');
 const expected=sourceApi.applyCompletionInventory(model,restoreLuoyangFreeProgress(sourceApi,model,closure).campaign,actions);
 const inventory=appendCompletionInventoryJournal(closure.inventory,closure.entries?.length??0,actions);
 const data=JSON.parse(closure.stockInner.slice(magic.length));
 if(closure.projection)data[key]=closure.projection;
 if(closure.entries)data[journalKey]=closure.entries;
 data[inventoryKey]=inventory;
 const next=magic+JSON.stringify(data);need(next.length<=bound,'Completion inventory exceeds save limit');
 const reread=splitThreeKingdomsClosure(next);need(reread.stockInner===closure.stockInner,'Completion inventory altered native proof');
 const restored=restoreLuoyangFreeProgress(sourceApi,model,reread);
 need(JSON.stringify(restored.campaign)===JSON.stringify(expected),'Completion inventory roundtrip mismatch');
 return next;
}
