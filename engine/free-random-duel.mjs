// Source: Japanese GBA ROM SHA acf307942c7dc645cbf66ae13127437de146a2c3ce89d68a55003509f2e97511.
// Action-end free flag 0x345B8; eligibility 0x3431C; score 0x34364.
// The game owns random draws. No presentation or host timing may reroll them.
import {advanceOriginalLcg} from './original-rng.mjs';
import {applyBattleStatusScalar} from './combat.mjs?v=0.73.257-native-animation';
const directions=Object.freeze([[0,-1],[1,0],[0,1],[-1,0]].map(Object.freeze));
export function isFreeRandomDuelEligible(u){
 return !!u&&u.state15===2&&Number.isInteger(u.definitionIndex)&&u.definitionIndex>=0&&u.definitionIndex<=234&&
  u.slotIndex!==0&&u.slotIndex!==15&&![18,19,20,27,28,29].includes(u.classIndex);
}
export function resolveFreeRandomDuel({units,actorSlot,rngState}){
 if(!Array.isArray(units)||units.length!==45||!Number.isInteger(actorSlot)||actorSlot<0||actorSlot>44||
    !Number.isInteger(rngState)||rngState<0||rngState>0xffffffff)throw new RangeError('Invalid Free duel frontier');
 const actor=units[actorSlot];let seed=rngState,drawCount=0;
 const draw=bound=>{const r=advanceOriginalLcg(seed,bound);seed=r.state;drawCount++;return r.value;};
 if(!isFreeRandomDuelEligible(actor)||actor.flags16&4||!(actor.flags16&192))return {rngState:seed,drawCount,duel:null};
 const {x,y}=actor.position;
 const score=(a,b)=>Math.floor(applyBattleStatusScalar(a.stats.攻撃力,a.status24)*(70+draw(60))/100)-
  Math.floor(applyBattleStatusScalar(b.stats.防御力,b.status25)*(70+draw(60))/100);
 for(const [dx,dy] of directions){
  if(draw(16)!==0)continue;
  const other=units.find(u=>u.state15===2&&u.position?.x===x+dx&&u.position?.y===y+dy);
  if(!isFreeRandomDuelEligible(other)||(actorSlot<15)===(other.slotIndex<15))continue;
  let a=score(actor,other),b=score(other,actor);
  while(a===b){a+=draw(16);b+=draw(16);}
  const [winner,loser]=a>b?[actor,other]:[other,actor];
  return {rngState:seed,drawCount,duel:{winnerSlot:winner.slotIndex,loserSlot:loser.slotIndex,cue:winner.slotIndex<15?57:56}};
 }
 return {rngState:seed,drawCount,duel:null};
}
