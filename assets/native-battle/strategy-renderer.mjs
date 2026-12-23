/**
 * Native strategy visual prototype; source-executed timing and art.
 * Full-screen native descriptor callbacks are replayed at virtual GBA VBlank times.
 * Still incomplete: particle/object trajectories, map-only dynamic scroll, all special
 * strategy effects. This module must not enable the public ON mode.
 */
import {nativeStrategyParticles,nativeFullSupportParticles} from './strategy/dynamic-particles.mjs?v=0.73.257-native-animation';
import {prepareNativeBattleSurface,loadPhysicalManifest,leftFirst,formationCount,FRAME_HZ,appendNativeFormationLoss} from './physical-renderer.mjs?v=0.73.257-native-animation';
const BASE=new URL('./strategy/',import.meta.url);
let manifest;
const tableCache=new Map();
async function load(path){if(!tableCache.has(path))tableCache.set(path,fetch(new URL(path,BASE)).then(r=>{if(!r.ok)throw Error('Native strategy timeline unavailable '+path);return r.json();}).catch(e=>{tableCache.delete(path);throw e;}));return tableCache.get(path);}
export const singleElemental=Object.freeze([0,1,2,6,7,8,12,13,14,18]);
export const multiElemental=Object.freeze([3,4,5,9,10,11,15,16,17,19]);
const supportedScreen=new Set([...singleElemental,...Array.from({length:31},(_,i)=>i+23)]);
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
export function compileScreenStrategyTimeline(event,raw,art,left,particleArt={}){
 const [rng,ticks,events]=raw;const nativeCues={},frames=[],particles=new Map();
 let pose=0,defenderPose=0,flip=false,effectList=[],fade=16,fadeRate=0,fadeEvery=1,lastFade=0,scrollX=0,scrollY=0,dx=0,dy=0;
 const stepFade=t=>{let n=Math.floor((t-lastFade)/fadeEvery);if(n>0){fade=clamp(fade+n*fadeRate,0,16);lastFade+=n*fadeEvery;}};
 let j=0;
 for(let t=0;t<=ticks;t++){
  stepFade(t);let added=false;
  while(j<events.length&&events[j][0]===t){
   const [at,kind,...v]=events[j++];
   if(kind==='pose'){if(v[0]===1)pose=v[1];else defenderPose=v[1];}
   else if(kind==='sfx'){(nativeCues[t]??=[]).push(v[0]);}
   else if(kind==='effect'){
    const [desc,positions]=v,asset=art[desc];if(!asset)throw Error('Native strategy effect missing: '+desc);
    if(!added){effectList=[];added=true;}
    for(const [x,y] of positions)effectList.push({path:asset.path,x:8*(x+asset.x),y:8*(y+asset.y),flip,additive:true});
   }else if(kind==='sprite'){const [slot,x,y,typ,code,flags,order,palette]=v;const exact=particleArt[typ+':'+code+':'+palette],a=exact??particleArt[(typ&0xf0)+':'+code+':'+palette];if(a)particles.set(slot,{path:a.path,x,y,flip:!exact&&!!(typ&4),flipY:!exact&&!!(typ&8),order});}
   else if(kind==='hideSprite')particles.delete(v[0]);
   else if(kind==='control'){
    const [op,a,b,c]=v;
    if(op==='0xc7d8'){flip=!!a;effectList=[];fade=16;fadeRate=0;}
    else if(op==='0xc76c'||op==='0xc958'){effectList=[];}
    else if(op==='0xce08'){fade=0;fadeRate=b??1;fadeEvery=1;lastFade=t;}
    else if(op==='0xcdc4'){fadeRate=-Math.max(1,b??1)/2;fadeEvery=1;lastFade=t;}
    else if(op==='0xce4c'){fade=c??16;fadeRate=0;}
    else if(op==='0xced4'){scrollX=b??0;scrollY=c??0;}
    else if(op==='0x8448'){dx=a??0;dy=b??0;}
   }
  }
  frames.push({pose,defenderPose,reason:'strategy',nativeEffects:[...effectList.map(f=>({...f,x:f.x-scrollX,y:f.y-scrollY,alpha:fade/16})),...Array.from(particles.values()).sort((a,b)=>b.order-a.order)],dx:Math.max(0,Math.min(8,dx)),dy:Math.max(0,Math.min(8,dy))});
 }
 const before=event.defender.troops,after=event.afterTroops??before;
 if(after!==before){
  let count;
  if(after<before){const at=frames.length;count=appendNativeFormationLoss(frames,{...event,afterTroops:after});if(frames.length>at)(nativeCues[at]??=[]).push(32);}
  for(let i=0;i<30;i++)frames.push({pose:0,defenderPose:1,reason:'damage',...(count===undefined?{}:{defenderFormationCount:count}),displayTroops:Math.round(before+(after-before)*(i+1)/30),nativeEffects:[]});
 }
 frames.push({pose:0,defenderPose:0,reason:'complete',displayTroops:after,nativeEffects:[]});
 return {left,frames,nativeCues,rngAdvancesVisual:rng,sourceTicks:ticks};
}
export async function prepareScreenStrategyScene(event){
 if(!supportedScreen.has(event.strategyIndex)||event.strategyIndex===42)throw Error('Strategy path not reviewed for near-screen prototype');
 const m=await loadPhysicalManifest();
 manifest??=await load('manifest.json');
 const left=leftFirst(event.attacker.position,event.defender.position);
 const count=formationCount(event.defender.troops,event.defender.maximumTroops);
 let trace,particles={};
 const dynamicFull=[23,24,25,26,32,33,34,35,36,43,44,45,46,48,50].includes(event.strategyIndex);
 if([6,8].includes(event.strategyIndex)||dynamicFull){
  let dynamic,expected,ticks,flipControls=false;
  if(dynamicFull){
   const bank=await load('full-support-'+event.strategyIndex+'.json'),aCount=formationCount(event.attacker.troops,event.attacker.maximumTroops);
   dynamic=nativeFullSupportParticles(event.strategyIndex,event.animationSeed,bank,left?1:0,aCount,count);
   const t=bank.templates[bank.variants[[event.strategyIndex,left?1:0,aCount,count].join(':')]];expected=t.rng;ticks=t.t;
  }else{
   const template=await load('dynamic-screen-'+event.strategyIndex+'.json');dynamic=nativeStrategyParticles(event.strategyIndex,event.animationSeed,template,left?1:0);expected=template.rng;ticks=template.t;flipControls=!left;
  }
  if(dynamic.draws!==expected)throw Error('Native particle draw mismatch');
  const compiled=dynamic.events.filter(e=>['effect','sfx','pose','control','sprite','hideSprite','transform'].includes(e[1])).map(e=>{if(e[1]!=='control')return e;const [t,k,op,regs]=e;if(op==='0xc7d8')return [t,k,op,flipControls?1-regs[1]:regs[1],regs[2]];if(['0xce08','0xcdc4','0xce4c','0xced4'].includes(op))return [t,k,op,...regs.slice(0,3)];if(['0xc76c','0xc958','0x203c','0x1e5c'].includes(op))return [t,k,op];if(op==='0x8448')return [t,k,op,...regs.slice(0,2)];return [t,'noop'];});
  trace=[dynamic.draws,Math.max(...compiled.map(e=>e[0]),ticks),compiled];particles=await load('particles.json');
 }
 if(!trace){const variants=await load('screen-'+event.strategyIndex+'.json');trace=variants[(left?1:0)+':'+count];if(!trace)throw Error('Missing native formation variant');}
 const plan=compileScreenStrategyTimeline(event,trace,manifest,left,particles);
 if(event.expectedDraws!==undefined&&plan.rngAdvancesVisual!==event.expectedDraws)throw Error('Native screen strategy RNG receipt mismatch '+event.strategyIndex+': '+plan.rngAdvancesVisual+' vs '+event.expectedDraws);
 return prepareNativeBattleSurface(event,m,plan);
}