import {allCarriedItemIds,copyItemStacks,replaceItemInventory,validateItemStacks,stackToolFromPool} from "../engine/item-stacks.mjs?v=0.73.249";
// Experimental detached Map49 reward adapter for 新野城. No rank policy,
// storage access or dependence on an invented old-story checkpoint.
import source from './xinye-source.mjs';
import yizhou from './yizhou-source.mjs';
import yangping from './yangping-source.mjs';
import sanjiang from './sanjiang-source.mjs';
import nanman from './nanman-total-source.mjs';
import {projectWuzhangVictory} from './wuzhang-free-result-projection.mjs?v=0.73.249';
import {projectJietingVictory} from './jieting-free-result-projection.mjs?v=0.73.249';
import {projectChencangQishanVictory} from './chencang-qishan-free-result-projection.mjs?v=0.73.249';

const int=(n,low,high)=>Number.isInteger(n)&&n>=low&&n<=high;
const need=(ok,part)=>{if(!ok)throw new RangeError('CLEAR_FREE_XINYE_'+part);};
const bytes=(v,len)=>Array.isArray(v)&&v.length===len&&Array.from({length:len},(_,i)=>int(v[i],0,255)).every(Boolean);
const {victoryCurrencyGrant,currencyCap,tilePrizes}=source.reward;
const caches=new Set(tilePrizes.idsInOrder);
const profiles = [
 [source,'local-xinye-victory-exit',victoryCurrencyGrant,31],
 [yizhou,'local-yizhou-victory-exit',1200,30],
 [yangping,'local-yangping-victory-exit',1400,30],
 [sanjiang,'local-sanjiang-victory-exit',1600,30],
 [nanman,'local-nanman-total-victory-exit',0,25],
].map(([trace,kind,grant,turns])=>Object.freeze({
 context:trace.context,record:trace.constructor.returnRecord,kind,grant,turns,award:trace.itemAward?.nativeInstance??null,
 caches:trace.records.filter(r=>r.commands.some(c=>c.opcode===0x1b&&c.args?.[0]===tilePrizes.selector)).length,
}));
const bit=(bytes,id)=>(bytes[id>>3]&(1<<(id&7)))!==0;
function inventory(p){
 const n=[...p.warehouseCounts];
 for(const u of p.party)for(const id of allCarriedItemIds(u))n[id]++;
 return n;
}
function mainline(p){
 return p&&int(p.currency,0,currencyCap)&&Array.isArray(p.itemInstances)&&p.itemInstances.length===255&&
   bytes(p.warehouseCounts,255)&&bytes(p.discoveryBytes,32)&&
   Array.isArray(p.party)&&p.party.every(u=>int(u.definitionIndex,0,235)&&bytes(u.itemSlots,13))&&
   new Set(p.party.map(u=>u.definitionIndex)).size===p.party.length;
}
export function projectClearXinyeVictory(prior,receipt,selection){return projectEarlyVictory(0,prior,receipt,selection);}
function projectEarlyVictory(stage,prior,receipt,selection){
 const profile=profiles[stage];
 need(profile,'STAGE');
 need(mainline(prior),'CARRY');const isTool=stackToolFromPool(prior.itemInstances);for(const actor of prior.party)validateItemStacks(actor,isTool);
 need(Array.isArray(selection)&&selection.length<=15&&selection.includes(0)&&
   new Set(selection).size===selection.length&&selection.every(i=>prior.party.some(u=>u.definitionIndex===i)),'SQUAD');
 const expectedCurrency=Math.min(currencyCap,prior.currency+profile.grant);
 need(receipt?.kind===profile.kind&&receipt.contextId===profile.context&&
   receipt.sourceRecord===profile.record&&receipt.returnCode===7&&
   int(receipt.rawTurns,1,profile.turns)&&receipt.currency===expectedCurrency&&
   bytes(receipt.warehouseCounts,255)&&bytes(receipt.discoveryBytes,32)&&
   Array.isArray(receipt.allies)&&receipt.allies.length<=selection.length,'RECEIPT');
 const result=structuredClone(prior);
 const slots=new Set, actors=new Set;
 for(const a of receipt.allies){
   need(a&&int(a.slotIndex,0,14)&&!slots.has(a.slotIndex)&&selection.includes(a.definitionIndex)&&!actors.has(a.definitionIndex),'ACTOR');
   slots.add(a.slotIndex);actors.add(a.definitionIndex);
   const unit=result.party.find(u=>u.definitionIndex===a.definitionIndex);
   need(unit.classIndex===a.classIndex&&int(a.level,unit.level,99)&&int(a.experience,0,255)&&
     int(a.lastLearnedStrategyMarker,0,255)&&bytes(a.itemSlots,13),'ACTOR_PATCH');
   if(a.level===unit.level)need(a.experience>=unit.experience&&a.lastLearnedStrategyMarker===unit.lastLearnedStrategyMarker,'ACTOR_XP');
   if(unit.level===99)need(a.experience===unit.experience,'ACTOR_CAP');
   if(a.level!==unit.level||a.experience!==unit.experience)need(a.experience<100,'ACTOR_XP_REMAINDER');
   for(const id of a.itemSlots)need(id===255||int(prior.itemInstances[id]?.definitionId,0,254),'ACTOR_ITEM');
   Object.assign(unit,{experience:a.experience,level:a.level,itemSlots:[...a.itemSlots],
     lastLearnedStrategyMarker:a.lastLearnedStrategyMarker});replaceItemInventory(unit,a,isTool);
 }
 result.currency=expectedCurrency;
 result.warehouseCounts=[...receipt.warehouseCounts];
 result.discoveryBytes=[...receipt.discoveryBytes];
 const before=inventory(prior),after=inventory(result);
 if(profile.award!==null)need(prior.itemInstances[profile.award]?.slotId===profile.award&&
   prior.itemInstances[profile.award]?.definitionId===profile.award&&
   bit(result.discoveryBytes,profile.award)&&
   after[profile.award]-before[profile.award]<=1,'NATIVE_AWARD');
 let gained=0;
 for(let id=0;id<255;id++){
   need(!bit(prior.discoveryBytes,id)||bit(result.discoveryBytes,id),'DISCOVERY_REMOVED');
   need(result.warehouseCounts[id]<=Math.max(99,prior.warehouseCounts[id]),'WAREHOUSE_CAP');
   const delta=after[id]-before[id];
   if(id!==profile.award&&(delta>0||bit(result.discoveryBytes,id)&&!bit(prior.discoveryBytes,id))){
     need(caches.has(id)&&bit(result.discoveryBytes,id)&&int(prior.itemInstances[id]?.definitionId,0,254),'NON_SOURCE_ITEM');
     gained+=Math.max(delta,0);
   }
 }
 need(gained<=profile.caches&&bit(result.discoveryBytes,255)===bit(prior.discoveryBytes,255),'SOURCE_CACHE_LIMIT');
 return result;
}

// Timestamp-less, chapter-scoped replay of Free Mode rewards at the exact
// original choice/inventory frontier. Later manual saves keep these entries
// until they leave this owner, when the stock carry contains the effect.
import {readCampaignRecordBits} from '../engine/campaign-records.mjs';
const supportedOwners=new Set(['qishan-dispute-source','qishan-map33-source',
 'chapter4-post-qishan-source','chapter4-hulugu-source','chapter4-wuzhang-source',
 'chapter5-changan-source','chapter5-wugong-source','chapter5-wugong-selection']);
export function storyFreeGate(ledger,id){
 if(!int(id,0,9))return 'invalid';
 try{return readCampaignRecordBits(ledger,'unlockSlots',id*8,1)?'unlocked':'locked';}
 catch(error){return error instanceof RangeError&&error.message==='Source record condition is unknown'?'unconfirmed':'invalid';}
}
export const storyFreeJournalLimit=512;
export function storyFreeMarks(record,opCount,validSite){
 if(!Object.hasOwn(record,'freeStoryV1'))return [];
 const rows=record.freeStoryV1;
 need(supportedOwners.has(record.chapter)&&Array.isArray(rows)&&int(rows.length,1,storyFreeJournalLimit),'JOURNAL');
 for(let i=0;i<rows.length;i++){
  const r=rows[i], previous=rows[i-1];
  need(r&&Object.keys(r).sort().join(',')==='atChoice,atOp,cursor,receipt,selected,stage,town'&&int(r.stage,0,7)&&
    int(r.atChoice,0,record.choices.length)&&int(r.atOp,0,opCount)&&int(r.town,0,1)&&
    Array.isArray(r.cursor)&&r.cursor.length===5&&r.cursor.every(k=>int(k,0,65535))&&
    (!previous||previous.atChoice<=r.atChoice&&previous.atOp<=r.atOp)&&
    validSite({chapter:record.chapter,cursor:r.cursor,...r.town?{townCheckpoint:1}:{}}),'ANCHOR');
 }
 return rows;
}
export function shrinkReceipt(before,receipt){
 const {warehouseCounts,discoveryBytes,...rest}=receipt;
 need(bytes(warehouseCounts,255)&&bytes(discoveryBytes,32)&&
   before.discoveryBytes.every((v,i)=>(v&discoveryBytes[i])===v),'COMPACT_RESOURCES');
 return {...rest,warehouseChanges:warehouseCounts.flatMap((n,i)=>n===before.warehouseCounts[i]?[]:[[i,n]]),
   discoveries:Array.from({length:255},(_,id)=>id).filter(id=>bit(discoveryBytes,id)&&!bit(before.discoveryBytes,id))};
}
export function expandReceipt(before, compact){
 const {warehouseChanges,discoveries,...rest}=compact??{};
 need(Array.isArray(warehouseChanges)&&warehouseChanges.length<=255&&Array.isArray(discoveries)&&
   discoveries.length<=255&&!Object.hasOwn(rest,'warehouseCounts')&&!Object.hasOwn(rest,'discoveryBytes'),'RECEIPT');
 const warehouseCounts=[...before.warehouseCounts],discoveryBytes=[...before.discoveryBytes];
 let last=-1;
 for(const r of warehouseChanges){
   need(Array.isArray(r)&&r.length===2&&int(r[0],last+1,254)&&int(r[1],0,255)&&warehouseCounts[r[0]]!==r[1],'RECEIPT');
   const [id,n]=r;
   warehouseCounts[id]=n;last=id;
 }
 last=-1;
 for(const id of discoveries){
   need(int(id,last+1,254)&&!bit(discoveryBytes,id),'RECEIPT');
   discoveryBytes[id>>3]|=1<<(id&7);last=id;
 }
 return {...rest,warehouseCounts,discoveryBytes};
}
export function addStoryFreeMark(stage,record,receipt,selected,validSite,before){
 need(bytes(receipt.discoveryBytes,32)&&bit(receipt.discoveryBytes,255)===bit(before.discoveryBytes,255),'RECEIPT');
 const atOp=record.townOperations?.length??0, rows=storyFreeMarks(record,atOp,validSite);
 const next={...record,freeStoryV1:[...rows,{cursor:[...record.cursor],stage,town:record.townCheckpoint===1?1:0,
   atChoice:record.choices.length,atOp,receipt:shrinkReceipt(before,receipt),selected}]};
 storyFreeMarks(next,atOp,validSite);
 return next;
}
export function projectStoryFreeReward(stage,campaign,receipt,selected,{afterGoodEnding=false}={}){
 need(afterGoodEnding||storyFreeGate(campaign.nativeRecordState,stage)==='unlocked','NOT_UNLOCKED');
 const before=campaign.persistentState;
 return stage===5?projectJietingVictory(before,receipt,selected).persistentState:
  stage===6?projectChencangQishanVictory(before,receipt,selected).persistentState:
  stage===7?projectWuzhangVictory(before,receipt,selected).persistentState:
  projectEarlyVictory(stage,before,receipt,selected);
}
export function applyStoryFreeMark(campaign,r){
 campaign.persistentState=projectStoryFreeReward(r.stage,campaign,expandReceipt(campaign.persistentState,r.receipt),r.selected);
}
