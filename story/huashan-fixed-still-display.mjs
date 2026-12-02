import {huashanFixedStillIndex} from './huashan-fixed-still-index.mjs';
export function huashanFixedStillKey(room,frame){
 if(room.sceneMode===4096&&room.inputEnabled)throw new RangeError('Do not flatten an interactive map');
 const layers=room.sceneMode===4096?[]:frame.overlays.map(({assetId,x,y})=>[assetId,x,y]);
 return JSON.stringify([frame.backgroundAssetId,layers,frame.darkenLevel]);
}
export function createHuashanFixedStillRenderer({compileSourceRoom,getLeaseStamp,publish,imageFactory=()=>new Image()}){
 const tickets=new WeakMap(),decoded=new Map();
 let retired=false;
 function compileRoom(room){
  const stamp=getLeaseStamp();
  if(retired||!stamp)throw new RangeError('No active Hua source presentation');
  const stock=compileSourceRoom(room);
  const path=huashanFixedStillIndex[huashanFixedStillKey(room,stock)];
  if(!path)throw new RangeError('Unverified Hua scene recipe');
  const item=Object.freeze({url:new URL('../'+path,import.meta.url).href,caption:stock.localizedText??null});
  tickets.set(item,stamp);
  return item;
 }
 async function renderFrame(item){
  const stamp=tickets.get(item);
  const current=()=>!retired&&stamp&&stamp===getLeaseStamp();
  if(!current())throw new RangeError('Stale Hua scene ticket');
  if(!decoded.has(item.url)){
   const image=imageFactory();image.src=item.url;
   const pending=image.decode().then(()=>{
    if(image.naturalWidth!==240||image.naturalHeight!==160)throw new RangeError('Invalid Hua fixed still dimensions');
   }).catch(error=>{if(decoded.get(item.url)===pending)decoded.delete(item.url);throw error;});
   decoded.set(item.url,pending);
  }
  await decoded.get(item.url);
  if(!current())throw new RangeError('Hua source changed during still decode');
  publish(item);
  return true;
 }
 return Object.freeze({compileRoom,renderFrame,retire(){retired=true;decoded.clear();}});
}
