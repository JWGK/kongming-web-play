import {loadNativeAsset} from './native-image-loader.mjs?v=0.73.257-native-animation';
/**
 * Native field strategy player. Coordinates are original 240×160 viewport pixels,
 * provided by live map projection; no map data or gameplay RNG is mutated.
 * Native redraw ordinal is modeled as a virtual presentation tick; real hardware
 * may elide wait when camera base is unchanged. Native effect traces remain tested
 * separately from browser render and ordinary action rules.
 */
import {nativePalettePhase,makeNativePaletteImageCache} from './native-field-palette.mjs?v=0.73.257-native-animation';
import {FRAME_HZ} from './physical-renderer.mjs?v=0.73.257-native-animation';
import {nativeStrategyParticles,nativeAreaElements,nativeMapSupportParticles} from './strategy/dynamic-particles.mjs?v=0.73.257-native-animation';
const BASE=new URL('./',import.meta.url), STRATEGY=new URL('./strategy/',BASE);
const cache=new Map(),imageCache=new Map();
const load=p=>{if(!cache.has(p))cache.set(p,fetch(new URL(p,STRATEGY)).then(r=>{if(!r.ok)throw Error('Native field asset missing '+p);return r.json();}).catch(e=>{cache.delete(p);throw e;}));return cache.get(p);};
const loadImg=p=>loadNativeAsset(p);
const areaIDs=new Set([3,4,5,9,10,11,15,16,17,19]);
const signed16=v=>(v<<16)>>16;
const step=s=>(Math.imul(s,0x41c64e6d)+0x3039)>>>0;
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
function particlePath(v,particles){const [, ,slot,x,y,typ,code,flags,order,palette]=v;const key=typ+':'+code+':'+palette;const exact=particles[key],a=exact??particles[(typ&0xf0)+':'+code+':'+palette];if(!a)return null;return {slot,path:a.path,x,y,flip:!exact&&!!(typ&4),flipY:!exact&&!!(typ&8),priority:flags&3,order,paletteBank:(flags>>2)&15,paletteOffset:palette};}
export function compileFieldEvents(trace,assets,particles,backgrounds,{introTicks=0}={}){
 const events=trace.events??trace,frames=[],cues={},liveSprites=new Map(),paletteTransitions=new Map(),actorTransitions=new Map(),actorVariants=new Map(),layer=[{path:null,x:0,y:0,visible:true,priority:0,alpha:1},{path:null,x:0,y:0,visible:true,priority:1,alpha:1}];
 let lastTick=-1,redrawOffset=0,lastRedraw=-1,effects=[],fade=null,scrollX=0,scrollY=0,flip=false,dim=0,cam=[0,0],lastFrame=null,currentActor=null;
 function snapshot(t){if(fade){const n=clamp((t-fade.start)/fade.duration,0,1);for(let i=0;i<2;i++)if(fade.mask&(1<<i))layer[i].alpha=fade.down?1-n:n;}
  return {dim,actorPalettes:Object.fromEntries([...actorTransitions].map(([slot,q])=>[slot,{callback:q.callback,phase:nativePalettePhase(q,t)}])),actorVariants:Object.fromEntries(actorVariants),layers:layer.map(x=>({...x})),particles:[...liveSprites.values()].sort((a,b)=>b.priority-a.priority||b.order-a.order).map(x=>{const q=paletteTransitions.get(x.paletteBank);return {...x,paletteTransition:q&&q.source===x.paletteOffset?{callback:q.callback,phase:nativePalettePhase(q,t)}:null};}),effects:effects.map(x=>({...x,x:x.x-scrollX,y:x.y-scrollY})),camera:[...cam]};
 }
 const schedule=[];
 for(const e of events){const raw=e[0];
  // 406d4 source viewport redraws without an explicit 93c4 can span hardware frames.
  // Preserve their order and give each same-source-tick redraw a visible virtual tick.
  if(e[1]==='backgroundControl'&&e[2]==='0x406d4'){if(raw===lastRedraw)redrawOffset++;lastRedraw=raw;}
  schedule.push([raw+redrawOffset+introTicks,...e.slice(1)]);
 }
 let j=0;const total=Math.max(introTicks+redrawOffset+(trace.t??0),...schedule.map(e=>e[0]))+1;
 for(let t=0;t<total;t++){
  let added=false;
  while(j<schedule.length&&schedule[j][0]<=t){const e=schedule[j++],kind=e[1];
   if(kind==='sfx')(cues[t]??=[]).push(e[2]);
   else if(kind==='sprite'){const p=particlePath(e,particles);if(p)liveSprites.set(p.slot,p);}
   else if(kind==='hideSprite')liveSprites.delete(e[2]);
   else if(kind==='palette')paletteTransitions.delete(e[2]);
   else if(kind==='targetActorPalette'){const slot=e[3];if(Number.isInteger(slot)){if(e[2]==='transition'){currentActor=slot;if(e[4]==='after')actorVariants.set(slot,'after');}else{actorTransitions.delete(slot);currentActor=null;}}}
   else if(kind==='paletteTransition'){const [bank,source,callback,steps]=e[3];if(bank===11){if(!Number.isInteger(steps)||steps!==32)throw Error('Unknown native palette transition timing');paletteTransitions.set(bank,{start:t,source:source-0x08000000,callback,steps,descending:e[2]==='0x8218'});}else if(bank===10&&currentActor!==null){actorTransitions.set(currentActor,{start:t,callback,steps,descending:e[2]==='0x8218'});}}
   else if(kind==='fieldEffect'||kind==='effect'){
    const a=assets[e[2]];if(!a)throw Error('Missing native field descriptor '+e[2]);if(!added){effects=[];added=true;}
    for(const [x,y] of e[3])effects.push({path:a.path,x:8*(x+a.x),y:8*(y+a.y),flip});
   }else if(kind==='backgroundMap'){
    const a=backgrounds[e[3]];if(!a)throw Error('Missing native field map '+e[3]);layer[e[2]].path=a.path;layer[e[2]].visible=true;
   }else if(kind==='control'||kind==='backgroundControl'){
    const op=e[2],args=e[3]??[],[a,b,c]=Array.isArray(args)?args:[];
    if(op==='0xa38c'){if(layer[a]){layer[a].x=signed16(b);layer[a].y=signed16(c);}}
    else if(op==='0xa364'){if(layer[a])layer[a].priority=b;}
    else if(op==='0xa32c'){if(layer[a])layer[a].visible=!!b;}
    else if(op==='0xa504'||op==='0xa490'){fade={start:t,mask:a,down:op==='0xa490',duration:Math.max(1,Math.ceil(c/Math.max(1,b)))};for(let i=0;i<2;i++)if(a&(1<<i))layer[i].alpha=fade.down?1:0;}
    else if(op==='0xa030'||op==='0xa464'){layer.forEach(l=>l.visible=false);effects=[];}
    else if(op==='0x1ec7c')dim=.36;else if(op==='0x1eca0')dim=0;
    else if(op==='0x8400'){cam=[signed16(a)/16,signed16(b)/16];}
    else if(op==='0xced4'){scrollX=signed16(b);scrollY=signed16(c);}
    else if(op==='0xc7d8'){flip=!!b;effects=[];}
    else if(['0xc76c','0x8aec','0xc958'].includes(op))effects=[];
   }
  }
  lastFrame=snapshot(t);frames.push(lastFrame);
 }
 // Explicitly restore source map presentation after the final action.
 frames.push({dim:0,actorPalettes:{},actorVariants:Object.fromEntries(actorVariants),layers:[],particles:[],effects:[],camera:[0,0]});
 return {frames,cues};
}
export async function prepareFieldStrategyScene(event){
 const sid=event.strategyIndex,targets=event.targetsPixel??[];
 if(!Number.isInteger(event.animationSeed)||event.animationSeed<0||event.animationSeed>0xffffffff||targets.some(p=>p.length!==2||!p.every(Number.isFinite)))throw Error('Native field animation requires an explicit visual seed and target coordinates');
 const [assets,particles,backgrounds]=await Promise.all([load('manifest.json'),load('particles.json'),load('bgparticles.json')]);
 let plan,draws=0,seed=event.animationSeed;
 if(areaIDs.has(sid)){
  const n=event.nativeTargetCount??targets.length;if(n<1||n>5)throw Error('Native area target count required');
  const source=(await load('dynamic-field-'+sid+'.json'))[n];if(!source)throw Error('Missing field target variant');
  const generated=[5,11,17,19].includes(sid)?nativeStrategyParticles(sid,seed,source,event.orientation??1,targets):nativeAreaElements(sid,seed,{[n]:source},targets);
  draws=generated.draws;seed=generated.seed;plan=compileFieldEvents({...source,events:generated.events},assets,particles,backgrounds);
 }else{
  // Source caller provides exact map-support recipe, affected targets and intro
  // rather than infer animation kind from the final damage/healing receipt.
  if(!event.supportKind||!Array.isArray(event.supportTargets))throw Error('Native map support path not reviewed');
  const intro=event.introDraws??0;for(let i=0;i<intro;i++)seed=step(seed);draws+=intro;
  const source=await load('map-support-'+event.supportKind.replace(':','-')+'.json');
  const joined=[];const postName=event.supportKind==='promotion:0'?'promotionPost:0':['cleanse:0','protection:0'].includes(event.supportKind)?'unitFlash:0':null;
  const post=postName?await load('map-support-'+postName.replace(':','-')+'.json'):null;
  for(const [index,p] of event.supportTargets.entries()){
   const slot=event.supportSlotIds?.[index];
   const generated=nativeMapSupportParticles(seed,source,p);seed=generated.seed;draws+=generated.draws;joined.push({generated,slot,duration:source.t,variant:'before'});
   if(post){const generated=nativeMapSupportParticles(seed,post,p);seed=generated.seed;draws+=generated.draws;joined.push({generated,slot,duration:post.t,variant:postName==='promotionPost:0'?'after':'before'});}
  }
  // Native caller runs one target map effect at a time. Actor flashes have
  // explicit target identity and require source renderer layer capture.
  let offset=0,ev=[];for(const g of joined){for(const e of g.generated.events)ev.push(e[1]==='targetActorPalette'?[e[0]+offset,e[1],e[2],g.slot,g.variant]:[e[0]+offset,...e.slice(1)]);offset+=g.duration;}
  plan=compileFieldEvents({events:ev,t:offset},assets,particles,backgrounds,{introTicks:intro});
 }
 if(event.expectedDraws!==undefined&&event.expectedDraws!==draws)throw Error('Native field visual draw mismatch '+draws+' vs '+event.expectedDraws);
 const refs=new Set();for(const f of plan.frames){for(const l of f.layers)if(l.path)refs.add(l.path);for(const p of [...f.particles,...f.effects])refs.add(p.path);}
 const paletteImage=makeNativePaletteImageCache(()=>document.createElement('canvas'));
 const images=new Map(await Promise.all([...refs].map(async p=>[p,await loadImg(p)])));
 function paint(canvas,index,backdrop=null,fieldLayers=null){
  if(canvas.width!==240||canvas.height!==160){canvas.width=240;canvas.height=160;}
  const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.clearRect(0,0,240,160);
  const f=plan.frames[Math.max(0,Math.min(plan.frames.length-1,index))];
  if(fieldLayers?.layers){for(const l of fieldLayers.layers){const after=f.actorVariants?.[l.targetSlot]==='after',src=after&&l.afterImage?l.afterImage:l.image;const tint=l.targetSlot===null?null:f.actorPalettes?.[l.targetSlot];const x=after&&l.afterImage?l.afterX:l.x,y=after&&l.afterImage?l.afterY:l.y;c.drawImage(paletteImage(src,tint),(x??0)+f.camera[0],(y??0)+f.camera[1]);}}else if(backdrop)c.drawImage(backdrop,f.camera[0],f.camera[1],240,160);
  if(f.dim){c.fillStyle='rgba(0,0,0,'+f.dim+')';c.fillRect(0,0,240,160);}
  for(const l of f.layers.slice().sort((a,b)=>b.priority-a.priority))if(l.visible&&l.path&&l.alpha>0){const img=images.get(l.path);const w=img.width,h=img.height,x=((l.x%w)+w)%w,y=((l.y%h)+h)%h;c.save();c.globalAlpha=l.alpha;for(const dx of [-x,w-x])for(const dy of [-y,h-y])c.drawImage(img,dx,dy);c.restore();}
  for(const p of [...f.effects,...f.particles]){const img=paletteImage(images.get(p.path),p.paletteTransition);c.save();c.translate(p.x+(p.flip?img.width:0),p.y+(p.flipY?img.height:0));c.scale(p.flip?-1:1,p.flipY?-1:1);c.drawImage(img,0,0);c.restore();}
  return f;
 }
 async function play(canvas,{signal,sfx,backdrop,fieldLayers,normalSpeed=1}={}){let last=-1;const start=performance.now();return new Promise(resolve=>{function tick(now){if(signal?.aborted){resolve(false);return;}const i=Math.min(plan.frames.length-1,Math.floor((now-start)*FRAME_HZ*normalSpeed/1000));if(i!==last){paint(canvas,i,backdrop,fieldLayers);for(let j=last+1;j<=i;j++)for(const q of plan.cues[j]??[])sfx?.(q);last=i;}if(i===plan.frames.length-1)resolve(true);else requestAnimationFrame(tick);}requestAnimationFrame(tick);});}
 return Object.freeze({plan:{...plan,rngAdvancesVisual:draws,visualSeedAfter:seed},images,paint,play});
}
