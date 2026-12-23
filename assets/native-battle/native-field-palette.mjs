// Native GBA OBJ palette transforms (ROM 1d08,1d8c,1e10). Source palettes
// are original BGR555; extracted PNG channels are floor(value*255/31).
// Transform original 5-bit values, not CSS brightness or map-wide tint.
const promotionCycle=Object.freeze([0x83ff,0x7fe0,0xfe80,0xd823,0x7180,0xe3e0,0xc7a0,0x2781,0x93ca,0x6012,0x6819,0x741f,0x809f,0x021f,0x8bf5,0x033f]);
const localCallback=callback=>(Number(callback)&0xffffff);
export function transformNativePaletteWord(word,callback,phase){
 const opcode=localCallback(callback);phase=Math.max(0,Math.min(31,phase|0));
 if(opcode===0x1e11)return promotionCycle[(phase>>1)&15];
 if(opcode!==0x1d09&&opcode!==0x1d8d)throw new RangeError('Unknown native OBJ palette callback '+opcode.toString(16));
 const delta=opcode===0x1d09?phase:-phase,channel=x=>Math.max(0,Math.min(31,x+delta));
 return (word&0x8000)|channel(word&31)|(channel((word>>5)&31)<<5)|(channel((word>>10)&31)<<10);
}
export function nativePalettePhase(transition,tick){
 const elapsed=Math.max(0,Math.min(transition.steps-1,tick-transition.start));
 return transition.descending?transition.steps-1-elapsed:elapsed;
}
const from5=x=>Math.floor(x*255/31),to5=x=>Math.round(x*31/255);
export function recolorNativeRgba(source,callback,phase){
 const out=new Uint8ClampedArray(source);
 for(let i=0;i<out.length;i+=4){
  if(!out[i+3])continue; // Native OBJ transparent index zero remains transparent.
  const w=to5(out[i])|(to5(out[i+1])<<5)|(to5(out[i+2])<<10);
  const c=transformNativePaletteWord(w,callback,phase);
  out[i]=from5(c&31);out[i+1]=from5((c>>5)&31);out[i+2]=from5((c>>10)&31);
 }
 return out;
}
// Source assets use same-bank palette index; per-particle PNG has native color
// values and no smoothing. Cache only the isolated sprite image (never map).
export function makeNativePaletteImageCache(createCanvas){
 const byImage=new WeakMap();
 return function paletteImage(image,transition){
  if(!transition)return image;
  const {callback,phase}=transition;
  let map=byImage.get(image);if(!map){map=new Map();byImage.set(image,map);}
  const key=callback+':'+phase;if(map.has(key))return map.get(key);
  const canvas=createCanvas();canvas.width=image.width;canvas.height=image.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;ctx.drawImage(image,0,0);
  const pix=ctx.getImageData(0,0,canvas.width,canvas.height);pix.data.set(recolorNativeRgba(pix.data,callback,phase));ctx.putImageData(pix,0,0);
  map.set(key,canvas);return canvas;
 };
}
