import {loadReviewedFreeArt} from './named-battlefield-art.mjs?v=0.73.168-named-field';
import {loadThreeKingdomsFreeSpriteManifest} from './three-kingdoms-free-sprites.mjs';
import {threeKingdomsFreeText} from './three-kingdoms-free-locale.mjs';
import {threeKingdomsFreeStage} from './three-kingdoms-free.mjs';
import {loadChanganFreeSpriteManifest} from './changan-free-sprites.mjs';
import {changanFreeText} from './changan-free-locale.mjs';
import {changanFreeStage} from './changan-free.mjs';
import {loadWuzhangFreeSpriteManifest} from './wuzhang-free-sprites.mjs';
import {wuzhangFreeText} from './wuzhang-free-locale.mjs';
import {wuzhangFreeStage} from './wuzhang-free.mjs';
import {loadChencangQishanFreeSpriteManifest} from './chencang-qishan-free-sprites.mjs';
import {chencangQishanFreeText} from './chencang-qishan-free-locale.mjs';
import {chencangQishanFreeStage} from './chencang-qishan-free.mjs';
import {loadJietingFreeSpriteManifest} from './jieting-free-sprites.mjs';
import {jietingFreeText} from './jieting-free-locale.mjs';
import {jietingFreeStage} from './jieting-free.mjs';
import {loadNanmanTotalSpriteManifest} from './nanman-total-sprites.mjs';
import {nanmanTotalText} from './nanman-total-locale.mjs';
import {nanmanTotalFreeStage} from './nanman-total.mjs';
import {loadSanjiangSpriteManifest} from './sanjiang-sprites.mjs';
import {sanjiangText} from './sanjiang-locale.mjs';
import {sanjiangFreeStage} from './sanjiang.mjs';
import {loadYangpingSpriteManifest} from './yangping-sprites.mjs';
import {yangpingText} from './yangping-locale.mjs';
import {yangpingFreeStage} from './yangping.mjs';
import {loadYizhouSpriteManifest} from './yizhou-sprites.mjs';
import {yizhouText} from './yizhou-locale.mjs';
import {yizhouFreeStage} from './yizhou.mjs';
import {loadXinyeSpriteManifest} from './xinye-sprites.mjs';
import {xinyeFreeStage, xinyeText} from './xinye.mjs';

export async function prepareFreeFieldArt(play) {
  const initial = play.inspect();
  const isThree=initial.scenarioId==='free-three-kingdoms-6:0:9';
  const isChangan=initial.scenarioId==='free-changan-6:0:8';
  const twoLegs=isThree||isChangan;
  const isWuzhang=initial.scenarioId==='free-wuzhang-6:0:7', isCq=initial.scenarioId==='free-chencang-qishan-6:0:6', isJie=initial.scenarioId==='free-jieting-6:0:5', isYi=initial.scenarioId==='free-yizhou-6:0:1', isYang=initial.scenarioId==='free-yangping-6:0:2',isSan=initial.scenarioId==='free-sanjiang-6:0:3',isNan=initial.scenarioId==='free-nanman-total-6:0:4';
  if(!twoLegs&&!isWuzhang&&!isCq&&!isJie&&!isYi&&!isYang&&!isSan&&!isNan&&initial.scenarioId!=='free-xinye-6:0:0') throw new TypeError('Unexpected Free Mode battle');
  const stage=isThree?threeKingdomsFreeStage:isChangan?changanFreeStage:isWuzhang?wuzhangFreeStage:isCq?chencangQishanFreeStage:isJie?jietingFreeStage:isNan?nanmanTotalFreeStage:isSan?sanjiangFreeStage:isYang?yangpingFreeStage:isYi?yizhouFreeStage:xinyeFreeStage, localText=isThree?threeKingdomsFreeText:isChangan?changanFreeText:isWuzhang?wuzhangFreeText:isCq?chencangQishanFreeText:isJie?jietingFreeText:isNan?nanmanTotalText:isSan?sanjiangText:isYang?yangpingText:isYi?yizhouText:xinyeText;
  const [assetScope,stockLoader] = isThree ? ['three',loadThreeKingdomsFreeSpriteManifest] :
    isChangan ? ['changan',loadChanganFreeSpriteManifest] : isWuzhang ? ['wuzhang',loadWuzhangFreeSpriteManifest] :
    isCq ? ['chencang',loadChencangQishanFreeSpriteManifest] : isJie ? ['jieting',loadJietingFreeSpriteManifest] :
    isNan ? ['nanman',loadNanmanTotalSpriteManifest] : isSan ? ['sanjiang',loadSanjiangSpriteManifest] :
    isYang ? ['yangping',loadYangpingSpriteManifest] : isYi ? ['yizhou',loadYizhouSpriteManifest] : ['xinye',loadXinyeSpriteManifest];
  const mapUrl=new URL('../'+stage.fieldAsset,import.meta.url).href;
  const loadImage=url=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Free battlefield image unavailable'));img.src=url;});
  const roster=twoLegs?play.spriteRoster:initial.units;
  const [map,spriteFor]=await Promise.all([loadImage(mapUrl),loadReviewedFreeArt(assetScope,roster,stockLoader)]);
  const atlases=new Map();
  const inspect=unit=>{
    if(unit?.definitionIndex==null)return null;
    const data=spriteFor(unit);
    if(!data)return null;
    if(!atlases.has(data.url)){
      const image=new Image();image.src=data.url;atlases.set(data.url,image);
    }
    return {...data,image:atlases.get(data.url)};
  };
  for(const u of roster)inspect({...u,facing18:0});
  await Promise.all([...atlases.values()].map(img=>img.decode?.().catch(()=>{})));
  return Object.freeze({stage,twoLegs,isThree,isChangan,map,inspect,localText});
}
