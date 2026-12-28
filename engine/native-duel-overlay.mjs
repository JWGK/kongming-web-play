import {compositeNativeDuelBackground} from '../assets/native-battle/duel/duel-background.mjs?v=0.73.257-native-animation';
import {prepareDuelScene,frameDuelScene} from '../assets/native-battle/duel/general-duel.mjs?v=0.73.257-native-animation';
const artRoot=new URL('../assets/native-battle/duel/',import.meta.url);
const activeByDocument=new WeakMap();
export function cancelNativeDuelOverlay(doc){
 const token=activeByDocument.get(doc);if(!token)return;
 token.cancel();
}
function loadImage(win,path){
 return new Promise((resolve,reject)=>{
  const image=new win.Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('Missing native duel art '+path));image.src=new URL(path,artRoot).href;
 });
}
export async function playNativeDuelOverlay({document:doc,effect,scope,state,cue,bgm,showDialogue,normalSpeed=1}){
 if(effect?.type!=='duel_started'||effect.duelAnimation!=='on'||!scope.isCurrent()||doc.hidden)return false;
 const scene=prepareDuelScene({cue:effect.duelSourceParams[2],participants:effect.duelAnimationParticipants,sourceParams:effect.duelSourceParams,resultLineAHeld:effect.duelResultLineAHeld,previousBgm:state.currentBgmId,enabled:true,dynamic:effect.dynamicFreeDuel===true});
 if(scene.drawPlan.advance!==effect.duelAnimationDraws)throw new RangeError('Duel RNG receipt does not match native storyboard');
 cancelNativeDuelOverlay(doc);
 const win=doc.defaultView;
 const overlay=doc.createElement('section');overlay.setAttribute('aria-label','原作單挑動畫');overlay.setAttribute('role','status');overlay.className='native-duel-animation';
 Object.assign(overlay.style,{position:'fixed',inset:'0',zIndex:'2500',background:'rgba(20,16,12,.72)',display:'grid',placeItems:'center',touchAction:'none',overscrollBehavior:'none'});
 const canvas=doc.createElement('canvas');canvas.width=240;canvas.height=160;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','單挑畫面');
 Object.assign(canvas.style,{display:'block',width:'min(96vw,720px,138dvh)',height:'auto',maxHeight:'92dvh',aspectRatio:'3/2',imageRendering:'pixelated',background:'#16110a',border:'2px solid #ceab59',boxShadow:'0 4px 24px #000'});
 const style=doc.createElement('style');style.textContent='body:has(.native-duel-animation) #game-scene:not([hidden]){z-index:2501!important}';
 overlay.append(canvas);for(const name of ['pointerdown','click'])overlay.addEventListener(name,e=>{e.preventDefault();e.stopPropagation()});
 const context=canvas.getContext('2d');context.imageSmoothingEnabled=false;
 let closed=false,raf=null,timer=null,finish=null,previousRestored=false,bgmChanged=false;
 const token={cancel:()=>close(false)};
 const current=()=>!closed&&scope.isCurrent()&&!doc.hidden&&activeByDocument.get(doc)===token;
 function restore(){if(bgmChanged&&!previousRestored){previousRestored=true;if(Number.isInteger(scene.previousBgm))bgm?.(scene.previousBgm)}}
 function close(ok){if(closed)return;closed=true;if(activeByDocument.get(doc)===token)activeByDocument.delete(doc);if(raf!==null)win.cancelAnimationFrame(raf);if(timer!==null)win.clearInterval(timer);doc.removeEventListener('visibilitychange',invalidate);overlay.remove();style.remove();restore();finish?.(ok)}
 function invalidate(){if(!current())close(false)}
 activeByDocument.set(doc,token);doc.addEventListener('visibilitychange',invalidate);timer=win.setInterval(invalidate,32);
 try{
  const {localizeNativeDuelDialogue}=await import('../assets/native-battle/duel/duel-dialogue-zh-hant.mjs?v=0.73.257-native-animation');
  const lines=scene.dialogues.map(localizeNativeDuelDialogue);
  const pathLines=new Map();for(const d of lines){const r=pathLines.get(d.tick)??[];r.push(d);pathLines.set(d.tick,r)}
  const paths=new Set();
  for(const row of scene.timeline){const f=frameDuelScene(scene,row[0]);paths.add(f.basePath);if(f.overlayEnabled)paths.add(f.overlayPath);for(const a of f.sprites)paths.add(a.path)}
  const images=new Map(await Promise.all([...paths].map(async p=>[p,await loadImage(win,p)])));
  // Decode just the source BG planes; no scene-specific screenshots.
  const plane=new Map();
  for(const [path,im] of images)if(path.includes('duel-base')||path.includes('duel-overlay-')){
   const buf=doc.createElement('canvas');buf.width=im.naturalWidth;buf.height=im.naturalHeight;const c=buf.getContext('2d',{willReadFrequently:true});c.drawImage(im,0,0);plane.set(path,c.getImageData(0,0,buf.width,buf.height));
  }
  let cachedBackground=null,cachedKey=null;

  if(!current()){close(false);return false}
  doc.head.append(style);doc.body.append(overlay);
  return await new Promise((resolve,reject)=>{
   finish=resolve;let start=null,last=-1;
   function render(t){const f=frameDuelScene(scene,t),base=plane.get(f.basePath),over=f.overlayEnabled?plane.get(f.overlayPath):null;
    const key=[f.baseScroll,f.overlayPath,f.overlayX,f.overlayY,f.overlayEnabled,f.blendA,f.blendB].join(':');
    if(key!==cachedKey){const data=compositeNativeDuelBackground(base,over,f);cachedBackground=new win.ImageData(data.data,data.width,data.height);cachedKey=key;}
    context.putImageData(cachedBackground,0,0);
    for(const a of f.sprites){const im=images.get(a.path);if(!im)throw new RangeError('Missing prepared source duel sprite');context.save();context.translate(a.x+(a.flip?a.width:0),a.y);context.scale(a.flip?-1:1,1);context.drawImage(im,a.sourceX,0,a.width,a.height,0,0,a.width,a.height);context.restore()}
    if(f.flash){context.fillStyle='rgba(255,255,255,.6)';context.fillRect(0,0,240,160)}
   }
   async function frame(now){
    try{if(!current()){close(false);return}
    if(start===null)start=now;
    let tick=Math.min(scene.frameCount,Math.floor((now-start)*16777216/280896*normalSpeed/1000));
    // Pause at the first source dialogue crossed by this render frame, even
    // if a slow browser skipped several native ticks. Dialogue timing is not RNG.
    if(showDialogue)for(const t of pathLines.keys())if(t>last&&t<=tick){tick=t;break;}
    // Dispatch every source cue even on a slow mobile animation frame.
    for(let t=last+1;t<=tick;t++){
     const f=frameDuelScene(scene,t);for(const id of f.soundEvents)cue?.(id);
     if(f.bgm===8&&!bgmChanged){bgmChanged=true;bgm?.(8)}else if(f.bgm===scene.previousBgm&&bgmChanged)restore();
    }
    last=tick;render(tick);
    if(showDialogue&&pathLines.has(tick)){
     const sourceRows=pathLines.get(tick);pathLines.delete(tick);const accepted=await showDialogue(sourceRows);
     if(accepted!==true||!current()){close(false);return}
     start=win.performance.now()-tick*280896/16777216*1000/normalSpeed;
    }
    if(tick===scene.frameCount){close(true);return}
    raf=win.requestAnimationFrame(frame);
    }catch(error){finish=null;close(false);reject(error)}
   }
   raf=win.requestAnimationFrame(frame);
  });
 }finally{close(false)}
}
