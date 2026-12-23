// Source-proven ordinary elemental native visual prelude. Scope is selected by
// the persisted reducer command, never a wall-clock timer or browser setting.
// Full-screen native dispatcher 39208 -> 382BC -> 38A4C; area 38564 before
// calculation. Handler draw counts include the callback scheduler at 1E36C.
// Ordinary native player casts 0..3 and 6..8 matched mGBA seed deltas.
import {advanceOriginalLcg} from './original-rng.mjs';
import {nativePhysicalAnimationActive} from './physical-animation-mode.mjs?v=0.73.257-native-animation';
const singleDraws=Object.freeze({0:134,1:134,2:134,6:514,7:518,8:590,12:134,13:134,14:134,18:134});
const areaDraws=Object.freeze({3:n=>0,4:n=>8*n,5:n=>30,9:n=>16+24*n,10:n=>16+128*n,11:n=>390,15:n=>72*n,16:n=>136*n,17:n=>216,19:n=>528});
function coordinate(unit){
 if(!Number.isInteger(unit?.slotIndex)||!Number.isInteger(unit.position?.x)||!Number.isInteger(unit.position?.y))throw new TypeError('Original strategy coordinate required');
 return Object.freeze({slotIndex:unit.slotIndex,position:Object.freeze({x:unit.position.x,y:unit.position.y})});
}
const coordinates=rows=>Object.freeze(rows.map(coordinate));
const uint32=x=>Number.isInteger(x)&&x>=0&&x<=0xffffffff;
export function advanceNativeStrategyDraws(seed,count){
 if(!uint32(seed)||!Number.isInteger(count)||count<0||count>10000)throw new RangeError('Invalid native visual prelude');
 for(let i=0;i<count;i++)seed=advanceOriginalLcg(seed,2).state;return seed;
}
export function elementalAnimationPlan({strategyIndex,actor,target,units}){
 if(!Number.isInteger(strategyIndex)||strategyIndex<0||strategyIndex>19)throw new RangeError('Ordinary elemental strategy required');
 if(!actor||!target?.position||!Array.isArray(units))throw new TypeError('Source issued elemental units required');
 if(Object.hasOwn(singleDraws,strategyIndex))return Object.freeze({route:'full',draws:singleDraws[strategyIndex],targetCount:1,targets:coordinates([target])});
 // Native 37CD0 returns same-side occupied coordinates around primary, not
 // number of applied damage events. This can differ for Great Wind.
 const rows=[target];
 for(const [dx,dy]of [[0,-1],[1,0],[0,1],[-1,0]]){const u=units.find(u=>u.state15===2&&u.troops>0&&u.position?.x===target.position.x+dx&&u.position?.y===target.position.y+dy&&((u.slotIndex<15)===(target.slotIndex<15)));if(u)rows.push(u);}
 const targetCount=rows.length;return Object.freeze({route:'field',draws:areaDraws[strategyIndex](targetCount),targetCount,targets:coordinates(rows)});
}
export function nativeElementalPrelude(seed,strategyIndex,actor,target,units,active=nativePhysicalAnimationActive()){
 if(!active)return {seed,metadata:null};
 const plan=elementalAnimationPlan({strategyIndex,actor,target,units});
 return {seed:advanceNativeStrategyDraws(seed,plan.draws),metadata:{strategyAnimation:'on',strategyAnimationSeed:seed,strategyAnimationRoute:plan.route,strategyAnimationDraws:plan.draws,strategyAnimationTargetCount:plan.targetCount,strategyAnimationTargets:plan.targets}};
}
// Ordinary support dispatch paths with source-confirmed 39208 gate. Unreviewed
// map-only families remain explicitly absent from this table; do not publish ON.
const supportScreen=Object.freeze({23:188,24:128,25:128,26:162,28:128,30:98,32:158,33:130,34:160,35:192,36:200,41:98,43:160,44:192,45:200,46:128,48:128,50:160});
const selfHeal=Object.freeze({34:38,35:54,36:70});
export function nativeSupportPlan({strategyIndex,actor,target,targets=[target]}){
 const sid=strategyIndex;if(!actor||!target)throw new TypeError('Original support endpoints required');
 const self=actor.slotIndex===target.slotIndex,player=actor.slotIndex<15||target.slotIndex<15;
 const coord=coordinates(targets);
 const screen=(draws)=>Object.freeze({route:'full',draws,targetCount:1,targets:coordinates([target])});
 const field=(draws,kind=null,rows=targets,introDraws=0)=>Object.freeze({route:'field',draws,targetCount:coord.length,targets:coord,supportKind:kind,supportTargets:coordinates(rows),introDraws});
 const enemyField=()=>field(8,'field37a40:8',[target]);
 if(Object.hasOwn(selfHeal,sid)&&self)return field(player?selfHeal[sid]:0,player?'hp:'+(1+2*(sid-34)):null,player?[target]:[],player?30:0);
 if([23,24,25,26,28,30,32,33,34,35,36].includes(sid))return player?screen(supportScreen[sid]):enemyField();
 if([27,29,31,47,49,51,52,53].includes(sid)){
  const kind={27:'atkDown:0',29:'defDown:0',31:'confuse:0',47:'atkUp:0',49:'defUp:0',51:'protection:0',52:'seal:0',53:'promotion:0'}[sid];
  const rows=targets.filter(u=>sid===47?(u.status24&191)!==0:sid===49?(u.status25&191)!==0:sid===51?(u.slotIndex===target.slotIndex||(u.status24&191)!==0):true);
  return field(0,kind,rows);
 }
 if([39,40].includes(sid))return field(actor.slotIndex<15?(sid===39?54:70):0,actor.slotIndex<15?'hp:'+(sid===39?3:5):null,actor.slotIndex<15?[target]:[],actor.slotIndex<15?30:0);
 if([37,38].includes(sid)){
  const injured=targets.filter(u=>u.troops<u.stats.最大兵数);
  return field(actor.slotIndex<15?30+(sid===37?24:40)*injured.length:0,actor.slotIndex<15?'hp:'+(sid===37?3:5):null,actor.slotIndex<15?injured:[],actor.slotIndex<15?30:0);
 }
 if([43,44,45].includes(sid)&&self)return field(player?38+16*(sid-43):0,player?'sp:'+(1+2*(sid-43)):null,player?[target]:[],player?30:0);
 if([46,48].includes(sid)&&self)return field(0,sid===46?'atkUp:0':'defUp:0',[target]);
 if(sid===41&&self)return field(0,player?'cleanse:0':null,player?[target]:[]);
 if([43,44,45,41,46,48,50].includes(sid)&&!self)return player?screen(supportScreen[sid]):enemyField();
 return null;
}
export function nativeSupportPrelude(seed,strategyIndex,actor,target,targets=[target],active=nativePhysicalAnimationActive()){
 if(!active)return {seed,metadata:null};
 const plan=nativeSupportPlan({strategyIndex,actor,target,targets});if(!plan)return {seed,metadata:null};
 return {seed:advanceNativeStrategyDraws(seed,plan.draws),metadata:{strategyAnimation:'on',strategyAnimationSeed:seed,strategyAnimationRoute:plan.route,strategyAnimationDraws:plan.draws,strategyAnimationTargetCount:plan.targetCount,strategyAnimationTargets:plan.targets,...(plan.route==='field'?{strategyAnimationSupportKind:plan.supportKind,strategyAnimationSupportTargets:plan.supportTargets,strategyAnimationIntroDraws:plan.introDraws}:{})}};
}

// Native 27/29 area primary paints before its check; secondary visuals run
// only after their individual success (20F50 / 21244). 31 paints before
// each check (21542). Keep exact affected visuals separate from geometry.
export function finalizeNativeStrategyEvents(events){
 const first=events.find(e=>e.strategyAnimation==='on');if(!first||![27,29,31].includes(first.strategyIndex))return events;
 const rows=events.filter(e=>e.type==='strategyStatus'&&e.strategyAnimation==='on'&&(first.strategyIndex===31||e.presentation?.targetIndex===0||e.success)).map(e=>e.presentation.target);
 const supportTargets=coordinates(rows);
 for(const e of events)if(e.strategyAnimation==='on')e.strategyAnimationSupportTargets=supportTargets;return events;
}
