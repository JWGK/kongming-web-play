import {loadFreeFieldSprites} from './free-field-sprites.mjs?v=0.73.254';
import {threeKingdomsFreeText} from './three-kingdoms-free-locale.mjs';
import {threeKingdomsFreeStage} from './three-kingdoms-free.mjs?v=0.73.257-native-animation';
import {changanFreeText} from './changan-free-locale.mjs';
import {changanFreeStage} from './changan-free.mjs?v=0.73.257-native-animation';
import {wuzhangFreeText} from './wuzhang-free-locale.mjs';
import {wuzhangFreeStage} from './wuzhang-free.mjs?v=0.73.257-native-animation';
import {chencangQishanFreeText} from './chencang-qishan-free-locale.mjs';
import {chencangQishanFreeStage} from './chencang-qishan-free.mjs?v=0.73.257-native-animation';
import {jietingFreeText} from './jieting-free-locale.mjs';
import {jietingFreeStage} from './jieting-free.mjs?v=0.73.257-native-animation';
import {nanmanTotalText} from './nanman-total-locale.mjs';
import {nanmanTotalFreeStage} from './nanman-total.mjs?v=0.73.257-native-animation';
import {sanjiangText} from './sanjiang-locale.mjs';
import {sanjiangFreeStage} from './sanjiang.mjs?v=0.73.257-native-animation';
import {yangpingText} from './yangping-locale.mjs?v=0.73.263-written-zh';
import {yangpingFreeStage} from './yangping.mjs?v=0.73.257-native-animation';
import {yizhouText} from './yizhou-locale.mjs';
import {yizhouFreeStage} from './yizhou.mjs?v=0.73.257-native-animation';
import {xinyeFreeStage, xinyeText} from './xinye.mjs?v=0.73.257-native-animation';

export async function prepareFreeFieldArt(play) {
  const initial = play.inspect();
  const isThree=initial.scenarioId==='free-three-kingdoms-6:0:9';
  const isChangan=initial.scenarioId==='free-changan-6:0:8';
  const twoLegs=isThree||isChangan;
  const isWuzhang=initial.scenarioId==='free-wuzhang-6:0:7', isCq=initial.scenarioId==='free-chencang-qishan-6:0:6', isJie=initial.scenarioId==='free-jieting-6:0:5', isYi=initial.scenarioId==='free-yizhou-6:0:1', isYang=initial.scenarioId==='free-yangping-6:0:2',isSan=initial.scenarioId==='free-sanjiang-6:0:3',isNan=initial.scenarioId==='free-nanman-total-6:0:4';
  if(!twoLegs&&!isWuzhang&&!isCq&&!isJie&&!isYi&&!isYang&&!isSan&&!isNan&&initial.scenarioId!=='free-xinye-6:0:0') throw new TypeError('Unexpected Free Mode battle');
  const stage=isThree?threeKingdomsFreeStage:isChangan?changanFreeStage:isWuzhang?wuzhangFreeStage:isCq?chencangQishanFreeStage:isJie?jietingFreeStage:isNan?nanmanTotalFreeStage:isSan?sanjiangFreeStage:isYang?yangpingFreeStage:isYi?yizhouFreeStage:xinyeFreeStage, localText=isThree?threeKingdomsFreeText:isChangan?changanFreeText:isWuzhang?wuzhangFreeText:isCq?chencangQishanFreeText:isJie?jietingFreeText:isNan?nanmanTotalText:isSan?sanjiangText:isYang?yangpingText:isYi?yizhouText:xinyeText;
  const assetScope=isThree?'three':isChangan?'changan':isWuzhang?'wuzhang':isCq?'chencang':isJie?'jieting':isNan?'nanman':isSan?'sanjiang':isYang?'yangping':isYi?'yizhou':'xinye';
  const mapUrl=new URL('../'+stage.fieldAsset,import.meta.url).href;
  const loadImage=url=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Free battlefield image unavailable'));img.src=url;});
  const roster=twoLegs?play.spriteRoster:initial.units;
  const [map,inspect]=await Promise.all([loadImage(mapUrl),loadFreeFieldSprites(assetScope,roster)]);
  return Object.freeze({stage,twoLegs,isThree,isChangan,map,inspect,localText});
}
