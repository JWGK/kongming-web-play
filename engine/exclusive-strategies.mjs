/** Kongming-only native GBA player strategies. Private development candidate.
 * Source: native menu 0x35A54..0x35C40, dispatch 0x244FC, actual emulator
 * ON/OFF fixtures. Adapter must run scenario removal hooks for retirements.
 */
export const EXCLUSIVE_STRATEGIES=Object.freeze({
 20:Object.freeze({strategyIndex:20,nameJa:'落雷',nameTc:'落雷',spCost:25,rangeCode:5,targetMode:'randomActive',description:'隨機選擇一支活動中的部隊，不分敵我，使其兵數剩下約一成。'}),
 21:Object.freeze({strategyIndex:21,nameJa:'招雷',nameTc:'招雷',spCost:30,rangeCode:3,targetMode:'enemyAdjacent',description:'令相鄰一支敵軍兵數剩下約一成。'}),
 22:Object.freeze({strategyIndex:22,nameJa:'天変',nameTc:'天變',spCost:16,rangeCode:5,targetMode:'weather',description:'選擇晴或雨，改變戰場天氣。'}),
 42:Object.freeze({strategyIndex:42,nameJa:'神速',nameTc:'神速',spCost:25,rangeCode:3,targetMode:'allyAdjacent',description:'提升一支我軍部隊的移動力3格，直至回合結束。'}),
 54:Object.freeze({strategyIndex:54,nameJa:'昇天龍',nameTc:'昇天龍',spCost:50,rangeCode:3,targetMode:'enemyAdjacent',description:'有機會使相鄰一支敵軍直接撤退。'}),
 55:Object.freeze({strategyIndex:55,nameJa:'落鳳光',nameTc:'落鳳光',spCost:80,rangeCode:4,targetMode:'allEnemies',description:'全部活動中的敵軍失去其最大兵數的一成。'}),
});
const ints=(v,min,max,name)=>{if(!Number.isSafeInteger(v)||v<min||v>max)throw new RangeError(name);return v;};
function contextParts(context){if(Array.isArray(context)&&context.length>=3)return context.slice(0,3).map((v,i)=>ints(v,0,65535,'context '+i));if(typeof context==='string'&&/^\d+:\d+:\d+$/.test(context))return context.split(':').map(Number);if(context&&typeof context==='object')return [context.root,context.section,context.block].map((v,i)=>ints(v,0,65535,'context '+i));throw new TypeError('Explicit native scenario context required');}
function flagGetter(flags){if(flags instanceof Set)return x=>flags.has(x);if(Array.isArray(flags)){if(flags.length===256&&flags.every(x=>typeof x==='boolean'))return x=>flags[x];if(flags.every(x=>Number.isInteger(x)&&x>=0&&x<256))return x=>flags.includes(x);}throw new TypeError('Explicit native flags required: Set, ID list, or 256 booleans');}
export function exclusiveLearnedStrategies({unit,context,flags}){
 if(!unit||unit.definitionIndex!==0||!Number.isInteger(unit.level)||unit.level<45)return [];
 const [ch,act,scene]=contextParts(context),has=flagGetter(flags);
 const A=has(193),B=has(195),C=has(198),L=ch>4||(ch===4&&(act>1||(act===1&&scene>10)));
 const gate={20:A&&!B,21:!A&&B,22:!C&&L,42:C&&L,54:!A&&B&&!C&&L,55:A};
 return Object.values(EXCLUSIVE_STRATEGIES).filter(x=>gate[x.strategyIndex]).map(x=>({...x,usable:!(unit.status26&4)&&unit.strategyPoints>=x.spCost}));
}
export function exclusiveStrategyTargets({actor,units,strategyIndex}){
 const d=EXCLUSIVE_STRATEGIES[strategyIndex];if(!d)throw new RangeError('exclusive strategy');
 if(!['enemyAdjacent','allyAdjacent'].includes(d.targetMode))return [];
 if(!actor?.position)throw new TypeError('actor position');
 const same=d.targetMode==='allyAdjacent';let targets=[];
 // Native shared expanded range3 = self (ally only), then N E S W.
 for(const [dx,dy] of [...(same?[[0,0]]:[]),[0,-1],[1,0],[0,1],[-1,0]]){
  const u=units.find(u=>u.state15===2&&u.position?.x===actor.position.x+dx&&u.position?.y===actor.position.y+dy&&u.classIndex<=39&&((u.slotIndex<15)===(actor.slotIndex<15))===same);
  if(u)targets.push(u.slotIndex);
 }
 return targets;
}
function nextSeed(seed){return (Math.imul(seed,0x41c64e6d)+0x3039)>>>0;}
export function nativeRandomStep(seed,bound){if(bound<=1)return {state:seed>>>0,value:0};const state=nextSeed(seed);return {state,value:((state>>>16)&0x7fff)%bound};}
function nativeXp(unit,amount){const total=unit.experience+amount;if(!total||unit.definitionIndex>235||unit.level>=99)return {level:unit.level,experience:unit.experience};return{level:Math.min(99,unit.level+Math.floor(total/100)),experience:total%100};}
function supportXp(actor,target,success){if(actor.slotIndex>=15)return 0;const normal=target.level<actor.level?4:Math.min(16,2*(target.level-actor.level)+6);return success?normal:Math.floor(normal/4);}
/**
 * Pure native action engine. On success returns a cloned roster and exact RNG.
 * Engine integration: 'retreatRequests' lists native immediate removals; use
 * deferredUnits for existing scenario death hooks, restore preserveTroops after
 * death hooks; pure units model those removals for tests without scenario VM.
 * No action is consumed for rejected targets/cancel (throw before mutation).
 */
export function resolveExclusiveStrategy({units,actorSlot,targetSlot=null,strategyIndex,context,flags,weather,weatherChoice=null,rngState,animationOn=false,refreshUnit=null}){
 if(!Array.isArray(units))throw new TypeError('units');
 const updated=structuredClone(units),bySlot=new Map(updated.map(x=>[x.slotIndex,x]));if(bySlot.size!==updated.length)throw new TypeError('duplicate slots');
 const actor=bySlot.get(actorSlot),d=EXCLUSIVE_STRATEGIES[strategyIndex];
 if(!actor||actor.state15!==2||!actor.position||actor.troops<=0||!d)throw new RangeError('invalid caster or strategy');
 if(!exclusiveLearnedStrategies({unit:actor,context,flags}).some(x=>x.strategyIndex===strategyIndex&&x.usable))throw new RangeError('exclusive strategy locked or insufficient SP');
 if((actor.flags16??0)&128)throw new RangeError('actor already acted');
 let target=null;
 if(['enemyAdjacent','allyAdjacent'].includes(d.targetMode)){
  if(!exclusiveStrategyTargets({actor,units:updated,strategyIndex}).includes(targetSlot))throw new RangeError('invalid target');
  target=bySlot.get(targetSlot);
 }else if(targetSlot!==null&&targetSlot!==undefined)throw new RangeError('strategy does not select target');
 if(d.targetMode==='weather')ints(weatherChoice,0,1,'weather choice');
 else if(weatherChoice!==null&&weatherChoice!==undefined)throw new RangeError('extraneous weather choice');
 let seed=ints(rngState,0,0xffffffff,'rngState'),resultWeather=weather;
 let events=[],draws=[],retreatRequests=[],visualSeed=null,visualCount=0;
 function draw(bound,kind){const r=nativeRandomStep(seed,bound);seed=r.state;draws.push({kind,bound,value:r.value});return r.value;}
 function visual(n){if(animationOn){visualSeed=seed;visualCount=n;for(let i=0;i<n;i++){seed=nextSeed(seed);draws.push({kind:'animation'});}}}
 function reward(amount){const previousLevel=actor.level,previousExperience=actor.experience;Object.assign(actor,nativeXp(actor,amount));if(actor.level!==previousLevel){if(refreshUnit)Object.assign(actor,refreshUnit(structuredClone(actor)));events.push({type:'levelUp',slotIndex:actor.slotIndex,previousLevel,level:actor.level});}events.push({type:'experienceChange',slotIndex:actor.slotIndex,previousLevel,previousExperience,level:actor.level,experience:actor.experience,total:amount});}
 function hit(v,newHp,retreat){const hp=v.troops;events.push({type:'strategyHit',actorSlot,targetSlot:v.slotIndex,strategyIndex,nameJa:d.nameJa,hit:true,beforeTroops:hp,afterTroops:newHp,troopLoss:hp-newHp});
  if(retreat){retreatRequests.push({slotIndex:v.slotIndex,bySlot:actorSlot,preserveTroops:hp,reason:'exclusive_strategy'});events.push({type:'deathCandidate',slotIndex:v.slotIndex,bySlot:actorSlot,preserveTroops:hp});}
  else v.troops=newHp;
 }
 if(strategyIndex===20){
  // Rejection sample first, *before* any visual draws. All 45 fixed slot IDs.
  do{target=bySlot.get(draw(45,'target'));}while(!target||target.state15!==2);
  visual(82);const hp=Math.floor(target.troops/10);hit(target,hp,hp===0);reward(10);
 }else if(strategyIndex===21){visual(82);const hp=Math.floor(target.troops/10);hit(target,hp,hp===0);reward(10);
 }else if(strategyIndex===22){visual(60);const before=resultWeather;resultWeather=weatherChoice===0?0:5;events.push({type:'weatherChanged',strategyIndex,actorSlot,before,after:resultWeather});reward(10);
 }else if(strategyIndex===42){visual(20);const before=target.status26;target.status26|=128;events.push({type:'strategyStatus',strategyIndex,actorSlot,targetSlot,nameJa:d.nameJa,success:true,field:'status26',before,after:target.status26});reward(10);
 }else if(strategyIndex===54){
  visual(432);
  const a=ints(actor.stats?.知力,1,500,'caster int'),b=ints(target.stats?.知力,0,500,'target int');
  const failureThreshold=Math.min(100,Math.max(0,Math.floor(50*b/a)));let success=true,randomDraws=[];
  for(let i=0;i<((target.status26&8)?2:1);i++){const r=draw(100,'retreatCheck');randomDraws.push(r);if(r<failureThreshold){success=false;break;}}
  events.push({type:'strategyStatus',strategyIndex,actorSlot,targetSlot,nameJa:d.nameJa,success,failureThreshold,randomDraws,forcedRetreat:success});
  if(success){retreatRequests.push({slotIndex:target.slotIndex,bySlot:actorSlot,preserveTroops:target.troops,reason:'exclusive_strategy'});events.push({type:'deathCandidate',slotIndex:target.slotIndex,bySlot:actorSlot,preserveTroops:target.troops});}
  reward(supportXp(actor,target,success));
 }else if(strategyIndex===55){
  visual(1470);
  for(const v of updated.filter(u=>u.slotIndex>=15&&u.state15===2).sort((a,b)=>a.slotIndex-b.slotIndex)){
   const loss=Math.floor(ints(v.stats?.最大兵數,0,0x7fffffff,'max HP')/10);hit(v,Math.max(0,v.troops-loss),loss>v.troops);
  }
  reward(10);
 }
 if(animationOn&&visualSeed!==null){
  const originals=new Map(units.map(u=>[u.slotIndex,u]));
  const selected=strategyIndex===55?units.filter(u=>u.slotIndex>=15&&u.state15===2).sort((a,b)=>a.slotIndex-b.slotIndex):[originals.get((target??actor).slotIndex)];
  const point=u=>Object.freeze({slotIndex:u.slotIndex,position:Object.freeze({...u.position})});
  const positions=Object.freeze(selected.map(point)),focus=point(originals.get((strategyIndex===55||strategyIndex===22?actor:target??actor).slotIndex)).position;
  for(const e of events)if(['strategyHit','strategyStatus','weatherChanged'].includes(e.type))Object.assign(e,{strategyAnimation:'on',strategyAnimationRoute:'field',strategyAnimationExclusive:true,strategyAnimationSeed:visualSeed,strategyAnimationDraws:visualCount,strategyAnimationTargets:positions,strategyAnimationTargetCount:positions.length,strategyAnimationFocus:focus});
 }
 actor.strategyPoints-=d.spCost;actor.flags16=(actor.flags16??0)|128;

 const deferredUnits=structuredClone(updated);
 for(const req of retreatRequests){const v=bySlot.get(req.slotIndex);v.lastFieldPosition=structuredClone(v.position);v.position=null;v.state15=4;v.status26=0;v.troops=req.preserveTroops;}
 return {units:updated,deferredUnits,retreatRequests,events,rngState:seed,weather:resultWeather,draws,applied:true};
}
