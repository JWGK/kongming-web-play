// Source renderer layer capture registry. A provider is installed only by the
// actual agt renderer; never infer an actor mask from a flattened map image.
const providers=new WeakMap();
export function registerNativeFieldLayers(canvas,capture){providers.set(canvas,{capture});}
export function aliasNativeFieldLayers(destination,source){if(destination!==source)providers.set(destination,{source});}
export function unregisterNativeFieldLayers(canvas,capture){const p=providers.get(canvas);if(p?.capture===capture)providers.delete(canvas);}
export function captureNativeFieldLayers(canvas,options){
 const seen=new Set();let p=providers.get(canvas);
 while(p?.source){if(seen.has(p.source))return null;seen.add(p.source);p=providers.get(p.source);}
 return p?.capture?.(options)??null;
}
// Build only <=2*n+1 visible layers. Unmodified units are grouped by their
// original draw order around target sprites. This preserves overlap/occlusion.
export function createNativeFieldLayerCapture(document,{originX,originY,targetSlots=[],beforeUnits=[]}){
 if(!Number.isInteger(originX)||!Number.isInteger(originY)||!Array.isArray(targetSlots))throw new TypeError('Native field layer viewport required');
 const targets=new Set(targetSlots),before=new Map(beforeUnits.map(u=>[u.slotIndex,u]));
 const layers=[];let current=null;
 function layer(targetSlot=null){
  const image=document.createElement('canvas');image.width=240;image.height=160;
  const ctx=image.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.translate(-originX,-originY);
  const value={image,ctx,targetSlot};layers.push(value);current=value;return value;
 }
 layer(null);
 const base=current.ctx;
 function plain(){return current?.targetSlot===null?current:layer(null);}
 return{
  base,
  unit(slot){if(targets.has(slot)){const l=layer(slot);return l;}return plain();},
  before(slot){return before.get(slot)??null;},
  alternate(targetLayer){const old=current;const l=layer(null);layers.pop();current=old;targetLayer.afterImage=l.image;return l.ctx;},
  top(){return plain().ctx;},
  result(){
   function trim(image){const c=image.getContext('2d'),a=c.getImageData(0,0,240,160).data;let x0=240,y0=160,x1=-1,y1=-1;
    for(let y=0;y<160;y++)for(let x=0;x<240;x++)if(a[(y*240+x)*4+3]){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
    const out=document.createElement('canvas');out.width=Math.max(1,x1-x0+1);out.height=Math.max(1,y1-y0+1);
    if(x1>=0)out.getContext('2d').drawImage(image,x0,y0,out.width,out.height,0,0,out.width,out.height);else{x0=0;y0=0;}return {image:out,x:x0,y:y0};
   }
   return {width:240,height:160,layers:layers.map(({ctx,...l})=>{
    if(l.targetSlot===null)return {...l,x:0,y:0};
    const a=trim(l.image),alt=l.afterImage?trim(l.afterImage):null;
    return {...l,...a,...(alt?{afterImage:alt.image,afterX:alt.x,afterY:alt.y}:{})};
   })};
  }
 };
}
