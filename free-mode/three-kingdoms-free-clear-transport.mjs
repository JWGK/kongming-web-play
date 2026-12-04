// Optional resource delta within an existing physical Map49 ordinary frame.
// No extra save slot, storage writes or replacement of the original tactical proof.
import {advanceThreeKingdomsCumulativeProjection,restoreThreeKingdomsCumulativeProjection} from './three-kingdoms-free-result-projection.mjs';
import {readCampaignRecordBits} from '../engine/campaign-records.mjs';
const bases=['KONGMING-LUOYANG-II-POST-MANUAL/1\n','KONGMING-LUOYANG-II-COMPLETION-MENU-MANUAL/1\n'];
const bound=1999488;
const key='freeThreeProjection';
const need=(ok,message)=>{if(!ok)throw new RangeError(message);};
const prefix=text=>typeof text==='string'&&bases.find(p=>text.startsWith(p));
const headerCap=550;

export function hasThreeKingdomsFrame(wire){
 return typeof wire==='string'&&wire.startsWith('KONGMING-DISPLAY-STATS/1\n')&&
  bases.some(x=>wire.slice(0,headerCap+x.length).includes(x));
}
export function splitThreeKingdomsClosure(text){
 const magic=prefix(text);
 if(!magic||!text.includes('"'+key+'":'))return Object.freeze({stockInner:text,projection:null});
 need(text.length<=bound,'Bounded Free 三國決戰 file');
 const raw=text.slice(magic.length),body=JSON.parse(raw);
 need(body&&Object.hasOwn(body,key)&&JSON.stringify(body)===raw,'Canonical Free 三國決戰 closure');
 const projection=body[key];
 delete body[key];
 const stockInner=magic+JSON.stringify(body);
 need(projection&&stockInner.length<text.length,'Missing Free 三國決戰 projection');
 return Object.freeze({stockInner,projection});
}
export function checkThreeKingdomsUnlock(sourceApi,model){
 if(!sourceApi?.ownsModel?.(model))return 'invalid';
 const v=sourceApi.view(model);
 const cursor=JSON.stringify(v.sourceCursor);
 if(v.stage!=='held-native-bonus-cold'||
  !(v.nativeSaveOrigin==='authored-mode1'&&v.nativeManualMarker===1&&cursor==='[5,3,2,0,14]'||
    v.nativeSaveOrigin==='completion-menu'&&v.nativeManualMarker===0&&cursor==='[5,3,9,1,54]'))return 'checkpoint';
 const stock=sourceApi.stockCarry(model);
 try{return readCampaignRecordBits(stock.campaign.nativeRecordState,'unlockSlots',72,1)?'unlocked':'locked';}
 catch(error){return error instanceof RangeError&&error.message==='Source record condition is unknown'?'unconfirmed':'invalid';}
}
export function restoreThreeKingdomsExtras(sourceApi,model,projection){
 need(checkThreeKingdomsUnlock(sourceApi,model)==='unlocked','Exact original 三國決戰 gate record');
 return restoreThreeKingdomsCumulativeProjection(sourceApi.stockCarry(model).campaign.persistentState,projection);
}
export function appendThreeKingdomsReward({sourceApi,model,innerText,receipt,selection}){
 need(checkThreeKingdomsUnlock(sourceApi,model)==='unlocked','Exact original unlocked 洛陽通關存檔');
 const {stockInner,projection}=splitThreeKingdomsClosure(innerText),magic=prefix(stockInner);
 need(magic,'Expected native Map49 manual proof');
 const stock=sourceApi.stockCarry(model).campaign.persistentState;
 const next=advanceThreeKingdomsCumulativeProjection(stock,projection,receipt,selection);
 const body=JSON.parse(stockInner.slice(magic.length));
 const packed=magic+JSON.stringify({...body,[key]:next});
 need(packed.length<=bound,'Free 三國決戰 rewards exceed ordinary save limit');
 const reread=splitThreeKingdomsClosure(packed);
 need(reread.stockInner===stockInner,'Free 三國決戰 must preserve exact original Map49 proof');
 restoreThreeKingdomsExtras(sourceApi,model,reread.projection);
 return packed;
}
