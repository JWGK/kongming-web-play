// Read-only equipment comparison. Uses the native class/item catalogs and the
// same passive stat / movement calculators as the field. No RNG or transaction.
import {nativeClassProfile} from '../ng-plus/owned-class-scope.mjs?v=0.73.272-emperor';
import {replayItemDefinition} from '../ng-plus/item-catalog.mjs';
import {createBattleStatsCalculator,equipmentApplicable,equipmentCategory} from './battle-stats.mjs?v=0.73.284';
import {createBattleMovement} from './battle-movement.mjs?v=0.73.285';
const SHA='acf307942c7dc645cbf66ae13127437de146a2c3ce89d68a55003509f2e97511';
const STAT_KEYS=[['攻撃力','攻擊力'],['防御力','防禦力'],['知力','智力'],['攻撃速度','攻擊速度'],['movement','移動力']];
const profiles=Array.from({length:43},(_,id)=>nativeClassProfile(id));
const classes=profiles.map(p=>p.stats);
const definitions=Array.from({length:255},(_,id)=>replayItemDefinition(id)).filter(Boolean);
const items=new Map(definitions.map(r=>[r.definitionId,r]));
const universals=new Set([0,23,24,25,63]);
let nativeCatalog=null,calculator=null,movement=null;
export function bindTownEquipmentCatalog(catalog,baseStatsRules){
 if(catalog?.sourceRomSha256!==SHA||catalog.definitions?.length!==512||baseStatsRules?.source_rom?.sha256!==SHA)return false;
 const sentinel=baseStatsRules.itemDefinitions?.find(i=>i.definitionId===255);
 if(!sentinel||sentinel.family!==63||sentinel.primaryEffectType!==0||sentinel.secondaryEffectType!==0)return false;
 try{
 const itemDefinitions=[...definitions,sentinel];
 const rules={...baseStatsRules,classes,scopeClassIndices:classes.map(p=>p.classIndex),itemDefinitions,scopeItemDefinitionIds:itemDefinitions.map(r=>r.definitionId),universalApplicableFamilies:[...universals]};
 calculator=createBattleStatsCalculator(rules);
 movement=createBattleMovement({purpose:'private_first_battle_state_rules',sourceRomSha256:SHA,movementProfiles:profiles.map(p=>p.movement),statsRules:rules});
 nativeCatalog=catalog;
 return true;
 }catch{return false;}
}
export function equipmentOwnerModel(actor,persistentState){
 try{
  const native=nativeCatalog?.definitions?.[actor.definitionIndex],profile=profiles[actor.classIndex];
  if(!native||native.definitionIndex!==actor.definitionIndex||!profile||!actor.baseFields||!Array.isArray(actor.itemSlots)||actor.itemSlots.length!==13)return null;
  const ids=[...new Set(actor.itemSlots)];
  if(!ids.includes(255))ids.push(255);
  const instances=ids.map(slotId=>{
   if(slotId===255)return {slotId,definitionId:255};
   const instance=persistentState.itemInstances?.[slotId];
   if(instance?.slotId!==slotId||!items.has(instance.definitionId))throw Error('Unknown carried instance');
   return {slotId,definitionId:instance.definitionId};
  });
  return {definitionIndex:actor.definitionIndex,classIndex:actor.classIndex,level:actor.level,itemSlots:[...actor.itemSlots],
   statsSource:{sourceField08:native.sourceField08,baseFields:{...actor.baseFields},itemInstances:instances},status24:2,status25:2,status26:0};
 }catch{return null;}
}
export function equipmentClassName(index){return profiles[index]?.stats.nameJa??'未知兵種';}
export function equipmentCompatible(classIndex,item){
 try{
  const row=items.get(item.definitionId),profile=profiles[classIndex]?.stats;
  return !!row&&!!profile&&equipmentCategory(row)===item.category&&item.category<3&&equipmentApplicable(row,profile,item.itemSlotId,universals);
 }catch{return false;}
}
export function compareEquipment(model,item){
 if(!calculator||!movement||!model||!equipmentCompatible(model.classIndex,item))return null;
 try{
  const slot=item.category,old=model.itemSlots[slot],draft=structuredClone(model);
  if(old===item.itemSlotId)return null;
  draft.itemSlots[slot]=item.itemSlotId;
  if(!draft.statsSource.itemInstances.some(r=>r.slotId===item.itemSlotId))draft.statsSource.itemInstances.push({slotId:item.itemSlotId,definitionId:item.definitionId});
  else if(draft.statsSource.itemInstances.find(r=>r.slotId===item.itemSlotId).definitionId!==item.definitionId)return null;
  const stats=u=>({...calculator(u).stats,movement:movement.movementBudget(u)});
  const before=stats(model),after=stats(draft);
  return {category:slot,oldSlot:old,rows:STAT_KEYS.map(([key,label])=>({label,before:before[key],after:after[key],delta:after[key]-before[key]}))};
 }catch{return null;}
}
export function gearName(model,slot){
 if(slot===255)return '未裝備';
 const definition=model?.statsSource.itemInstances.find(r=>r.slotId===slot)?.definitionId;
 return items.get(definition)?.nameJa??'裝備';
}
export function filterEquipmentRows(rows,{classIndex,category='all',sort='category',local=x=>x}={}){
 const list=rows.filter(r=>(category==='all'||r.category===Number(category))&&equipmentCompatible(classIndex,r));
 const byName=(a,b)=>local(a.nameJa).localeCompare(local(b.nameJa),'zh-Hant')||a.itemSlotId-b.itemSlotId;
 return list.sort(sort==='name'?byName:sort==='count'?(a,b)=>b.count-a.count||byName(a,b):(a,b)=>a.category-b.category||byName(a,b));
}
