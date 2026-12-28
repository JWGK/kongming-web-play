import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {unit,board,strategyRules} from './fixtures.mjs';
import {physicalRangeCode,targetingCoordinates} from '../../engine/targeting.mjs';
import {projectBattleRangePreview,paintBattlePreviewCell} from '../../engine/battle-range-preview.mjs';
function scenario(classIndex=0){
 const actor=unit(classIndex,0,4,4),enemy=unit(0,15,5,4),friend=unit(0,1,4,3);
 const state={phase:'player',boardVisible:true,board,units:[actor,enemy,friend],transaction:{confirmed:false,preview:null}};
 const choices={selection:0,phase:'player',stage:'destination_selection',destinations:[{x:6,y:6}],attackTargets:[15],strategies:[]};
 return {state,choices};
}
function byTag(result,tag){return [...result].filter(([,tags])=>tags.includes(tag)).map(([key])=>key).sort();}
test('All forty ordinary physical classes preview the exact targeting geometry; valid movement preview uses its destination',()=>{
 for(let c=0;c<40;c++){
  const f=scenario(c);const original=structuredClone(f);
  const pos=f.state.units[0].position;
  const expected=p=>targetingCoordinates({position:p,rangeCode:physicalRangeCode(c),width:10,height:10}).map(p=>p.x+','+p.y).sort();
  assert.deepEqual(byTag(projectBattleRangePreview(f),'attack'),expected(pos));
  assert.deepEqual(f,original);
  f.state.transaction.preview={path:[pos,{x:6,y:6}]};
  const after=structuredClone(f);
  assert.deepEqual(byTag(projectBattleRangePreview(f),'attack'),expected({x:6,y:6}));
  assert.deepEqual(f,after);
  f.state.transaction.preview.path.push({x:8,y:8}); // no admitted destination
  assert.deepEqual(byTag(projectBattleRangePreview(f),'attack'),expected(pos));
 }
});
test('Native ordinary strategy cast geometry and impact area are distinct; no invalid target or hidden field changes action admission',()=>{
 for(const row of strategyRules.strategies){
  const index=row.strategyIndex;if([20,21,22,42,54,55].includes(index))continue;
  const f=scenario(18);const group=[37,38].includes(index);
  f.state.transaction.confirmed=true;f.choices.stage='postmove_action_menu';
  const friendly=index>=34&&index<=51||index===53;
  const target=group?0:friendly?1:15;
  f.choices.strategies=[{...row,usable:true,targets:[target]}];
  const args={...f,mode:{type:'strategy',strategyIndex:index},targetSlot:target};
  const before=structuredClone(args),preview=projectBattleRangePreview(args);
  const primary=f.state.units.find(x=>x.slotIndex===target).position;
  const expected=group?9:index===19||index<18&&index%6>=3||[27,29,31,47,49,51].includes(index)?5:1;
  assert.equal(byTag(preview,'effect').length,expected,'strategy '+index);
  assert.ok(byTag(preview,'effect').includes(primary.x+','+primary.y));
  if(!group)assert.equal(byTag(projectBattleRangePreview({...args,targetSlot:44}),'effect').length,0);
  assert.deepEqual(args,before);
  f.choices.strategies[0].usable=false;assert.equal(projectBattleRangePreview(args).size,0);
 }
});
test('Exclusive adjacent strategy, clipped edges, locked states and all non-targeting modes are safe',()=>{
 const f=scenario(18);f.state.units[0].position={x:0,y:0};f.state.units[1].position={x:1,y:0};
 f.state.transaction.confirmed=true;f.choices.stage='postmove_action_menu';
 f.choices.strategies=[{strategyIndex:21,exclusive:true,targetMode:'enemyAdjacent',rangeCode:3,usable:true,targets:[15]}];
 const args={...f,mode:{kind:'strategy',index:21},targetSlot:15};
 assert.deepEqual(byTag(projectBattleRangePreview(args),'cast'),['0,1','1,0']);
 assert.deepEqual(byTag(projectBattleRangePreview(args),'effect'),['1,0']);
 for(const extra of [{locked:true},{mode:{kind:'item'}},{mode:{kind:'menu'}},{choices:{...f.choices,phase:'enemy'}},{state:{...f.state,boardVisible:false}}])assert.equal(projectBattleRangePreview({...args,...extra}).size,0);
});
test('Preview painter is independent of existing clickable/selected classes, and removes stale marks',()=>{
 const attrs=new Map([['aria-label','座標 1，1'],['aria-disabled','true']]);
 const c={className:'map-cell legal-destination',getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)};
 paintBattlePreviewCell(c,['cast','effect']);assert.equal(c.className,'map-cell legal-destination');assert.equal(attrs.get('aria-disabled'),'true');assert.equal(attrs.get('data-km-preview'),'cast effect');assert.match(attrs.get('aria-label'),/策略影響範圍/);
 paintBattlePreviewCell(c,undefined);assert.equal(attrs.has('data-km-preview'),false);
});
test('All five production grid renderers round-trip the same preview module',()=>{
 const s=fs.readFileSync(new URL('../../site.bundle.mjs',import.meta.url),'utf8');
 assert.equal((s.match(/kmProjectBattleRangePreview\(\{/g)||[]).length,5);
 assert.equal((s.match(/kmPaintBattlePreviewCell\(/g)||[]).length,5);
});
