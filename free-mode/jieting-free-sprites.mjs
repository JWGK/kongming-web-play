// Reuse immutable stock Map27 frames; class 33 is 曹真, not a 司馬懿 unique override.
const root=new URL('../',import.meta.url);
const rows=[1,2,0,2];
let data;
async function packs(){
 if(!data)data=Promise.all(['jieting','qishan'].map(async tag=>{
  const res=await fetch(new URL('assets/'+tag+'/field.json',root));
  if(!res.ok)throw Error('街亭戰場素材載入失敗：'+tag);
  return res.json();
 })).catch(e=>{data=null;throw e});
 return data;
}
export function jietingFreeSpriteRef(u,[field,previous]){
 if(u?.definitionIndex==null||!Number.isInteger(u.classIndex)||!Number.isInteger(u.slotIndex)||u.slotIndex<0||u.slotIndex>=45)return null;
 const map=field.spriteSelectionByCurrentSlot;
 const key=u.slotIndex<15
  ? (map.fixedDefinitionIds.includes(u.definitionIndex)?field.contextBindings['3:2:12'].ownedUnits[u.definitionIndex]?.spriteFamily:null)
     ??map.friendlyClassFamilies[u.classIndex]
  : u.definitionIndex===99&&u.classIndex===33
     ? previous.contextBindings['3:2:4']?.enemyUnits?.[99]?.spriteFamily??previous.spriteSelectionByCurrentSlot.enemyClassFamilies[33]
     : map.enemyClassFamilies[u.classIndex];
 return field.spriteFamilies[key]??previous.spriteFamilies[key]??null;
}
export async function loadJietingFreeSpriteManifest(units){
 const [set,{resolveUnitDeliveryURL}]=await Promise.all([packs(),import('../game-unit-delivery-url.mjs')]);
 const delivered=new Map();
 for(const unit of units)if(unit.definitionIndex!==null){
  const a=jietingFreeSpriteRef(unit,set);
  if(!a||a.width!==96||a.height!==96||!/^assets\//.test(a.asset)||!/^[0-9a-f]{64}$/.test(a.sha256))throw Error('街亭兵種欠缺原作圖像：'+unit.classIndex);
  if(!delivered.has(a.asset)){
   const url=new URL(resolveUnitDeliveryURL('./'+a.asset),root).href;
   delivered.set(a.asset,new Promise((resolve,reject)=>{
     const img=new Image();
     img.onload=()=>img.naturalWidth===96&&img.naturalHeight===96?resolve(url):reject(Error('街亭圖像尺寸錯誤'));
     img.onerror=()=>reject(Error('街亭圖像載入失敗'));
     img.src=url;
   }));
  }
 }
 const urls=new Map(await Promise.all([...delivered].map(async ([path,url])=>[path,await url])));
 return u=>{
  const asset=jietingFreeSpriteRef(u,set),url=urls.get(asset?.asset),row=rows[u?.facing18];
  return url&&row!==undefined?{url,row,flip:u.facing18===1}:null;
 };
}
