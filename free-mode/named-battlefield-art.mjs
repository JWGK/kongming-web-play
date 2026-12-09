import {resolveUnitDeliveryURL} from '../game-unit-delivery-url.mjs';
const allyPaths=Object.freeze({
  0:'baxi-field/units/f360-p11.png',
  2:'baxi-field/units/f423-p11.png',
  3:'baxi-field/units/f432-p8.png',
  4:'second-chencang-battle/units/f369-p8.png',
  6:'baxi-field/units/f378-p9.png',
  182:'map12-field/units/f414-p10.png'
});
const southernStages=new Set(['xinye','yizhou','yangping','jieting','chencang','wuzhang','changan','three']);
const caoStages=new Set(['yizhou','changan','three']);
const facings=[1,2,0,2];

export function namedFreeArt(stage,unit){
  const {definitionIndex:id,slotIndex:slot,classIndex:cls}=unit??{};
  if(!Number.isInteger(id)||id<0||!Number.isInteger(slot)||slot<0||slot>=45||!Number.isInteger(cls))return null;
  if(slot<15){
    if(cls===31){
      if(!southernStages.has(stage))return null;
      return id===182?allyPaths[182]:'second-chencang-battle/units/f279-p9.png';
    }
    return id!==182&&Object.hasOwn(allyPaths,id)?allyPaths[id]:null;
  }
  if(id===65&&caoStages.has(stage))return 'hanshui-field/units/f387-p9.png';
  if(id===234&&cls===31&&stage==='nanman')return 'map12-field/units/f279-p8.png';
  return null;
}

export async function loadReviewedFreeArt(stage,units,stockLoader){
  const root=new URL('../',import.meta.url), images=new Map();
  const resolved=unit=>namedFreeArt(stage,unit);
  for(const unit of units){
    const path=resolved(unit);
    if(!path||images.has(path))continue;
    const url=new URL(resolveUnitDeliveryURL('./assets/'+path),root).href;
    images.set(path,new Promise((resolve,reject)=>{
      const img=new Image();
      img.onload=()=>img.naturalWidth===96&&img.naturalHeight===96?resolve(url):reject(new Error('專屬戰場造型尺寸錯誤'));
      img.onerror=()=>reject(new Error('無法載入戰場造型 '+path));
      img.src=url;
    }));
  }
  const [base,rows]=await Promise.all([
    stockLoader(units.filter(unit=>!resolved(unit))),
    Promise.all([...images].map(async ([path,task])=>[path,await task]))
  ]);
  const ready=new Map(rows);
  return unit=>{
    const url=ready.get(resolved(unit)),row=facings[unit?.facing18];
    return url&&row!==undefined?{url,row,flip:unit.facing18===1}:base(unit);
  };
}
