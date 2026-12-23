/** Shared visual presentation for a source-issued physical effect. Animation
 * consumes no runtime RNG and may never mutate or acknowledge tactical state.
 * The effect pump owns the revision/owner lease and receipt. */
const activeByDocument=new WeakMap();
export function normalizeNativePhysicalEffect(effect,{state,name,portrait}){
 if(effect?.type!=='physicalHit'||effect.physicalAnimation!=='on'||!Number.isInteger(effect.physicalAnimationSeed)||effect.physicalAnimationSeed<0||effect.physicalAnimationSeed>0xffffffff)throw new TypeError('Verified animated physical hit required');
 function unit(prefix,before,maximum){
  const slotIndex=effect[prefix+'Slot'],definitionIndex=effect[prefix+'DefinitionIndex'],classIndex=effect[prefix+'ClassIndex'],pos=effect[prefix+'Position'],terrainId=effect[prefix+'TerrainId'];
  if(!Number.isInteger(slotIndex)||slotIndex<0||slotIndex>44||!Number.isInteger(definitionIndex)||definitionIndex<0||definitionIndex>511||!Number.isInteger(classIndex)||classIndex<0||classIndex>42||!pos||!Number.isInteger(pos.x)||!Number.isInteger(pos.y)||!Number.isInteger(terrainId)||!Number.isInteger(before)||!Number.isInteger(maximum)||before<0||maximum<before||maximum<1)throw new RangeError('Missing source-issued physical portrait/formation facts');
  const row=state.units[slotIndex],live=row?.definitionIndex===definitionIndex?row:null;
  return Object.freeze({slotIndex,definitionIndex,classIndex,terrainId,position:Object.freeze({x:pos.x,y:pos.y}),troops:before,maximumTroops:maximum,name:name(live,definitionIndex),portraitSrc:portrait(definitionIndex)||null});
 }
 const attacker=unit('attacker',effect.attackerBeforeTroops,effect.attackerMaximumTroops);
 const defender=unit('defender',effect.beforeTroops,effect.defenderMaximumTroops);
 if(!Number.isInteger(effect.afterTroops)||effect.afterTroops<0||effect.afterTroops>defender.troops)throw new RangeError('Unreviewed physical HP receipt');
 return Object.freeze({attacker,defender,afterTroops:effect.afterTroops,critical:effect.critical===true,missed:effect.missed===true,animationSeed:effect.physicalAnimationSeed,kind:effect.kind});
}
export function normalizeNativeScreenStrategy(effect,{state,name,portrait}){
 if(!['strategyHit','troopHealing','strategyPointHealing','strategyStatus','statusCleansed','itemConsumed'].includes(effect?.type)||effect.strategyAnimation!=='on'||effect.strategyAnimationRoute!=='full'||!Number.isInteger(effect.strategyAnimationSeed)||effect.strategyAnimationSeed<0||effect.strategyAnimationSeed>0xffffffff||!effect.presentation)throw new TypeError('Verified screen strategy receipt required');
 function unit(raw){
  if(!raw||!Number.isInteger(raw.slotIndex)||!Number.isInteger(raw.definitionIndex)||!Number.isInteger(raw.classIndex)||!raw.position||!Number.isInteger(raw.terrainId)||!Number.isInteger(raw.troops)||!Number.isInteger(raw.maximumTroops)||raw.troops<0||raw.maximumTroops<raw.troops)throw new RangeError('Incomplete original strategy receipt');
  const row=state.units[raw.slotIndex],live=row?.definitionIndex===raw.definitionIndex?row:null;
  return Object.freeze({...raw,position:Object.freeze({...raw.position}),name:name(live,raw.definitionIndex),portraitSrc:portrait(raw.definitionIndex)||null});
 }
 const {actor,target,targets}=effect.presentation,attacker=unit(actor),defender=unit(target);
 return Object.freeze({attacker,defender,targets:Object.freeze(targets.map(unit)),strategyIndex:effect.strategyIndex,afterTroops:effect.afterTroops??defender.troops,critical:false,missed:effect.hit===false||effect.success===false,animationSeed:effect.strategyAnimationSeed,expectedDraws:effect.strategyAnimationDraws});
}
const related=new Set(['strategyHit','troopHealing','strategyPointHealing','strategyStatus','statusCleansed','itemConsumed','physicalHit','physicalStatus','extraStrikeCheck','counterCheck','experienceChange','levelUp','deathCandidate']);
export function nativePhysicalExchangePrefix(effect){
 const id=effect?.id;
 return typeof id==='string'&&/^[0-9]+:[0-9]+$/.test(id)?id.split(':')[0]:null;
}
export function isNativePhysicalExchangeEffect(effect,prefix){
 return typeof prefix==='string'&&nativePhysicalExchangePrefix(effect)===prefix&&related.has(effect?.type);
}
export function cancelNativePhysicalOverlay(doc){
 const token=activeByDocument.get(doc);if(!token)return;
 activeByDocument.delete(doc);token.controller?.abort();token.overlay.remove();token.style.remove();
 token.win.clearInterval(token.timer);doc.removeEventListener('visibilitychange',token.invalidate);
}
export async function playNativePhysicalOverlay({document:doc,effect,scope,state,name,portrait,cue}){
 if(!scope.isCurrent()||doc.hidden)return false;
 const strategy=effect.strategyAnimation==='on'&&effect.strategyAnimationRoute==='full';const event=(strategy?normalizeNativeScreenStrategy:normalizeNativePhysicalEffect)(effect,{state,name,portrait}),prefix=nativePhysicalExchangePrefix(effect);
 let token=activeByDocument.get(doc);
 if(token&&(!token.retained||!token.valid()||token.prefix!==prefix)){cancelNativePhysicalOverlay(doc);token=null;}
 if(token&&strategy&&token.strategyPlayed===effect.strategyAnimationSeed&&token.strategyIndex===effect.strategyIndex)return true;
 if(!token){
  const overlay=doc.createElement('section');overlay.className='native-physical-animation';overlay.setAttribute('aria-label','原作戰鬥動畫');overlay.setAttribute('role','status');
  Object.assign(overlay.style,{position:'fixed',inset:'0',zIndex:'2500',background:'rgba(20,16,12,.72)',display:'grid',placeItems:'center',touchAction:'none',overscrollBehavior:'none'});
  const canvas=doc.createElement('canvas');canvas.width=240;canvas.height=160;canvas.setAttribute('aria-label','戰鬥畫面');canvas.setAttribute('role','img');
  Object.assign(canvas.style,{display:'block',width:'min(96vw, 720px, 138dvh)',height:'auto',maxHeight:'92dvh',aspectRatio:'3/2',imageRendering:'pixelated',background:'#16110a',border:'2px solid #ceab59',boxShadow:'0 4px 24px #000'});
  const style=doc.createElement('style');
  // While retaining the physical scene between exact receipts, the original
  // shared notice widget remains available above it. No receipt is skipped.
  style.textContent='body:has(.native-physical-animation[data-retained]) #game-scene:not([hidden]){z-index:2501!important}';
  overlay.append(canvas);overlay.addEventListener('pointerdown',ev=>{ev.preventDefault();ev.stopPropagation()});
  overlay.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation()});
  const win=doc.defaultView;
  token={overlay,canvas,style,win,prefix,retained:false,controller:null,valid:()=>false};
  token.invalidate=()=>{if(!token.valid()||doc.hidden)cancelNativePhysicalOverlay(doc)};
  activeByDocument.set(doc,token);
  token.timer=win.setInterval(token.invalidate,32);
  doc.addEventListener('visibilitychange',token.invalidate);
 }
 token.controller?.abort();
 const controller=new AbortController;
 token.controller=controller;token.retained=false;delete token.overlay.dataset.retained;
 const live=()=>activeByDocument.get(doc)===token&&token.controller===controller&&scope.isCurrent()&&!doc.hidden;
 token.valid=live;
 let retain=false;
 try{
  const prepareScene=strategy?(await import('../assets/native-battle/strategy-renderer.mjs?v=0.73.257-native-animation')).prepareScreenStrategyScene:(await import('../assets/native-battle/physical-renderer.mjs?v=0.73.257-native-animation')).preparePhysicalScene;
  if(!live())return false;
  const scene=await prepareScene(event);
  if(!live())return false;
  if(!token.overlay.isConnected){doc.head.append(token.style);doc.body.append(token.overlay);}
  const result=await scene.play(token.canvas,{signal:controller.signal,sfx:id=>{if(live())cue(id)},onFrame:()=>token.invalidate()});
  if(result!==true||!live())return false;
  retain=!!prefix&&typeof scope.isExchangeCurrent==='function'&&state.pendingEffects.slice(1).some(next=>isNativePhysicalExchangeEffect(next,prefix));
  if(retain){
   if(strategy){token.strategyPlayed=effect.strategyAnimationSeed;token.strategyIndex=effect.strategyIndex;}
   token.retained=true;token.overlay.dataset.retained='1';
   token.valid=()=>activeByDocument.get(doc)===token&&scope.isExchangeCurrent(prefix)&&!doc.hidden;
  }
  return true;
 }finally{
  if(activeByDocument.get(doc)===token&&token.controller===controller&&!retain)cancelNativePhysicalOverlay(doc);
 }
}
