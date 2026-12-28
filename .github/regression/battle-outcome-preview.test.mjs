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

import {strategyRules} from './fixtures.mjs';
import {calculateElementalStrategyHit,calculateStatusStrategyCheck,calculateTroopHealing} from '../../engine/strategies.mjs';
import {calculateStrategyPointSupport} from '../../engine/support-strategies.mjs';
import {bindBattleOutcomeRules} from '../../engine/battle-outcome-preview.mjs';
function strategyFixture(index,a=18,d=0){
 const f=fixture(a,d),[actor,target]=f.state.units;
 f.state.weather=0;f.state.board={...board,terrain:[...board.terrain]};
 f.mode={type:'strategy',strategyIndex:index};f.choices.strategies=[{strategyIndex:index,usable:true,targets:[target.slotIndex]}];
 return {...f,rules:strategyRules};
}
test('Canonical and variant strategy tables have identical elemental, weather, healing and range parameters',()=>{
 const alternate=JSON.parse(fs.readFileSync(new URL('../../strategy-rules.json',import.meta.url),'utf8'));
 for(const key of ['terrainElementPercentages','weatherElementPercentages','weatherTypeToProfile','healingModes'])assert.deepEqual(alternate[key],strategyRules[key]);
 assert.deepEqual(alternate.strategies.map(r=>r.rangeCode),strategyRules.strategies.map(r=>r.rangeCode));
});
test('Elemental preview matches real damage core for all 20 learned elements, terrain/weather, class and protection',()=>{
 let samples=0;
 for(let index=0;index<20;index++)for(let t=0;t<17;t++)for(let weather=0;weather<7;weather++)for(const d of [0,18,34,39]){
  const f=strategyFixture(index,18,d),[actor,target]=f.state.units;
  f.state.weather=weather;f.state.board.terrain[target.position.y*board.width+target.position.x]=t;
  target.status26=(t%2)?8:0;actor.stats.知力=1+t*7;target.stats.知力=120;
  const before=structuredClone(f),out=projectBattleOutcome(f);
  assert.ok(out,JSON.stringify({index,t,weather,d}));assert.deepEqual(f,before);
  Object.defineProperty(f.state,'rngState',{get(){throw Error('must not read RNG')}});
  assert.deepEqual(projectBattleOutcome(f),out);
  for(const seed of [0,104729,0xffffffff,987654321]){
   const actual=calculateElementalStrategyHit({actor,target,strategyIndex:index,rules:strategyRules,terrainId:t,weatherProfile:strategyRules.weatherTypeToProfile[weather],rngState:seed});
   assert.equal(out.hit,nominalPercent(actual.hitThreshold));
   if(actual.hit)assert.equal(out.damage,Math.min(target.troops,actual.damageBeforeCallerModifiers));
   else assert.notEqual(out.hit,100);
   samples++;
  }
 }
 assert.equal(samples,38080);
});
test('Learned status, SP drain, support, recovery and no-effect guards use native rules',()=>{
 for(const index of [23,24,25,26,27,28,29,30,31,32,33,52]){
  for(const protection of [0,8]){
   const f=strategyFixture(index),[actor,target]=f.state.units;target.status26=protection;
   const out=projectBattleOutcome(f);const actual=calculateStatusStrategyCheck({actor,target,rngState:0});
   const chance=1-nominalPercent(actual.failureThreshold)/100;
   assert.ok(Math.abs(out.hit-100*(protection?chance**2:chance))<1e-10);
   assert.ok(out.hit>0&&out.hit<100);
   if(index<26){let amount=Math.floor(target.stats.最大策略値*(index-22)/4);if(protection)amount=Math.floor(amount/2);assert.equal(out.amount,Math.min(target.strategyPoints,amount)&255)}
  }
 }
 for(let index=34;index<=40;index++){
  const f=strategyFixture(index),[actor,target]=f.state.units;assert.equal(projectBattleOutcome(f).amount,calculateTroopHealing({actor,target,strategyIndex:index,rules:strategyRules}).recovered);
 }
 for(const index of [43,44,45]){
  const f=strategyFixture(index),target=f.state.units[1];assert.equal(projectBattleOutcome(f).amount,calculateStrategyPointSupport({target,strategyIndex:index}).recovered);
 }
 for(const index of [46,47,48,49,50,51])assert.equal(projectBattleOutcome(strategyFixture(index)).hit,100);
 const already=strategyFixture(30);already.state.units[1].status26=16;assert.equal(projectBattleOutcome(already).effect,'none');
 const full=strategyFixture(34);full.state.units[1].troops=full.state.units[1].stats.最大兵数;assert.equal(projectBattleOutcome(full).amount,0);
 const clean=strategyFixture(41);assert.equal(projectBattleOutcome(clean).effect,'none');clean.state.units[1].status26=4;assert.equal(projectBattleOutcome(clean).hit,100);
});
test('Bound actual canonical table and target admission, special/unsupported actions never fabricate outcomes',()=>{
 const f=strategyFixture(5);const expected=projectBattleOutcome(f);
 bindBattleOutcomeRules(strategyRules);delete f.rules;
 assert.deepEqual(projectBattleOutcome(f),expected);
 assert.match(formatBattleOutcome(expected),/主目標.*命中率.*其他受影響部隊另計/);
 for(const index of [20,21,22,42,53,54,55])assert.equal(projectBattleOutcome(strategyFixture(index)),null);
 f.choices.strategies[0].exclusive=true;assert.equal(projectBattleOutcome(f),null);f.choices.strategies[0].exclusive=false;
 f.choices.strategies[0].usable=false;assert.equal(projectBattleOutcome(f),null);
 const source=fs.readFileSync(new URL('../../site.bundle.mjs',import.meta.url),'utf8');
 assert.equal((source.match(/kmBindBattleOutcomeRules\(t\)/g)||[]).length,2);
 assert.match(source,/from "\.\/engine\/strategies\.mjs\?v=0\.73\.294"/);
});
