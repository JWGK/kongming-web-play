import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {unit,board} from './fixtures.mjs';
import {calculateFirstBattleHit,calculatePhysicalDamage,physicalDamageParameters,physicalDamageForOutcome} from '../../engine/combat.mjs';
import {projectBattleOutcome,formatBattleOutcome,nominalPercent,paintBattleOutcomePreview} from '../../engine/battle-outcome-preview.mjs';
function fixture(a=0,d=6,scale=1){
 const actor=unit(a,0,4,4),enemy=unit(d,15,5,4);
 const state={boardVisible:true,board,configurationScale:scale,units:[actor,enemy],rngState:19};
 const choices={selection:0,phase:'player',stage:'postmove_action_menu',attackTargets:[15]};
 return {state,choices,mode:{type:'attack'},targetSlot:15};
}
test('First-hit preview matches the shared actual calculator over status, terrain, classes and deterministic sample seeds',()=>{
 let samples=0,normal=0,critical=0,missed=0;
 for(let a=0;a<40;a++)for(let d=0;d<40;d+=3){
  const f=fixture(a,d),[actor,target]=f.state.units;
  actor.stats.auxiliary=2+a%10;target.stats.auxiliary=d%15;
  actor.status24=a%5; target.status25=d%5;target.status26=d%4===0?16:0;
  const before=structuredClone(f);
  const result=projectBattleOutcome(f);
  assert.ok(result);assert.deepEqual(f,before);
  const p=physicalDamageParameters({attacker:actor,defender:target,terrainDefense:10});
  assert.equal(result.hit,nominalPercent(target.status26&16?100:p.evadeThreshold));
  for(let seed=0;seed<128;seed++){
   const actual=calculatePhysicalDamage({attacker:actor,defender:target,terrainDefense:10,rngState:Math.imul(seed,0x9e3779b9)>>>0});
   samples++;
   if(actual.missed){missed++;assert.notEqual(result.hit,100);continue;}
   if(actual.critical)critical++;else normal++;
   const range=actual.critical?result.critical:result.normal;
   const damage=Math.min(target.troops,actual.damage);
   assert.ok(damage>=range[0]&&damage<=range[1]);
  }
  f.state.rngState=0xffffffff;assert.deepEqual(projectBattleOutcome(f),result);
 }
 assert.ok(normal>0&&critical>0&&missed>0);
 assert.equal(samples,40*14*128);
});
test('All difficulty scales for a friendly-slot target, guaranteed hit, mitigation, damage and troop cap',()=>{
 for(const scale of [0,1,2]){
  const f=fixture(6,6,scale),[actor,target]=f.state.units;target.slotIndex=1;f.targetSlot=1;f.choices.attackTargets=[1];
  target.troops=90;target.status26=16;
  const r=projectBattleOutcome(f);assert.equal(r.hit,100);
  const p=physicalDamageParameters({attacker:actor,defender:target,terrainDefense:10});
  for(const crit of [false,true])for(const mitigation of [false,true]){
   let damage=physicalDamageForOutcome(p,crit,mitigation);if(scale!==1)damage=Math.floor(damage*(scale===0?8:12)/10);
   const [a,b]=crit?r.critical:r.normal;assert.ok(Math.min(90,damage)>=a&&Math.min(90,damage)<=b);
  }
 }
});
test('No estimate for unconfirmed, unavailable, hidden, locked, non-attack or stale target; no live seed access',()=>{
 const f=fixture();
 Object.defineProperty(f.state,'rngState',{get(){throw Error('must not read RNG')}});
 assert.ok(projectBattleOutcome(f));
 for(const extra of [{locked:true},{targetSlot:44},{mode:{kind:'strategy'}},{choices:{...f.choices,stage:'destination_selection'}},{choices:{...f.choices,phase:'enemy'}},{choices:{...f.choices,pendingEffect:{}}},{state:{boardVisible:false}}])assert.equal(projectBattleOutcome({...f,...extra}),null);
 const node={hidden:true,textContent:''},doc={getElementById:()=>node};
 paintBattleOutcomePreview(doc,f);assert.equal(node.hidden,false);assert.match(node.textContent,/首次攻擊.*不計追擊、反擊/);
 paintBattleOutcomePreview(doc,{...f,locked:true});assert.deepEqual(node,{hidden:true,textContent:''});
 assert.equal(formatBattleOutcome(null),'');
});
test('Production target presentation integrates the shared first-hit estimate in all five grids',()=>{
 const s=fs.readFileSync(new URL('../../site.bundle.mjs',import.meta.url),'utf8');
 assert.equal((s.match(/kmPaintBattleOutcomePreview\([et],\{/g)||[]).length,5);
 assert.match(s,/from "\.\/engine\/combat\.mjs\?v=0\.73\.293"/);
});
