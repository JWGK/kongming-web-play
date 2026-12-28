import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {nativeClassProfile} from '../../ng-plus/owned-class-scope.mjs?v=0.73.272-emperor';
import {replayItemDefinition} from '../../ng-plus/item-catalog.mjs';
import {captureNativeEntityDefinitionCatalog} from '../../engine/native-entity-definitions.mjs';
import {createBattleMovement} from '../../engine/battle-movement.mjs?v=0.73.285';
import {equipmentCategory} from '../../engine/battle-stats.mjs?v=0.73.284';
import {bindTownEquipmentCatalog,equipmentOwnerModel,compareEquipment,equipmentCompatible,filterEquipmentRows} from '../../engine/town-equipment-preview.mjs?v=0.73.296';
import {inventoryBatchView} from '../../engine/town-inventory-batch.mjs?v=0.73.296';
const root=new URL('../../',import.meta.url),read=async f=>JSON.parse(await fs.readFile(new URL(f,root),'utf8'));
const base=await read('variant-base-rules.json'),catalog=await captureNativeEntityDefinitionCatalog(await read('assets/native-entity-definitions/catalog.json'));
assert.equal(bindTownEquipmentCatalog(catalog,base.statsRules),true);
const profiles=Array.from({length:43},(_,i)=>nativeClassProfile(i));
const itemDefinitions=[...Array.from({length:255},(_,i)=>replayItemDefinition(i)).filter(Boolean),base.statsRules.itemDefinitions.find(r=>r.definitionId===255)];
const rules={...base.statsRules,classes:profiles.map(p=>p.stats),scopeClassIndices:profiles.map(p=>p.stats.classIndex),itemDefinitions,scopeItemDefinitionIds:itemDefinitions.map(r=>r.definitionId),universalApplicableFamilies:[0,23,24,25,63],townScope:{}};
const movement=createBattleMovement({purpose:'private_first_battle_state_rules',sourceRomSha256:catalog.sourceRomSha256,movementProfiles:profiles.map(p=>p.movement),statsRules:rules});
const temp=new URL('.regression-town-'+randomUUID()+'.mjs',root);
let runtime;try{await fs.writeFile(temp,await fs.readFile(new URL('site.bundle.mjs',root),'utf8')+'\nexport function __kmTownRegression(){sm();Us();uo();K0();nh();return {operate:ts,stats:_r,inspect:ef,descriptions:to}};\n');runtime=(await import(temp.href)).__kmTownRegression()}finally{await fs.rm(temp,{force:true})}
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
 assert.match(index,/town-inventory-batch.mjs\?v=0.73.250-all-carried":"\.\/engine\/town-inventory-batch.mjs\?v=0.73.296"/);
});
