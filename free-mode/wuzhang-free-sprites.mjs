// Detached Free Map36 uses reviewed native class art, not the mainline roster.
const root=new URL('../',import.meta.url);
export const wuzhangFreeFieldPacks=Object.freeze([
  'chencang/field.json','qishan-pursuit/field-delta.json',
  'chapter4-wuzhang/field-delta.json','chapter4-hulugu/field-delta.json',
  'chapter5-changan/field-delta.json','chapter5-wugong/field-delta.json',
]);
const rows=Object.freeze([1,2,0,2]);
let packs;
function loadPacks(){
 if(!packs)packs=Promise.all(wuzhangFreeFieldPacks.map(async path=>{
   const res=await fetch(new URL('assets/'+path,root));
   if(!res.ok)throw new Error('五丈原：戰場素材載入失敗');
   return res.json();
 })).catch(e=>{packs=null;throw e;});
 return packs;
}
export function wuzhangFreeSpriteRef(unit,set){
 if(unit?.definitionIndex==null||!Number.isInteger(unit.classIndex)||
    !Number.isInteger(unit.slotIndex)||unit.slotIndex<0||unit.slotIndex>=45)return null;
 const [old,pursuit,main36,hulu,changan,wugong]=set;
 const base=old.spriteSelectionByCurrentSlot, cls=unit.classIndex;
 const friendly=unit.slotIndex<15;
 let key;
 if(friendly){
   key=base.fixedDefinitionIds.includes(unit.definitionIndex)?
      old.contextBindings['3:3:4'].ownedUnits[unit.definitionIndex]?.spriteFamily:
      base.friendlyClassFamilies[cls];
 }else{
   // The dedicated original Sima Yi frames survive even after his tactical
   // class changes. Native class-17 fierce bandits use frame 189, not 153.
   key=pursuit.fixedEnemySpriteFamilies[unit.definitionIndex]??
     base.enemyClassFamilies[cls]??main36.enemyClassFamilies[cls]??
     hulu.enemyClassFamilies[cls]??changan.enemyClassFamilies[cls]??wugong.enemyClassFamilies[cls];
 }
 for(const manifest of set){
   if(key&&Object.hasOwn(manifest.spriteFamilies,key))return manifest.spriteFamilies[key];
 }
 return null;
}
export async function loadWuzhangFreeSpriteManifest(units){
 const [set,{resolveUnitDeliveryURL}]=await Promise.all([loadPacks(),import('../game-unit-delivery-url.mjs')]);
 const delivered=new Map();
 for(const unit of units)if(unit.definitionIndex!==null){
   const a=wuzhangFreeSpriteRef(unit,set);
   if(!a||a.width!==96||a.height!==96||!/^assets\//.test(a.asset)||!/^[0-9a-f]{64}$/.test(a.sha256))
     throw new Error('五丈原：欠缺原作兵種圖像 '+unit.classIndex);
   if(!delivered.has(a.asset)){
     const url=new URL(resolveUnitDeliveryURL('./'+a.asset),root).href;
     delivered.set(a.asset,new Promise((resolve,reject)=>{
       const img=new Image();
       img.onload=()=>img.naturalWidth===96&&img.naturalHeight===96?resolve(url):reject(new Error('五丈原：兵種圖像尺寸錯誤'));
       img.onerror=()=>reject(new Error('五丈原：兵種圖像載入失敗'));
       img.src=url;
     }));
   }
 }
 const urls=new Map(await Promise.all([...delivered].map(async ([path,url])=>[path,await url])));
 return unit=>{
   const asset=wuzhangFreeSpriteRef(unit,set),url=urls.get(asset?.asset),row=rows[unit?.facing18];
   return url&&row!==undefined?{url,row,flip:unit.facing18===1}:null;
 };
}
