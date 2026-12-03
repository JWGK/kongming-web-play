// Use the published original frames. Variant 234 shares original definition 182's
// name, portrait and field-animation index. Class is the current battle class.
const primary='assets/map16-field/';
const routes=[
  [primary,'manifest-map18.json'],[primary,'manifest-map19.json'],
  [primary,'manifest.json'],[primary,'manifest-map22.json'],
  ['assets/map11-field/','manifest.json'],
];
const root=new URL('../',import.meta.url);
const facingRows=[1,2,0,2];
let manifests;
async function getPacks(){
  if(!manifests)manifests=Promise.all(routes.map(async ([directory,file])=>{
    const response=await fetch(new URL(directory+file,root));
    if(!response.ok)throw Error('南蠻總力戰戰場素材無法載入');
    return [directory,await response.json()];
  })).catch(error=>{manifests=null;throw error;});
  return manifests;
}
export function nanmanTotalSpriteFamily(unit,packs) {
  if(unit?.definitionIndex==null||!Number.isInteger(unit.slotIndex)||unit.slotIndex<0||unit.slotIndex>=45||
     !Number.isInteger(unit.classIndex))return null;
  const graph=packs[0][1], map=graph.spriteSelectionByCurrentSlot;
  if(unit.slotIndex<15){
    return (map.fixedDefinitionIds.includes(unit.definitionIndex)?graph.ownedUnits?.[unit.definitionIndex]?.spriteFamily:null)
      ??map.friendlyClassFamilies[unit.classIndex]??null;
  }
  if(unit.definitionIndex===234&&unit.classIndex===31)return graph.enemyUnits[182].spriteFamily;
  for(const [,manifest] of packs){
    const key=manifest.spriteSelectionByCurrentSlot?.enemyClassFamilies?.[unit.classIndex];
    if(key)return key;
  }
  return null;
}
export async function loadNanmanTotalSpriteManifest(units){
  const [packs,{resolveUnitDeliveryURL}]=await Promise.all([getPacks(),import('../game-unit-delivery-url.mjs')]);
  const data=new Map();
  const wanted=new Set(units.filter(u=>u.definitionIndex!=null).map(u=>{
    const key=nanmanTotalSpriteFamily(u,packs);
    if(!key)throw Error('南蠻總力戰缺少兵種圖像：'+u.classIndex);
    return key;
  }));
  await Promise.all([...wanted].map(async key=>{
    const path='units/'+key+'.png';
    for(const [folder,m] of packs){
      const item=m.spriteFamilies?.[key],proof=m.files?.[path];
      if(item?.path!==path||item.width!==96||item.height!==96||item.frameWidth!==32||item.frameHeight!==32||
         !/^[0-9a-f]{64}$/.test(proof?.sha256??''))continue;
      const url=new URL(resolveUnitDeliveryURL('./'+folder+path),root);
      const loaded=await new Promise(resolve=>{
        const img=new Image();
        img.onload=()=>resolve(img.naturalWidth===96&&img.naturalHeight===96);
        img.onerror=()=>resolve(false);
        img.src=url.href;
      });
      if(loaded){data.set(key,{url:url.href,sha256:proof.sha256});return;}
    }
    throw Error('南蠻總力戰缺少戰場素材：'+key);
  }));
  return unit=>{
    const row=facingRows[unit?.facing18], sprite=data.get(nanmanTotalSpriteFamily(unit,packs));
    return sprite&&row!==undefined?{...sprite,row,flip:unit.facing18===1}:null;
  };
}
