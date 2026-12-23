/** Original GBA duel compositor: base terrain0 BG3 plus transparent BG2 effect.
 * Inputs are already decoded ImageData pixels at exact ROM palette values.
 * Do not draw opaque green/black overlay background. No RNG.
 */
const u16s=n=>((n&65535)<<16)>>16;
const wrap=(x,n)=>((x%n)+n)%n;
export function duelBaseScanlineX(scroll,y){
 const speed=Math.trunc(u16s(scroll)/8);
 return (y<=32?Math.trunc(speed/4):(y-32)*speed)&255;
}
const q5=x=>Math.round(x*31/255);
export function compositeNativeDuelBackground(base,overlay,{baseScroll=0,overlayX=0,overlayY=0,overlayEnabled=false,blendA=3,blendB=14,scanlineX=null}={}){
 if(base.width!==256||base.height!==176)throw new RangeError('exact duel base expected');
 if(overlay&&(overlay.width!==256||![160,256].includes(overlay.height)))throw new RangeError('exact native overlay expected');
 if(scanlineX&&scanlineX.length<160)throw new RangeError('native HBlank table length');
 const out=new Uint8ClampedArray(240*160*4),b=base.data,o=overlay?.data;
 for(let y=0;y<160;y++){
  const bx=scanlineX?scanlineX[y]:duelBaseScanlineX(baseScroll,y);
  const oy=overlay?wrap(y+overlayY,overlay.height):0;
  for(let x=0;x<240;x++){
   const dst=(y*240+x)*4,bi=((y+8)*256+wrap(x+bx,256))*4,oi=(oy*256+wrap(x+overlayX,256))*4;
   if(overlayEnabled&&o&&o[oi+3]){
    for(let k=0;k<3;k++){
     const v=Math.min(31,(q5(o[oi+k])*blendA+q5(b[bi+k])*blendB)>>4);
     out[dst+k]=Math.floor(v*255/31);
    }
   }else{out[dst]=b[bi];out[dst+1]=b[bi+1];out[dst+2]=b[bi+2]}
   out[dst+3]=255;
  }
 }
 return {width:240,height:160,data:out};
}
