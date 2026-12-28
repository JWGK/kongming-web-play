import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {nativeClassProfile} from '../../ng-plus/owned-class-scope.mjs?v=0.73.272-emperor';
import {replayItemDefinition} from '../../ng-plus/item-catalog.mjs';
import {captureNativeEntityDefinitionCatalog} from '../../engine/native-entity-definitions.mjs';
import {createCampInventoryView} from "../../engine/qishan-camp-inventory.mjs?v=0.73.297";
import {decodeDetachedTownBatchChoice} from "../../story/settled-town-session.mjs?v=0.73.297";
import {createBattleMovement} from '../../engine/battle-movement.mjs?v=0.73.285';
import {equipmentCategory} from '../../engine/battle-stats.mjs?v=0.73.284';
import {bindTownEquipmentCatalog,equipmentOwnerModel,compareEquipment,equipmentCompatible,filterEquipmentRows} from '../../engine/town-equipment-preview.mjs?v=0.73.296';
import {inventoryBatchView,planInventoryBatch,validEquipmentBatchIntent,runInventoryTransaction} from '../../engine/town-inventory-batch.mjs?v=0.73.297';
const root=new URL('../../',import.meta.url),read=async f=>JSON.parse(await fs.readFile(new URL(f,root),'utf8'));
const base=await read('variant-base-rules.json'),catalog=await captureNativeEntityDefinitionCatalog(await read('assets/native-entity-definitions/catalog.json'));
assert.equal(bindTownEquipmentCatalog(catalog,base.statsRules),true);
const profiles=Array.from({length:43},(_,i)=>nativeClassProfile(i));
const itemDefinitions=[...Array.from({length:255},(_,i)=>replayItemDefinition(i)).filter(Boolean),base.statsRules.itemDefinitions.find(r=>r.definitionId===255)];
const rules={...base.statsRules,classes:profiles.map(p=>p.stats),scopeClassIndices:profiles.map(p=>p.stats.classIndex),itemDefinitions,scopeItemDefinitionIds:itemDefinitions.map(r=>r.definitionId),universalApplicableFamilies:[0,23,24,25,63],townScope:{}};
const movement=createBattleMovement({purpose:'private_first_battle_state_rules',sourceRomSha256:catalog.sourceRomSha256,movementProfiles:profiles.map(p=>p.movement),statsRules:rules});
const temp=new URL('.regression-town-'+randomUUID()+'.mjs',root);
let runtime;try{await fs.writeFile(temp,(await fs.readFile(new URL('site.bundle.mjs',root),'utf8')).replace('function kmLateBatchView(','globalThis.__kmLateInventoryRegression=kmLateInventorySingle;function kmLateBatchView(')+'\nexport function __kmTownRegression(){sm();Us();uo();K0();nh();__kmHuashanW31();return {operate:ts,stats:_r,inspect:ef,descriptions:to,nativeBulk:kmPreviewNativeTownBatch,sourcePlan:kmSourceBulkPlan,lateSingle:globalThis.__kmLateInventoryRegression,checkStep:kmCheckNativeBulkStep}};\n');runtime=(await import(temp.href)).__kmTownRegression()}finally{await fs.rm(temp,{force:true})}
const template=await read('assets/free-roam/free-roam-data.json');
function fixture(classIndex,definitionIndex=0,level=49){
 const p=structuredClone(template.initialPersistentState);
 p.party=[{...p.party[0],definitionIndex,classIndex,level,itemSlots:Array(13).fill(255)}];
 p.warehouseCounts=Array(255).fill(1);return p;
}
function gearRows(p){
 return p.itemInstances.flatMap(({slotId,definitionId})=>{
  const item=replayItemDefinition(definitionId);if(!item||equipmentCategory(item)>=3)return [];
  return [{itemSlotId:slotId,definitionId,category:equipmentCategory(item),nameJa:item.nameJa,count:p.warehouseCounts[slotId]}];
 });
}
const keys=['攻撃力','防御力','知力','攻撃速度','movement'];
const stat=(model)=>({...runtime.stats(model,rules).stats,movement:movement.movementBudget(model)});
test('Equipment comparison matches real native town equip and passive stat results for 32 playable class profiles',()=>{
 let seen=0,rejected=0;
 for(const classIndex of [...Array(30).keys(),32,39]){
  const p=fixture(classIndex,0),actor=p.party[0],rows=gearRows(p);
  for(const cat of [0,1,2]){
   const item=rows.find(r=>r.category===cat&&equipmentCompatible(classIndex,r));
   if(item)actor.itemSlots[cat]=item.itemSlotId;
  }
  const model=equipmentOwnerModel(actor,p),before=stat(model);
  const original=JSON.stringify(p);
  for(const item of rows){
   if(actor.itemSlots[item.category]===item.itemSlotId)continue;
   const compare=compareEquipment(model,item);
   const result=runtime.operate({persistentState:p,action:{type:'equip',definitionIndex:0,itemSlotId:item.itemSlotId},rules,rngState:123});
   assert.equal(result.applied,equipmentCompatible(classIndex,item));
   assert.equal(JSON.stringify(p),original);
   if(!result.applied){assert.equal(compare,null);rejected++;continue;}
   seen++;assert.equal(result.rngState,123);assert.ok(compare);
   const actual=stat(equipmentOwnerModel(result.persistentState.party[0],result.persistentState));
   assert.deepEqual(compare.rows.map(r=>r.before),keys.map(k=>before[k]));
   assert.deepEqual(compare.rows.map(r=>r.after),keys.map(k=>actual[k]));
   assert.deepEqual(compare.rows.map(r=>r.delta),keys.map(k=>actual[k]-before[k]));
  }
 }
 assert.ok(seen>500&&rejected>1000,JSON.stringify({seen,rejected}));
});
test('Actual catalog source fields, inherited items, movement, class restriction, filter and sort are preserved',()=>{
 const p=fixture(20),actor=p.party[0];actor.itemSlots[0]=80;
 const rows=gearRows(p),cart=rows.find(r=>r.definitionId===123);
 assert.ok(cart);assert.equal(equipmentCompatible(20,cart),true);
 const model=equipmentOwnerModel(actor,p);const diff=compareEquipment(model,cart);
 assert.equal(diff.rows.find(r=>r.label==='移動力').delta,3);
 assert.equal(equipmentCompatible(32,cart),false);
 const list=filterEquipmentRows(rows,{classIndex:20,category:'2',sort:'count'});
 assert.ok(list.every(r=>r.category===2&&equipmentCompatible(20,r)));
 assert.ok(list.some(r=>r.definitionId===123));
 const view=inventoryBatchView({persistentState:p,stage:'owners',transaction:{type:'manage'},inventory:()=>rows,isAvailable:()=>true});
 assert.equal(view.owners[0].classIndex,20);
 assert.deepEqual(view.owners[0].equipmentModel,model);
 assert.equal(view.equipmentWarehouse.length,rows.length);
 assert.equal(view.warehouse.length,0);
 assert.equal(JSON.stringify(p).includes('equipmentModel'),false);
});
test('Production common description and four batch presenters use the shared comparison module',async()=>{
 const source=await fs.readFile(new URL('site.bundle.mjs',root),'utf8');
 assert.equal((source.match(/kmBindTownEquipmentCatalog\(h,e.statsRules\)/g)||[]).length,2);
 assert.equal((source.match(/appendInventoryBatchControls\(/g)||[]).length,4);
 assert.match(source,/kmPaintEquipmentComparison\(e,t.equipmentComparison\)/);
 const index=await fs.readFile(new URL('index.html',root),'utf8');
 assert.match(index,/town-inventory-batch.mjs\?v=0.73.250-all-carried":"\.\/engine\/town-inventory-batch.mjs\?v=0.73.297"/);
});
const twoParty=()=>{
 const p=fixture(20,0),a=p.party[0];
 p.party.push({...structuredClone(a),definitionIndex:1,classIndex:6,itemSlots:Array(13).fill(255)});
 a.itemSlots[0]=80;a.itemSlots[2]=123;
 p.party[1].itemSlots[0]=1;
 p.warehouseCounts=Array(255).fill(0);p.warehouseCounts[0]=1;p.warehouseCounts[1]=1;
 return p;
};
const inspectFor=p=>(slot,definitionIndex=null)=>runtime.inspect({persistentState:p,rules,itemSlotId:slot,definitionIndex});
const nativeBulk=(p,actions)=>runtime.nativeBulk({persistentState:p,rngState:123,actions,operate:args=>runtime.operate({...args,rules})});
test('Batch equipment: actual native transaction, both source and late controllers, camp adapter, detached intent and atomic publish',()=>{
 const p=twoParty(),selected={type:'equipBatch',changes:[{definitionIndex:0,inventoryIndex:0,itemSlotId:0},{definitionIndex:0,inventoryIndex:2,itemSlotId:null},{definitionIndex:1,inventoryIndex:0,itemSlotId:1}]};
 // Replace fan on the first officer and equip universal sword on the second;
 // use a shared warehouse stock dependency (the same universal weapon).
 p.party[0].itemSlots[0]=1;p.party[1].itemSlots[0]=255;p.warehouseCounts[1]=0;
 const original=JSON.stringify(p),inspect=inspectFor(p),opts={inspect,isAvailable:a=>[0,6].includes(a.entityControlClass)};
 const plan=planInventoryBatch(p,selected,opts);
 assert.equal(plan.ok,true,JSON.stringify(plan));assert.equal(plan.actions.length,3);
 assert.deepEqual(plan.actions,[{type:'equip',definitionIndex:0,itemSlotId:0},{type:'unequip',definitionIndex:0,inventoryIndex:2},{type:'equip',definitionIndex:1,itemSlotId:1}]);
 assert.equal(JSON.stringify(p),original);
 for(const stage of ['owners','inventoryView'])assert.deepEqual(runtime.sourcePlan({persistentState:p,stage,transaction:{type:'manage',owner:stage==='owners'?null:0}},selected,inspect),plan.actions);
 assert.deepEqual(decodeDetachedTownBatchChoice('inventory-batch:'+JSON.stringify(selected)),{type:'inventory-batch',intent:selected});
 let published=0,final;
 const receipt=runInventoryTransaction({actions:plan.actions,prepare:actions=>nativeBulk(p,actions),commit:candidate=>{published++;final=candidate;return candidate}});
 assert.equal(published,1);assert.equal(receipt.applied,true);assert.equal(final.rngState,123);
 assert.equal(final.persistentState.party[0].itemSlots[0],0);assert.equal(final.persistentState.party[0].itemSlots[2],255);assert.equal(final.persistentState.party[1].itemSlots[0],1);
 assert.equal(final.persistentState.warehouseCounts[123],1);assert.equal(final.persistentState.warehouseCounts[1],0);
 assert.equal(JSON.stringify(p),original);
 let late=structuredClone(p);
 for(const action of plan.actions){runtime.lateSingle(late,action,inspectFor(late));late=runtime.operate({persistentState:late,action,rules,rngState:123}).persistentState}
 assert.deepEqual(late,final.persistentState);
 const camp=createCampInventoryView({persistentState:p,inspectItem:inspect,validatePersistentState:()=>true,mutable:true});
 let campResult;
 assert.equal(camp.chooseBatch({stage:'owners',transaction:{type:'manage'}},selected,request=>{campResult=nativeBulk(p,request.actions);return campResult}),true);
 assert.deepEqual(campResult.persistentState,final.persistentState);assert.equal(JSON.stringify(p),original);
});
test('Batch refuses duplicate/category/class/unavailable/stock/capacity and never partially publishes',()=>{
 const p=twoParty(),before=JSON.stringify(p),opts={inspect:inspectFor(p),isAvailable:a=>[0,6].includes(a.entityControlClass)};
 const intent=changes=>({type:'equipBatch',changes});
 const row=(definitionIndex,inventoryIndex,itemSlotId)=>({definitionIndex,inventoryIndex,itemSlotId});
 for(const [changes,reason] of [
  [[row(0,0,0),row(0,0,1)],'invalid_selection'],
  [[row(0,1,0)],'incompatible_class'],
  [[row(1,2,123)],'incompatible_class'],
  [[row(99,0,1)],'no_available_owner'],
  [[row(0,0,0),row(1,0,0)],'item_not_in_warehouse']
 ]){
  const plan=planInventoryBatch(p,intent(changes),opts);assert.equal(plan.ok,false,JSON.stringify(plan));assert.equal(plan.reason,reason);assert.equal(JSON.stringify(p),before);
 }
 const cap=structuredClone(p);cap.warehouseCounts[80]=99;
 const denied=planInventoryBatch(cap,intent([row(0,0,0)]),{inspect:inspectFor(cap)});
 assert.equal(denied.ok,false);assert.equal(denied.reason,'replaced_item_warehouse_capacity');
 assert.equal(validEquipmentBatchIntent(intent([row(0,0,0),row(0,0,1)])),false);
 assert.throws(()=>decodeDetachedTownBatchChoice('inventory-batch:'+JSON.stringify(intent([row(0,0,0),row(0,0,1)]))));
 let commits=0;
 const result=runInventoryTransaction({actions:[{type:'equip',definitionIndex:0,itemSlotId:0},{type:'equip',definitionIndex:1,itemSlotId:123}],
   prepare:actions=>{
     // Native refusal on the second step: no candidate may be published.
     const staged=structuredClone(p);staged.warehouseCounts[123]=1;
     return nativeBulk(staged,actions);
   },commit:()=>{commits++;return {applied:true}}});
 assert.equal(result.applied,false);assert.equal(commits,0);assert.equal(JSON.stringify(p),before);
});
