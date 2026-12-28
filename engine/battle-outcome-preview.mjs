// Prediction is deliberately independent of rngState, animation mode and
// actual action dispatch. Only the currently admitted target is projected.
import {physicalDamageParameters,physicalDamageForOutcome} from './combat.mjs?v=0.73.293';
import {elementalStrategyParameters,elementalDamageForRaw,calculateTroopHealing,statusStrategyFailureThreshold,statusPrimaryRefusal} from './strategies.mjs?v=0.73.294';
import {calculateStrategyPointSupport,calculateProtectionSupport} from './support-strategies.mjs';
let admittedRules=null;
// Called from existing campaign resource load; never requests data separately.
export function bindBattleOutcomeRules(rules){
 if(rules?.purpose==='private_static_strategy_rules'&&rules.strategies?.length===56&&rules.sourceSha256==='acf307942c7dc645cbf66ae13127437de146a2c3ce89d68a55003509f2e97511')admittedRules=rules;
}
const live=(units,slot)=>units.find(u=>u.slotIndex===slot&&u.state15===2&&u.position&&u.troops>0);
// Original RNG draws the high 15 bits modulo 100. Each threshold represents
// nominal chance, not a conditional prediction of the next LCG draw.
export function nominalPercent(threshold){
 const n=Math.max(0,Math.min(100,threshold));
 return 100*(327*n+Math.min(n,68))/32768;
}
export function projectBattleOutcome({state,choices,mode,targetSlot,locked=false,rules=admittedRules}={}){
 const kind=mode?.kind??mode?.type;
 if(locked||!state?.boardVisible||choices?.phase!=='player'||choices.pendingEffect||choices.canAdvance||choices.sourceChoice||choices.sourceConfirmation||choices.stage!=='postmove_action_menu'||!Number.isInteger(targetSlot)||!['attack','strategy'].includes(kind))return null;
 const {board,units,configurationScale}=state;
 if(!Array.isArray(units)||!Array.isArray(board?.terrain)||![0,1,2].includes(configurationScale))return null;
 const actor=live(units,choices.selection),target=live(units,targetSlot);
 if(!actor||!target)return null;
 const {x,y}=target.position;
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=board.width||y>=board.height)return null;
 try{
  if(kind==='strategy')return strategyOutcome({actor,target,state,choices,mode,rules});
  if(actor===target||!choices.attackTargets?.includes(targetSlot)||!Array.isArray(board.terrainDefense))return null;
  const p=physicalDamageParameters({attacker:actor,defender:target,terrainDefense:board.terrainDefense[board.terrain[y*board.width+x]]});
  const hit=nominalPercent(target.status26&16?100:p.evadeThreshold);
  const crit=nominalPercent(p.criticalThreshold);
  const mitigation=nominalPercent(p.speedD);
  const outcomes=mitigation===0?[false]:mitigation===100?[true]:[false,true];
  const range=critical=>{
   const losses=outcomes.map(m=>{
    let damage=physicalDamageForOutcome(p,critical,m);
    if(target.slotIndex<=14){
     if(configurationScale===0)damage=Math.floor(damage*8/10);
     else if(configurationScale===2)damage=Math.floor(damage*12/10);
    }
    return Math.min(target.troops,damage);
   });
   return [Math.min(...losses),Math.max(...losses)];
  };
  return {kind:'attack',hit,crit,normal:range(false),critical:range(true)};
 }catch{
  // An absent/malformed profile never blocks the real battle action.
  return null;
 }
}
function strategyOutcome({actor,target,state,choices,mode,rules}){
 const index=mode.strategyIndex??mode.index;
 const row=choices.strategies?.find(r=>r.strategyIndex===index);
 if(!row?.usable||row.exclusive||!row.targets?.includes(target.slotIndex))return null;
 const result={kind:'strategy',area:index===19||index<18&&index%6>=3||[27,29,31,37,38,47,49,51].includes(index)};
 const noEffect=()=>({...result,effect:'none'});
 if(index>=0&&index<20){
  if(!rules)return null;
  const {x,y}=target.position,{board,configurationScale}=state;
  const weatherProfile=rules.weatherTypeToProfile[state.weather];
  const p=elementalStrategyParameters({actor,target,strategyIndex:index,rules,terrainId:board.terrain[y*board.width+x],weatherProfile});
  let damage=elementalDamageForRaw(p,target,p.learnedRaw);
  if(target.slotIndex<=14&&configurationScale!==1)damage=Math.floor(damage*(configurationScale===0?8:12)/10);
  return {...result,effect:'damage',hit:nominalPercent(p.hitThreshold),damage:Math.min(target.troops,damage)};
 }
 if(index>=34&&index<=40){
  if(!rules)return null;
  const heal=calculateTroopHealing({actor,target,strategyIndex:index,rules});
  return {...result,effect:'heal',amount:heal.recovered};
 }
 if([43,44,45].includes(index)){
  const heal=calculateStrategyPointSupport({target,strategyIndex:index});
  return heal.applied?{...result,effect:'spHeal',amount:heal.recovered}:noEffect();
 }
 if([23,24,25,26,27,28,29,30,31,32,33,52].includes(index)){
  if(statusPrimaryRefusal(target,index))return noEffect();
  const chance=1-nominalPercent(statusStrategyFailureThreshold(actor,target))/100;
  const hit=100*(target.status26&8?chance*chance:chance);
  if(index>=23&&index<=25){
   let amount=Math.floor(target.stats.最大策略値*(index-22)/4);
   if(target.status26&8)amount=Math.floor(amount/2);
   amount=Math.min(target.strategyPoints,amount)&255;
   return {...result,effect:'spLoss',hit,amount};
  }
  return {...result,effect:'status',hit};
 }
 if([46,47,48,49].includes(index))return (target[index<=47?'status24':'status25']&0xbf)===0?noEffect():{...result,effect:'status',hit:100};
 if(index===51)return calculateProtectionSupport({target}).applied?{...result,effect:'status',hit:100}:noEffect();
 if(index===50)return target.slotIndex!==actor.slotIndex&&target.flags16&0xc0?{...result,effect:'status',hit:100}:noEffect();
 if(index===41)return target.status26&63||(target.status24&0xbf)!==2||(target.status25&0xbf)!==2?{...result,effect:'status',hit:100}:noEffect();
 // Class promotion and special/exclusive effects retain their description.
 return null;
}
const percent=n=>n===0?'0%':n===100?'100%':(Math.round(n*10)/10).toFixed(1)+'%';
const rangeText=([a,b])=>a===b?String(a):a+'–'+b;
export function formatBattleOutcome(result){
 if(!result)return '';
 if(result.kind==='strategy'){
  const tail=result.area?'；其他受影響部隊另計。':'。';
  let detail;
  switch(result.effect){
   case 'none':detail='目前無效果';break;
   case 'damage':detail='命中率約 '+percent(result.hit)+'；命中時傷害 '+result.damage;break;
   case 'heal':detail='預計回復兵力 '+result.amount;break;
   case 'spHeal':detail='預計回復策略值 '+result.amount;break;
   case 'spLoss':detail='成功率約 '+percent(result.hit)+'；成功時減少策略值 '+result.amount;break;
   case 'status':detail='成功率約 '+percent(result.hit);break;
   default:return '';
  }
  return '主目標：'+detail+tail;
 }
 if(result.hit===0)return '首次攻擊：命中率 0%';
 return '首次攻擊：命中率約 '+percent(result.hit)+'；傷害 '+rangeText(result.normal)+'；命中後必殺率約 '+percent(result.crit)+'（傷害 '+rangeText(result.critical)+'）。不計追擊、反擊。';
}
export function paintBattleOutcomePreview(document,context){
 const node=document.getElementById('km-battle-outcome-preview');
 if(!node)return;
 const text=formatBattleOutcome(context?projectBattleOutcome(context):null);
 node.hidden=!text;
 if(node.textContent!==text)node.textContent=text;
}
