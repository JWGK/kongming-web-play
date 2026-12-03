// Reuse verified original atlases already delivered by the story game.
const root=new URL('../',import.meta.url);
const routes=['map16-field','map10-field','map12-field','baxi-field','map11-field'];
const byIndex=[1,2,0,2];
let manifests;
async function loadManifests(){
 if(!manifests)manifests=Promise.all(routes.map(async folder=>{
  const r=await fetch(new URL('assets/'+folder+(folder==='map16-field'?'/manifest-map17.json':'/manifest.json'),root));
  if(!r.ok)throw Error('Field atlas manifest unavailable: '+folder);
  return [folder,await r.json()];
 })).catch(e=>{manifests=null;throw e;});
 return manifests;
}
const fixed={0:'f360-p11',2:'f423-p11',3:'f432-p8',6:'f378-p9'};
export function sanjiangSpriteFamily(unit,m){
 if(!Number.isInteger(unit.slotIndex)||unit.slotIndex<0||unit.slotIndex>=45||
    !Number.isInteger(unit.classIndex))return null;
 if(unit.slotIndex<15){
  const char=fixed[unit.definitionIndex];
  return char??m.spriteSelectionByCurrentSlot?.friendlyClassFamilies?.[unit.classIndex]??null;
 }
 if(unit.classIndex===4)return 'f36-p8';
 if(unit.classIndex===25)return 'f225-p8';
 return m.spriteSelectionByCurrentSlot?.enemyClassFamilies?.[unit.classIndex]??null;
}
export async function loadSanjiangSpriteManifest(units){
 const packs=await loadManifests(),{resolveUnitDeliveryURL}=await import('../game-unit-delivery-url.mjs');
 const graph=packs[0][1];
 const valid=new Map();
 const families=new Set(units.map(u=>u.definitionIndex!==null?sanjiangSpriteFamily(u,graph):null).filter(Boolean));
 await Promise.all([...families].map(async key=>{
  const wanted='units/'+key+'.png';
  for(const [folder,m] of packs){
   const item=m.spriteFamilies?.[key],stamp=m.files?.[wanted];
   if(item?.path!==wanted||item.width!==96||item.height!==96||item.frameWidth!==32||item.frameHeight!==32||
      !/^[0-9a-f]{64}$/.test(stamp?.sha256??''))continue;
   const url=new URL(resolveUnitDeliveryURL('./assets/'+folder+'/'+wanted),root);
   const ready=await new Promise(resolve=>{
    const img=new Image();img.onload=()=>resolve(img.naturalWidth===96&&img.naturalHeight===96);
    img.onerror=()=>resolve(false);img.src=url.href;
   });
   if(ready){valid.set(key,{url:url.href,sha256:stamp.sha256});return;}
  }
 }));
 return unit=>{
  const row=byIndex[unit.facing18], sprite=valid.get(sanjiangSpriteFamily(unit,graph));
  return sprite&&row!==undefined?{...sprite,row,flip:unit.facing18===1}:null;
 };
}
