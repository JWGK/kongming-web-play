// Use the original Map29 class and side bindings.
const root=new URL('../',import.meta.url);
const rows=[1,2,0,2];
let data;
async function packs(){
 if(!data)data=Promise.all(['chencang/field.json','xiping/field.json','chapter4-wuzhang/field-delta.json'].map(async tag=>{
  const res=await fetch(new URL('assets/'+tag,root));
  if(!res.ok)throw Error('陳倉・祁山戰場素材載入失敗：'+tag);
  return res.json();
 })).catch(e=>{data=null;throw e});
 return data;
}
export function chencangQishanFreeSpriteRef(u,[field,previous,wuzhang]){
 if(u?.definitionIndex==null||!Number.isInteger(u.classIndex)||!Number.isInteger(u.slotIndex)||u.slotIndex<0||u.slotIndex>=45)return null;
 const map=field.spriteSelectionByCurrentSlot;
 const friend=u.slotIndex<15;
 const key=friend?map.friendlyClassFamilies[u.classIndex]:
  map.enemyClassFamilies[u.classIndex]??previous.spriteSelectionByCurrentSlot.enemyClassFamilies[u.classIndex]??wuzhang.enemyClassFamilies[u.classIndex];
 return field.spriteFamilies[key]??previous.spriteFamilies[key]??wuzhang.spriteFamilies[key]??null;
}
export async function loadChencangQishanFreeSpriteManifest(units){
 const [set,{resolveUnitDeliveryURL}]=await Promise.all([packs(),import('../game-unit-delivery-url.mjs')]);
 const delivered=new Map();
 for(const unit of units)if(unit.definitionIndex!==null){
  const a=chencangQishanFreeSpriteRef(unit,set);
  if(!a||a.width!==96||a.height!==96||!/^assets\//.test(a.asset)||!/^[0-9a-f]{64}$/.test(a.sha256))throw Error('陳倉・祁山兵種欠缺原作圖像：'+unit.classIndex);
  if(!delivered.has(a.asset)){
   const url=new URL(resolveUnitDeliveryURL('./'+a.asset),root).href;
   delivered.set(a.asset,new Promise((resolve,reject)=>{
     const img=new Image();
     img.onload=()=>img.naturalWidth===96&&img.naturalHeight===96?resolve(url):reject(Error('陳倉・祁山圖像尺寸錯誤'));
     img.onerror=()=>reject(Error('陳倉・祁山圖像載入失敗'));
     img.src=url;
   }));
  }
 }
 const urls=new Map(await Promise.all([...delivered].map(async ([path,url])=>[path,await url])));
 return u=>{
  const asset=chencangQishanFreeSpriteRef(u,set),url=urls.get(asset?.asset),row=rows[u?.facing18];
  return url&&row!==undefined?{url,row,flip:u.facing18===1}:null;
 };
}
