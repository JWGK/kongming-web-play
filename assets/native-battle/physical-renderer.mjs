import {createPresentationFrameClock} from "../../engine/battle-presentation-tempo.mjs?v=0.73.295";
import {loadNativeAsset} from './native-image-loader.mjs?v=0.73.257-native-animation';
/** Original GBA physical animation presentation. Standalone preview; no gameplay writes.
 * No runtime random draw: camera samples are reconstructed from an immutable event prelude seed.
 */
export const FRAME_HZ=59.72750056960583;
const BASE=new URL('./',import.meta.url);
const step=s=>(Math.imul(s,0x41c64e6d)+0x3039)>>>0;
export const formationCount=(hp,max)=>hp>0?Math.min(5,Math.floor(5*hp/max)+1):0;
// Native 0x39C00 marks only disappearing formation objects semi-transparent,
// starts SFX32, 0xC72C decrements EVA15→0 once per two VBlanks, B=16.
// Actual mGBA frame469..499 confirmed HP and RNG unchanged during fade.
export function appendNativeFormationLoss(frames,event,offsets={}){
 const before=formationCount(event.defender.troops,event.defender.maximumTroops),after=formationCount(event.afterTroops,event.defender.maximumTroops);
 if(after<before){for(let i=0;i<32;i++)frames.push({pose:0,defenderPose:1,reason:'formation-fade',...offsets,displayTroops:event.defender.troops,defenderFormationCount:before,fadeKeep:after,fadeAlpha:(15-Math.floor(i/2))/16});}
 return after;
}
export const leftFirst=(a,b)=>a.x<b.x||a.x===b.x&&a.y<b.y;
const pad=n=>String(n).padStart(2,'0');
export function validateEvent(e,m){
 if(!e||!Number.isInteger(e.animationSeed)||e.animationSeed<0||e.animationSeed>0xffffffff)throw Error('Native prelude seed required');
 for(const p of ['attacker','defender']){
  const u=e[p];if(!u||!Number.isInteger(u.slotIndex)||u.slotIndex<0||u.slotIndex>44||!m.classes.includes(u.classIndex)||!Number.isInteger(u.troops)||!Number.isInteger(u.maximumTroops)||u.maximumTroops<=0||u.troops<0||u.troops>u.maximumTroops||!u.position||!Number.isInteger(u.position.x)||!Number.isInteger(u.position.y))throw Error('Unreviewed physical unit '+p);
 }
 if(e.attacker.slotIndex===e.defender.slotIndex||!Number.isInteger(e.defender.terrainId)||!m.terrainResources[e.defender.terrainId])throw Error('Unreviewed battle terrain or identity');
 if(!Number.isInteger(e.afterTroops)||e.afterTroops<0||e.afterTroops>e.defender.troops)throw Error('Unreviewed outcome');
 return e;
}
export function groupFor(u,leader,pose,m){
 const def=u.definitionIndex,key=String(def),special=leader&&m.specialDefinitionIdToGroup[key]!==undefined;
 const group=special?m.specialDefinitionIdToGroup[key]:u.classIndex;
 const bank=special?m.specialDefinitionIdToSourcePaletteBank[key]:(u.slotIndex<15?9:8);
 const frame=special&&pose>1?pose-1:!leader&&[6,7].includes(pose)?2:pose;
 const row=m.groups[group];
 if(!row||!row.palettes[bank]||frame>=row.frameCount)throw Error('Unreviewed sprite frame '+group+'/'+frame);
 return {group,bank,frame,path:row.palettes[bank]};
}
export function nativePhysicalTimeline(e,m){
 validateEvent(e,m);
 const family=m.physicalAttackFamilyByClass[e.attacker.classIndex],left=leftFirst(e.attacker.position,e.defender.position);
 const attackFamily=m.physicalSequence.attackFamilyEffects[family],direction=left?1:-1,stride=family===2?8:family===3?16:0,distance=stride*32;
 const startOffsets={attackerDx:0,defenderDx:direction*distance,scrollX:0};
 const endOffsets={attackerDx:-direction*distance,defenderDx:0,scrollX:direction*stride*31};
 const frames=[];
 let seed=e.animationSeed;
 function add(pose,n,reason,extra={}){for(let i=0;i<n;i++){seed=step(seed);frames.push({pose,defenderPose:0,reason,...extra});}}
 add(0,30,'idle',startOffsets);add(3,4,'pose3',startOffsets);add(4,4,'pose4',startOffsets);add(5,16,'pose5',startOffsets);
 const effect=(name,index,attackerDx=0,defenderDx=0)=>({pose:0,defenderPose:0,reason:'effect',effectName:name,effectIndex:index,attackerDx,defenderDx});
 if(family===0||family===1){
  for(const index of attackFamily.frameIndices)for(let i=0;i<attackFamily.ticksPerFrame;i++){const tick=index*attackFamily.ticksPerFrame+i;frames.push({...effect('family'+family,index),blend:family===1?(index===0?Math.min(16,(i+1)*4):Math.max(0,20-tick))/16:index===3?Math.max(0,15-Math.floor(i/2))/16:Math.min(16,(tick+1)*2)/16});}
  for(let i=0;i<(attackFamily.extraHoldTicks??0);i++)frames.push({...effect('family'+family,3),blend:Math.max(0,15-Math.floor((i+5)/2))/16});
  frames.push({pose:0,defenderPose:0,reason:'effect-end'});
 }else if(family===2){
  const name=[3,15].includes(e.attacker.classIndex)?'family2-archer':[4,16].includes(e.attacker.classIndex)?'family2-crossbow':'family2-other';
  let index=0;for(let i=0;i<32;i++){const j=attackFamily.effectChangeTicks.indexOf(i);if(j>=0)index=attackFamily.effectIndicesAfterChange[j];frames.push({...effect(name,index,-direction*8*(i+1),direction*(256-8*(i+1))),scrollX:direction*8*i,effectScroll:direction*(32-i),effectX:-direction*32,effectY:name==='family2-archer'?0:16});}
  frames.push({pose:0,defenderPose:0,reason:'effect-end',...endOffsets});
 }else if(family===3){
  for(let i=0;i<32;i++)frames.push({...effect('family3-first',attackFamily.firstPhaseEffectIndices[Math.floor(i/4)],-direction*16*(i+1),direction*(512-16*(i+1))),scrollX:direction*16*i,effectScroll:direction*(32-i),effectY:16});
  for(let i=0;i<32;i++)frames.push({...effect('family3-second',attackFamily.secondPhaseEffectIndices[Math.floor(i/8)]),...endOffsets,effectY:16});
 }else throw Error('Unknown source physical family');
 for(let i=0;i<4;i++)frames.push({pose:0,defenderPose:0,reason:'flash',...endOffsets,brightness:(i+1)/4});
 for(let i=0;i<33;i++){let scale=32-i;seed=step(seed);const dx=Math.floor((((seed>>>16)&32767)%32)*scale/128);seed=step(seed);const dy=Math.floor((((seed>>>16)&32767)%32)*scale/128);frames.push({pose:0,defenderPose:1,reason:'shake',dx,dy,...endOffsets,brightness:Math.max(0,14-i*2)/16});}
 add(0,30,'settle',{defenderPose:1,...endOffsets});
 const seedBeforeDamage=seed;
 // ROM 0x32F98 critical and 0x38D54 dodge both call 0x31D18
 // mode0x80: one VBlank and 0x30BE4(3) (3*8*6=144 VBlanks,
 // interruptible by input). These waits consume no raw RNG.
 const message=reason=>{for(let i=0;i<145;i++)frames.push({pose:0,defenderPose:1,reason,sourceMessageWait:true,...endOffsets,displayTroops:e.defender.troops});};
 if(e.critical&&!e.missed)message('critical');
 if(e.afterTroops<e.defender.troops){
  const count=appendNativeFormationLoss(frames,e,endOffsets);
  for(let i=0;i<30;i++)frames.push({pose:0,defenderPose:1,reason:'damage',...endOffsets,defenderFormationCount:count,displayTroops:Math.round(e.defender.troops-(e.defender.troops-e.afterTroops)*(i+1)/30)});
 }
 if(e.missed)message('miss');
 frames.push({pose:0,defenderPose:0,reason:'complete',...endOffsets,displayTroops:e.afterTroops});
 return {left,family,frames,seedBeforeDamage,sfx:attackFamily.sfxDefault!==undefined?[attackFamily.sfxClassOverrides?.[e.attacker.classIndex]??attackFamily.sfxDefault]:attackFamily.sfx};
}
let manifestPromise;
export async function loadPhysicalManifest(){
 return manifestPromise??=fetch(new URL('art/manifest.json',BASE)).then(r=>{if(!r.ok)throw Error('Native manifest unavailable');return r.json();}).catch(e=>{manifestPromise=null;throw e;});
}
function image(path){return loadNativeAsset(path);}
export async function preparePhysicalScene(e,m=undefined){m??=await loadPhysicalManifest();return prepareNativeBattleSurface(e,m,nativePhysicalTimeline(e,m));}
export async function prepareNativeBattleSurface(e,m,plan){
 const paths=new Set();
 const terrain=m.terrainResources[e.defender.terrainId],ground='backgrounds/ground-'+pad(terrain.groundResourceIndex)+'.png',upper='backgrounds/upper-'+pad(terrain.upperResourceIndex)+'.png';
 paths.add(ground);paths.add(upper);paths.add('art/hud-background.png');paths.add('art/hud-border.png');for(const u of [e.attacker,e.defender])if(u.portraitSrc)paths.add(u.portraitSrc);
 for(const u of [e.attacker,e.defender])for(const leader of [false,true])for(const pose of new Set(plan.frames.map(f=>u===e.attacker?f.pose:f.defenderPose)))paths.add('art/'+groupFor(u,leader,pose,m).path);
 for(const f of plan.frames)for(const fx of (f.nativeEffects??[]))paths.add(fx.path);
 for(const f of plan.frames)if(f.effectName){const q=m.effects[f.effectName][f.effectIndex];if(q)paths.add('art/'+q.path);}
 const images=new Map(await Promise.all([...paths].map(async path=>[path,await image(path)])));
 const bg=document.createElement('canvas');bg.width=256;bg.height=176;const bc=bg.getContext('2d');bc.imageSmoothingEnabled=false;
 bc.drawImage(images.get(upper),128,0);bc.drawImage(images.get(ground),128,40);bc.save();bc.translate(128,0);bc.scale(-1,1);bc.drawImage(images.get(upper),0,0);bc.drawImage(images.get(ground),0,40);bc.restore();
 const affineCache=new Map();
 function affineSprite(g,flip){
  const key=g.path+':'+g.frame+':'+flip;if(affineCache.has(key))return affineCache.get(key);
  const src=document.createElement('canvas');src.width=64;src.height=64;const sc=src.getContext('2d',{willReadFrequently:true});sc.drawImage(images.get('art/'+g.path),g.frame*64,0,64,64,0,0,64,64);
  const raw=sc.getImageData(0,0,64,64),out=sc.createImageData(64,64);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
   const sx=Math.floor((x-32)*(flip?-352:352)/256+32),sy=Math.floor((y-32)*352/256+32);
   if(sx>=0&&sx<64&&sy>=0&&sy<64)out.data.set(raw.data.subarray((sy*64+sx)*4,(sy*64+sx)*4+4),(y*64+x)*4);
  }
  sc.putImageData(out,0,0);affineCache.set(key,src);return src;
 }
 function paint(canvas,index,{hud=true}={}){
  const f=plan.frames[Math.max(0,Math.min(plan.frames.length-1,index))],c=canvas.getContext('2d');if(canvas.width!==240||canvas.height!==160){canvas.width=240;canvas.height=160;}c.imageSmoothingEnabled=false;c.clearRect(0,0,240,160);
  const dx=f.dx??0,dy=f.dy??0,scroll=((8+(f.scrollX??0)+dx)%256+256)%256;c.drawImage(bg,-scroll,-8-dy);c.drawImage(bg,256-scroll,-8-dy);
  for(const [u,role,isLeft,pose,offset] of [[e.attacker,'attacker',plan.left,f.pose,f.attackerDx??0],[e.defender,'defender',!plan.left,f.defenderPose,f.defenderDx??0]]){
   const positions=isLeft?m.formation.left:m.formation.right,count=role==='defender'&&Number.isInteger(f.defenderFormationCount)?f.defenderFormationCount:formationCount(role==='defender'?(f.displayTroops??u.troops):u.troops,u.maximumTroops);
   // OAM draws position index 4 first, index0 last, independently of visible-order selection.
   const visible=m.formation.visibleOrder.slice(0,count).sort((a,b)=>b-a);
   for(const i of visible){const fading=role==='defender'&&f.reason==='formation-fade'&&!m.formation.visibleOrder.slice(0,f.fadeKeep).includes(i);if(fading){c.save();c.globalAlpha=f.fadeAlpha;c.globalCompositeOperation='lighter';}const [x,y]=positions[i],g=groupFor(u,i===2,pose,m);if(i>=3){c.drawImage(affineSprite(g,isLeft),x+offset-dx,y-dy);}else{c.save();c.translate(x+offset-dx+(isLeft?64:0),y-dy);if(isLeft)c.scale(-1,1);c.drawImage(images.get('art/'+g.path),g.frame*64,0,64,64,0,0,64,64);c.restore();}if(fading)c.restore();}
  }
  if(f.effectName){const q=m.effects[f.effectName][f.effectIndex];if(q){
   const pos=plan.left?m.formation.right:m.formation.left;
   const visible=m.formation.visibleOrder.slice(0,formationCount(e.defender.troops,e.defender.maximumTroops)).sort((a,b)=>pos[b][1]-pos[a][1]);
   for(const i of visible){let [x,y]=pos[i];x=Math.floor((x+(plan.left?16:0))/8)*8+(f.effectX??0)-(f.effectScroll??0);y=Math.floor(y/8)*8+(f.effectY??0);c.save();c.globalCompositeOperation='lighter';c.globalAlpha=f.blend??1;c.translate(x+(plan.left?q.tilesWide*8:0),y);if(plan.left)c.scale(-1,1);c.drawImage(images.get('art/'+q.path),0,0);c.restore();}
  }}
  for(const fx of f.nativeEffects??[]){const img=images.get(fx.path);if(!img)continue;c.save();c.globalCompositeOperation=fx.additive?'lighter':'source-over';c.globalAlpha=fx.alpha??1;c.translate(fx.x+(fx.flip?img.width:0),fx.y+(fx.flipY?img.height:0));c.scale(fx.flip?-1:1,fx.flipY?-1:1);c.drawImage(img,0,0);c.restore();}
  if(hud){
   const pairs=plan.left?[[e.attacker,e.attacker.troops],[e.defender,f.displayTroops??e.defender.troops]]:[[e.defender,f.displayTroops??e.defender.troops],[e.attacker,e.attacker.troops]];
   for(let side=0;side<2;side++){
    const [u,hp]=pairs[side],x=side*120,sourceX=u.slotIndex<15?120:0,bg=images.get('art/hud-background.png');
    c.drawImage(bg,sourceX,0,120,48,x,96,120,48);c.drawImage(bg,sourceX,0,120,16,x,144,120,16);
    if(u.portraitSrc){const portrait=images.get(u.portraitSrc);c.drawImage(portrait,x+(side===0?0:56),96,64,64);}
    const tx=x+(side===0?64:4);c.fillStyle='#000';c.font='bold 11px sans-serif';c.textBaseline='top';
    const text=(v,xx,yy,color)=>{c.fillStyle='#000';c.fillText(v,xx+1,yy+1,56);c.fillStyle=color;c.fillText(v,xx,yy,56);};
    text(u.name??m.classNames[u.classIndex].tc,tx,103,u.slotIndex<15?'#fff':'#ffed00');
    text(String(hp),tx+24,117,'#fff');text(String(u.maximumTroops),tx+24,133,'#fff');
    c.fillStyle='#e7bf48';c.fillRect(tx,148,48,3);c.fillStyle='#162b37';c.fillRect(tx+1,149,46,1);c.fillStyle='#7affef';c.fillRect(tx+1,149,Math.floor(46*hp/u.maximumTroops),1);
   }
   c.drawImage(images.get('art/hud-border.png'),0,96);
   if(f.reason==='miss'||f.reason==='critical'){
    // The HUD sets textBaseline='top'. Do not inherit it for the 20px caption.
    // Centre the actual glyph bounds, including platform-specific CJK metrics.
    const label=f.reason==='miss'?'沒有受到傷害':'必殺一擊',x=74,y=72,w=92,h=20;
    c.save();c.fillStyle='#9b120e';c.fillRect(x,y,w,h);c.strokeStyle='#e7cd69';c.strokeRect(x,y,w,h);
    c.fillStyle='white';c.font='12px sans-serif';c.textAlign='center';c.textBaseline='alphabetic';
    const metrics=c.measureText(label),ascent=metrics.actualBoundingBoxAscent,descent=metrics.actualBoundingBoxDescent;
    let baseline=y+h/2;
    if(Number.isFinite(ascent)&&Number.isFinite(descent))baseline+=(ascent-descent)/2;
    else c.textBaseline='middle';
    c.fillText(label,x+w/2,baseline,w-10);c.restore();
   }
  }
  if(f.brightness){c.fillStyle='rgba(255,255,255,'+f.brightness+')';c.fillRect(0,0,240,160);}
  return f;
 }
 async function play(canvas,{signal,sfx,normalSpeed=1,onFrame}={}){
  const clock=createPresentationFrameClock(plan.frames,FRAME_HZ,normalSpeed);
  let start=performance.now(),previous=-1,sounded=false,secondSound=false,fadeSound=false;
  return new Promise((resolve,reject)=>{
   const dismiss=ev=>{if(previous<0||!plan.frames[previous]?.sourceMessageWait)return;let i=previous;while(i<plan.frames.length-1&&plan.frames[i]?.sourceMessageWait)i++;start-=Math.max(0,clock.timeAt(i-1)-clock.timeAt(previous));ev.preventDefault();ev.stopPropagation();};
   canvas.addEventListener('pointerdown',dismiss);const done=value=>{canvas.removeEventListener('pointerdown',dismiss);resolve(value);};
   function tick(now){if(signal?.aborted){done(false);return;}const i=clock.frameAt(now-start);if(i!==previous){const f=paint(canvas,i);onFrame?.(f,i);if(plan.nativeCues){for(let j=previous+1;j<=i;j++)for(const cue of (plan.nativeCues[j]??[]))sfx?.(cue);}else{for(let j=previous+1;j<=i;j++){const why=plan.frames[j].reason;if(!sounded&&why==='effect'){sounded=true;sfx?.(plan.sfx[0]);}if(sounded&&!secondSound&&plan.sfx.length>1&&why==='shake'){secondSound=true;sfx?.(plan.sfx[1]);}if(!fadeSound&&why==='formation-fade'){fadeSound=true;sfx?.(32);}}}previous=i;}if(i===plan.frames.length-1){done(true);return;}requestAnimationFrame(tick);}
   requestAnimationFrame(tick);
  });
 }
 return Object.freeze({plan,images,paint,play});
}
