// Prediction is deliberately independent of rngState, animation mode and
// actual action dispatch. Only the currently admitted target is projected.
import {physicalDamageParameters,physicalDamageForOutcome} from './combat.mjs?v=0.73.293';
const live=(units,slot)=>units.find(u=>u.slotIndex===slot&&u.state15===2&&u.position&&u.troops>0);
// Original RNG draws the high 15 bits modulo 100. Each threshold represents
// nominal chance, not a conditional prediction of the next LCG draw.
export function nominalPercent(threshold){
 const n=Math.max(0,Math.min(100,threshold));
 return 100*(327*n+Math.min(n,68))/32768;
}
export function projectBattleOutcome({state,choices,mode,targetSlot,locked=false}={}){
 const kind=mode?.kind??mode?.type;
 if(locked||!state?.boardVisible||choices?.phase!=='player'||choices.pendingEffect||choices.canAdvance||choices.sourceChoice||choices.sourceConfirmation||choices.stage!=='postmove_action_menu'||!Number.isInteger(targetSlot)||kind!=='attack'||!choices.attackTargets?.includes(targetSlot))return null;
 const {board,units,configurationScale}=state;
 if(!Array.isArray(units)||!Array.isArray(board?.terrain)||!Array.isArray(board.terrainDefense)||![0,1,2].includes(configurationScale))return null;
 const actor=live(units,choices.selection),target=live(units,targetSlot);
 if(!actor||!target||actor===target)return null;
 const {x,y}=target.position;
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=board.width||y>=board.height)return null;
 try{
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
const percent=n=>n===0?'0%':n===100?'100%':(Math.round(n*10)/10).toFixed(1)+'%';
const rangeText=([a,b])=>a===b?String(a):a+'–'+b;
export function formatBattleOutcome(result){
 if(!result)return '';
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
