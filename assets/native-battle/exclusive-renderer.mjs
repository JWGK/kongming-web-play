import {loadNativeAsset} from './native-image-loader.mjs?v=0.73.257-native-animation';
/** Original exclusive field effects, isolated visual playback (no gameplay writes).
 * Source clock/scroll/audio traced from GBA 1F630,202A0,1F4AC,1F758,1F918.
 * Native dynamic map layer stays behind transparent canvas. Position only the
 * selected strike; don't replay a prerecorded scene or HP outcome.
 */
import {FRAME_HZ} from './physical-renderer.mjs?v=0.73.257-native-animation';
const BASE=new URL('./exclusive/',import.meta.url);
const paths=Object.freeze({20:['thunderPrelude','thunderStrike'],21:['thunderPrelude','thunderStrike'],22:['thunderPrelude'],42:['speed','speedStatus'],54:['dragon'],55:['phoenix']});
const jsonCache=new Map(),imageCache=new Map();
const loadJSON=p=>{if(!jsonCache.has(p))jsonCache.set(p,fetch(new URL(p,BASE)).then(r=>{if(!r.ok)throw Error('Native strategy config missing: '+p);return r.json();}));return jsonCache.get(p);};
const loadImg=p=>loadNativeAsset('exclusive/'+p);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const seedStep=s=>(Math.imul(s,0x41c64e6d)+0x3039)>>>0;
export function compileExclusiveFieldTimeline(event,parts,assets){
 if(!paths[event.strategyIndex])throw Error('Not a native exclusive strategy');
 let rng=event.animationSeed;
 if(!Number.isInteger(rng)||rng<0||rng>0xffffffff)throw Error('Native visual seed required');
 const draw=bound=>{rng=seedStep(rng);return ((rng>>>16)&32767)%bound;};
 const frames=[],cues={};let advanced=0;
 for(const part of paths[event.strategyIndex]){
  const [drawCount,ticks,events]=parts[part];let j=0,dim=0,fx=[],layer=[{path:null,x:0,y:0,visible:true,priority:0,alpha:1},{path:null,x:0,y:0,visible:true,priority:1,alpha:1}],fade=null;
  if(part==='phoenix')for(let i=0;i<30;i++)draw(32768);
  for(let t=0;t<ticks;t++){
   if(fade){const growth=clamp((t-fade.start)/(fade.duration||1),0,1);for(let i=0;i<2;i++)if(fade.mask&(1<<i))layer[i].alpha=fade.down?1-growth:growth;}
   while(j<events.length&&events[j][0]===t){
    const [,kind,...v]=events[j++];
    if(kind==='sfx'){(cues[frames.length]??=[]).push(v[0]);}
    else if(kind==='bg'){if(!assets[v[1]])throw Error('Missing verified native bg map '+v[1]);layer[v[0]].path=assets[v[1]];layer[v[0]].visible=true;}
    else if(kind==='effect'){
     const [desc,positions]=v;if(!assets[desc])throw Error('Missing strategy effect '+desc);
     fx=positions.map(([x,y])=>({path:assets[desc],x:x*8+(event.targetScreenX??80)-80,y:y*8+(event.targetScreenY??80)-80}));
    }else if(kind==='control'){
     const [op,a,b,c]=v;
     if(op==='0xa38c'){layer[a].x=b;layer[a].y=c;}
     else if(op==='0xa364')layer[a].priority=b;
     else if(op==='0xa32c')layer[a].visible=!!b;
     else if(op==='0xa504'||op==='0xa490'){
      fade={mask:a,start:t,down:op==='0xa490',duration:Math.ceil(c/Math.max(1,b))};
      for(let i=0;i<2;i++)if(a&(1<<i))layer[i].alpha=fade.down?1:0;
     }else if(op==='0x1ec7c')dim=.36;
     else if(op==='0x1eca0')dim=0;
     else if(op==='0xa030'||op==='0xa464'){layer.forEach(l=>l.visible=false);fx=[];dim=0;}
     else if(op==='0x8aec')fx=[];
    }
   }
   if(part==='dragon'){
    // Native 1F874–1F89A: scroll fire with bound4, advance two independent unit-shake draws.
    layer[1].x=draw(4)*8;draw(4);draw(4);
   }else if(part==='phoenix'&&t>=94){
    // Native 1F9F6..1FA18: four bound2 unit-shake draws, then two bound4 dragon-layer jitters.
    for(let i=0;i<4;i++)draw(2);layer[0].x=244+draw(4);layer[0].y=256+draw(4);
   }
   frames.push({part,dim,layers:layer.map(l=>({...l})),effects:fx.map(e=>({...e}))});
  }
  if(part!=='dragon'&&part!=='phoenix')for(let i=0;i<drawCount;i++)draw(32768);
  advanced+=drawCount;
 }
 return {frames,cues,rngAdvancesVisual:advanced,visualSeedAfter:rng};
}
export async function prepareExclusiveFieldScene(event){
 const assets=await loadJSON('assets.json');const path=paths[event.strategyIndex];if(!path)throw Error('Not native exclusive');
 const parts=Object.fromEntries(await Promise.all(path.map(async k=>[k,await loadJSON(k+'.json')])));
 const plan=compileExclusiveFieldTimeline(event,parts,assets);
 const refs=new Set();for(const f of plan.frames){for(const l of f.layers)if(l.path)refs.add(l.path);for(const fx of f.effects)refs.add(fx.path);}
 const images=new Map(await Promise.all([...refs].map(async x=>[x,await loadImg(x)])));
 function paint(canvas,index,backdrop=null){
  if(canvas.width!==240||canvas.height!==160){canvas.width=240;canvas.height=160;}
  const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.clearRect(0,0,240,160);if(backdrop)c.drawImage(backdrop,0,0,240,160);
  const f=plan.frames[Math.min(plan.frames.length-1,Math.max(0,index))];
  if(f.dim){c.fillStyle='rgba(0,0,0,'+f.dim+')';c.fillRect(0,0,240,160);}
  for(const l of f.layers.slice().sort((a,b)=>b.priority-a.priority))if(l.visible&&l.path&&l.alpha>0){
   const img=images.get(l.path),x=((l.x%256)+256)%256,y=((l.y%256)+256)%256;c.save();c.globalAlpha=l.alpha;for(const dx of [-x,256-x])for(const dy of [-y,256-y])c.drawImage(img,dx,dy);c.restore();
  }
  for(const fx of f.effects)c.drawImage(images.get(fx.path),fx.x,fx.y);
  return f;
 }
 async function play(canvas,{signal,sfx,backdrop,normalSpeed=1}={}){
  let last=-1;let began=performance.now();
  return new Promise(resolve=>{function tick(now){if(signal?.aborted){resolve(false);return;}const i=Math.min(plan.frames.length-1,Math.floor((now-began)*FRAME_HZ*normalSpeed/1000));if(i!==last){paint(canvas,i,backdrop);for(let j=last+1;j<=i;j++)for(const q of plan.cues[j]??[])sfx?.(q);last=i;}if(i===plan.frames.length-1)resolve(true);else requestAnimationFrame(tick);}requestAnimationFrame(tick);});
 }
 return Object.freeze({plan,paint,play,images});
}
