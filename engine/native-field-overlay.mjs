import {captureNativeFieldLayers} from './native-field-layers.mjs?v=0.73.257-native-animation';
// The shared effect pump invokes this before standard messages.  Visual inputs are
// receipt snapshots; renderer has no authority to alter game state or RNG.
const playedByDocument=new WeakMap();
const area=new Set([3,4,5,9,10,11,15,16,17,19]);
const kinds=new Set(['strategyHit','troopHealing','strategyPointHealing','strategyStatus','statusCleansed','itemConsumed','weatherChanged','classChanged']);
export function isNativeFieldEffect(effect){return effect?.strategyAnimation==='on'&&effect.strategyAnimationRoute==='field'&&kinds.has(effect.type);}
export function normalizeNativeFieldEffect(effect){
 if(!isNativeFieldEffect(effect)||!Number.isInteger(effect.strategyAnimationSeed)||effect.strategyAnimationSeed<0||effect.strategyAnimationSeed>0xffffffff||!Number.isInteger(effect.strategyAnimationDraws)||effect.strategyAnimationDraws<0)throw Error('Verified field strategy receipt required');
 const targets=effect.strategyAnimationTargets??[],focus=effect.strategyAnimationFocus??targets[0]?.position;
 if(!focus||!Number.isInteger(focus.x)||!Number.isInteger(focus.y))throw Error('Missing native field focus');
 const actor=effect.presentation?.actor?.position;
 const orientation=actor?(actor.x<focus.x||actor.x===focus.x&&actor.y<focus.y?1:0):1;
 const rawKind=effect.strategyAnimationSupportKind;
 const supportKind=rawKind==='confuse:0'?'confusion:0':rawKind;
 return {strategyIndex:effect.strategyIndex,animationSeed:effect.strategyAnimationSeed,expectedDraws:effect.strategyAnimationDraws,exclusive:effect.strategyAnimationExclusive===true,targets,focus,orientation,nativeTargetCount:effect.strategyAnimationTargetCount??targets.length,supportKind,supportTargets:effect.strategyAnimationSupportTargets??[],introDraws:effect.strategyAnimationIntroDraws??0};
}
export async function presentNativeFieldEffect({document:doc,state,effect,scope,cue,normalSpeed=1}){
 if(!scope.isCurrent()||doc.hidden)return false;
 const e=normalizeNativeFieldEffect(effect),prefix=String(effect.id??'').split(':')[0];
 const key=JSON.stringify([prefix,e.strategyIndex,e.animationSeed,e.focus,e.targets]);
 const prev=playedByDocument.get(doc);
 if(prev?.key===key&&prev.id!==effect.id&&typeof scope.isExchangeCurrent==='function'&&scope.isExchangeCurrent(prefix))return true;
 let ok;
 if(!e.exclusive&&!area.has(e.strategyIndex)&&!e.supportKind&&e.expectedDraws===0)ok=true;
 else if(e.supportKind==='field37a40:8'){
  if(e.expectedDraws!==8)throw Error('Unexpected enemy-only wait');
  await new Promise(r=>doc.defaultView.setTimeout(r,8*1000/59.7275/normalSpeed));ok=scope.isCurrent()&&!doc.hidden;
 }else ok=await playNativeFieldOverlay({document:doc,state,effect,event:e,scope,cue,normalSpeed});
 if(ok&&scope.isCurrent())playedByDocument.set(doc,{key,id:effect.id});
 return ok&&scope.isCurrent();
}
/** Shared field presentation adapter. Owns only view projection and presentation lease;
 * no tactical action, RNG, receipt or save mutation. */
const activeByDocument=new WeakMap();
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function makeNativeFieldCrop(canvas,primary,positions){
 const {width,height}=canvas,unit=16;
 if(width<1||height<1||!primary||!Number.isInteger(primary.x)||!Number.isInteger(primary.y))throw Error('Missing source field viewport');
 const originX=clamp(primary.x*unit+unit/2-120,0,Math.max(0,width-240)),originY=clamp(primary.y*unit+unit/2-80,0,Math.max(0,height-160));
 return {originX,originY,targets:positions.map(p=>[p.x*16+8-originX,p.y*16+8-originY])};
}
export function cancelNativeFieldOverlay(doc){
 const prior=activeByDocument.get(doc);if(prior){prior.abort.abort();prior.overlay.remove();activeByDocument.delete(doc);}
}
export async function playNativeFieldOverlay({document:doc,state,effect,event,scope,cue,normalSpeed=1}){
 if(!scope.isCurrent()||doc.hidden)return false;
 cancelNativeFieldOverlay(doc);
 const map=doc.getElementById('game-canvas'),viewport=doc.getElementById('map-scroll');
 if(!map||!viewport||!map.width||!map.height)throw Error('Original field canvas unavailable');
 const primary=event.focus??event.targets?.[0]?.position;
 const coords=(event.targets??[]).map(u=>u.position??u);
 const crop=makeNativeFieldCrop(map,primary,coords);
 const backdrop=doc.createElement('canvas');backdrop.width=240;backdrop.height=160;
 const bc=backdrop.getContext('2d');bc.imageSmoothingEnabled=false;bc.fillStyle='#18231c';bc.fillRect(0,0,240,160);bc.drawImage(map,-crop.originX,-crop.originY);
 const normalized={...event,targetsPixel:crop.targets,nativeTargetCount:event.nativeTargetCount??crop.targets.length};
 if(event.exclusive===true){normalized.targetScreenX=crop.targets[0]?.[0]??120;normalized.targetScreenY=crop.targets[0]?.[1]??80;}
 if(event.supportKind){const rows=event.supportTargets??coords;normalized.supportSlotIds=rows.map(u=>u.slotIndex);normalized.supportTargets=rows.map(u=>{const p=u.position??u;return [p.x*16+8-crop.originX,p.y*16+8-crop.originY];});}
 const needsActorLayers=['cleanse:0','protection:0','promotion:0'].includes(event.supportKind);
 let fieldLayers=null;
 if(needsActorLayers)try{fieldLayers=captureNativeFieldLayers(map,{originX:crop.originX,originY:crop.originY,targetSlots:normalized.supportSlotIds,beforeUnits:effect.presentation?.targets??[]});}catch(error){console.warn('Native actor layer unavailable; retain original field particles without actor tint',error);}
 // If a legacy renderer hasn't exposed genuine layers, never recolor a
 // flattened rectangle. Exact particle animation remains available.
 const overlay=doc.createElement('section');overlay.className='native-field-animation';overlay.setAttribute('role','status');overlay.setAttribute('aria-label','原作戰場策略動畫');
 Object.assign(overlay.style,{position:'fixed',zIndex:'2490',display:'grid',placeItems:'center',background:'rgba(16,23,17,.82)',touchAction:'none',overflow:'hidden'});
 const cvs=doc.createElement('canvas');cvs.width=240;cvs.height=160;cvs.setAttribute('role','img');cvs.setAttribute('aria-label','戰場策略特效');
 Object.assign(cvs.style,{imageRendering:'pixelated',width:'min(100%,720px)',height:'auto',maxHeight:'100%',aspectRatio:'3/2',display:'block'});
 overlay.append(cvs);overlay.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation()});overlay.addEventListener('click',e=>{e.preventDefault();e.stopPropagation()});
 const abort=new AbortController(),token={abort,overlay};
 activeByDocument.set(doc,token);
 function live(){return activeByDocument.get(doc)===token&&!doc.hidden&&scope.isCurrent();}
 function update(){if(!live()){abort.abort();overlay.remove();return;}const r=viewport.getBoundingClientRect(),win=doc.defaultView;const top=Math.max(0,r.top),left=Math.max(0,r.left),right=Math.min(win.innerWidth,r.right),bottom=Math.min(win.innerHeight,r.bottom);Object.assign(overlay.style,{left:left+'px',top:top+'px',width:Math.max(0,right-left)+'px',height:Math.max(0,bottom-top)+'px'});}
 const timer=doc.defaultView.setInterval(update,32);doc.addEventListener('visibilitychange',update);
 try{
  const prepare=event.exclusive===true?(await import('../assets/native-battle/exclusive-renderer.mjs?v=0.73.257-native-animation')).prepareExclusiveFieldScene:(await import('../assets/native-battle/field-strategy-renderer.mjs?v=0.73.257-native-animation')).prepareFieldStrategyScene;
  if(!live())return false;
  const scene=await prepare(normalized);
  if(!live())return false;
  update();doc.body.append(overlay);
  let result=await scene.play(cvs,{signal:abort.signal,sfx:id=>{if(live())cue(id)},backdrop,fieldLayers,normalSpeed});return result===true&&live();
 }finally{doc.defaultView.clearInterval(timer);doc.removeEventListener('visibilitychange',update);abort.abort();overlay.remove();if(activeByDocument.get(doc)===token)activeByDocument.delete(doc);}
}
