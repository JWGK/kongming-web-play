import {luXunFieldArt} from "../engine/lu-xun-field-art.mjs";
import {changanFreeFieldPacks,changanFreeSpriteRef} from './changan-free-sprites.mjs';
const root=new URL('../',import.meta.url);
const extra=['chapter5-jiangling-battle/field-delta.json','map16-field/manifest-map18.json','map16-field/manifest-map21.json'];
export const threeKingdomsFreePacks=Object.freeze([...changanFreeFieldPacks,...extra]);
const row=Object.freeze([1,2,0,2]);
let packs;
export function threeKingdomsSpriteRef(unit,manifests){
 const base=manifests.slice(0,changanFreeFieldPacks.length);
 const [jiangling,nanman,qishan]=manifests.slice(changanFreeFieldPacks.length);
 if(unit.slotIndex>=15){
  if(unit.definitionIndex===155&&unit.classIndex===20&&unit.slotIndex<45)return luXunFieldArt;
  const special={32:[jiangling,'f288-p8'],36:[nanman,'f324-p8'],37:[nanman,'f333-p8'],38:[qishan,'f342-p8']}[unit.classIndex];
  if(special){
   const a=special[0].spriteFamilies[special[1]];
   if(a)return a.asset?a:{...a,asset:'assets/map16-field/'+a.path};
  }
 }
 return changanFreeSpriteRef(unit,base);
}
export async function loadThreeKingdomsFreeSpriteManifest(units){
 if(!packs)packs=Promise.all(threeKingdomsFreePacks.map(async p=>{
   const response=await fetch(new URL('assets/'+p,root));
   if(!response.ok)throw Error('三國決戰：未能載入戰場素材');
   return response.json();
 })).catch(e=>{packs=null;throw e;});
 const [manifests,{resolveUnitDeliveryURL}]=await Promise.all([packs,import('../game-unit-delivery-url.mjs')]);
 const loads=new Map();
 for(const unit of units)if(unit.definitionIndex!==null){
  const art=threeKingdomsSpriteRef(unit,manifests);
  if(!art||art.width!==96||art.height!==96||!/^assets\//.test(art.asset))throw Error('三國決戰：欠缺原作部隊形象 '+unit.classIndex);
  if(!loads.has(art.asset))loads.set(art.asset,new Promise((resolve,reject)=>{
   const url=new URL(resolveUnitDeliveryURL('./'+art.asset),root).href;
   const img=new Image();
   img.onload=()=>img.naturalWidth===96&&img.naturalHeight===96?resolve(url):reject(Error('戰場素材尺寸錯誤'));
   img.onerror=()=>reject(Error('未能載入戰場素材'));
   img.src=url;
  }));
 }
 const resolved=new Map(await Promise.all([...loads].map(async ([k,v])=>[k,await v])));
 return unit=>{
  const art=threeKingdomsSpriteRef(unit,manifests),url=resolved.get(art?.asset),y=row[unit?.facing18];
  return url&&y!==undefined?{url,row:y,flip:unit.facing18===1}:null;
 };
}
