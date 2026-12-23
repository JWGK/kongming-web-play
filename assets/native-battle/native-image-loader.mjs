/** Lazy decoded native atlas crops. Lossless packing keeps original pixels and
 * reduces website deployment requests. Portrait paths outside this asset tree
 * still use the existing game portrait resources, never the ROM itself. */
const base=new URL('./',import.meta.url);
let indexPromise;
const decoded=new Map(),crops=new Map();
function load(url){const key=url.href;if(!decoded.has(key))decoded.set(key,new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('Native image unavailable '+key));i.src=key;}).catch(e=>{decoded.delete(key);throw e;}));return decoded.get(key);}
async function getIndex(){return indexPromise??=fetch(new URL('atlas-index.json',base)).then(r=>{if(!r.ok)throw Error('Native image index unavailable');return r.json();}).catch(e=>{indexPromise=null;throw e;});}
export async function loadNativeAsset(path){
 const url=new URL(path,base),key=url.href.startsWith(base.href)?url.href.slice(base.href.length).split('?')[0]:null;
 if(key===null)return load(url);
 const index=await getIndex(),entry=index[key];if(!entry)return load(url);
 if(!crops.has(key))crops.set(key,(async()=>{const [file,x,y,w,h]=entry,im=await load(new URL(file,base)),canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(im,x,y,w,h,0,0,w,h);return canvas;})().catch(e=>{crops.delete(key);throw e;}));
 return crops.get(key);
}
