import {freeEnemyRank} from '../engine/free-enemy-ranks.mjs?v=0.73.254';
import {classFrames,fieldAssets} from './free-field-sprite-catalog.mjs?v=0.73.251';
const facingRows=Object.freeze([1,2,0,2]);
const namedFriendly=Object.freeze({0:'f360-p11',2:'f423-p11',3:'f432-p8',4:'f369-p8',6:'f378-p9'});
const namedSouthernStages=new Set(['xinye','yizhou','yangping','jieting','chencang','wuzhang','changan','three']);
const root=new URL('../',import.meta.url);
export function freeFieldSpriteKey(stage,unit){
 const {definitionIndex:id,slotIndex:slot,classIndex:cls}=unit??{};
 if(!Number.isInteger(id)||id<0||!Number.isInteger(slot)||slot<0||slot>=45||!Number.isInteger(cls)||cls<0||cls>=classFrames.length)return null;
 // Native palette authority is current allocation slot, not current controller.
 if(slot<15){
  if(cls===31&&namedSouthernStages.has(stage))return id===182?'f414-p10':classFrames[cls];
  return namedFriendly[id]??classFrames[cls];
 }
 if(id===65&&['yizhou','changan','three'].includes(stage))return 'f387-p9';
 if(id===96&&['wuzhang','changan','three'].includes(stage))return 'f396-p10';
 if(id===155&&cls===20&&stage==='three')return 'f405-p8';
 return classFrames[cls].replace('-p9','-p8');
}
export async function loadFreeFieldSprites(stage,roster){
 const sheets=new Map();
 function prepare(key){
  if(!key)return null;
  if(!sheets.has(key)){
   const art=fieldAssets[key];
   if(!art)throw new RangeError('欠缺原作戰場造型 '+key);
   const url=new URL(art.path,root).href, image=new Image();
   const ready=new Promise((resolve,reject)=>{
    image.onload=()=>image.naturalWidth===96&&image.naturalHeight===96?resolve():reject(new Error('戰場造型尺寸錯誤 '+key));
    image.onerror=()=>reject(new Error('無法載入戰場造型 '+key));
    image.src=url;
   });
   // Keep post-deployment promotion/reinforcement requests observable without an unhandled promise.
   ready.catch(error=>console.error(error));
   sheets.set(key,{url,image,ready,sha256:art.sha256});
  }
  return sheets.get(key);
 }
 // The entire constructor roster includes hidden reinforcements and both legs.
 const extra=roster.filter(u=>u.definitionIndex!==null&&u.slotIndex>=15)
  .flatMap(u=>[15,30,255].map(level=>({...u,classIndex:freeEnemyRank(u.classIndex,level)})));
 await Promise.all([...roster,...extra].map(unit=>prepare(freeFieldSpriteKey(stage,unit))?.ready));
 return unit=>{
  const key=freeFieldSpriteKey(stage,unit), row=facingRows[unit?.facing18];
  if(!key||row===undefined)return null;
  const {url,image,sha256}=prepare(key);
  return {url,image,sha256,row,flip:unit.facing18===1};
 };
}
