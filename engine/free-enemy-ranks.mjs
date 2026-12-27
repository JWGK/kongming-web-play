// Native GBA SHA acf307942c7dc645cbf66ae13127437de146a2c3ce89d68a55003509f2e97511.
// Enemy descriptor event 0x14740..0x14774: signed max at 0x4BFCC, then
// rank correction at 0xDEE0 using 0xDE0C. The original descriptor is a minimum.
import {rankPromotionEligibility} from './rank-promotion-eligibility.mjs';
export function freeEnemyRank(classIndex,level){
 for(let i=0;i<3;i++){
  const next=rankPromotionEligibility({classIndex,level});
  if(!next.eligible)return classIndex;
  classIndex=next.destinationClass;
 }
 throw new RangeError('Free Mode rank chain');
}
export function freeEnemyProfile(classIndex,sourceLevel,leaderLevel){
 const level=Math.max(sourceLevel,leaderLevel-10);
 return {level,classIndex:freeEnemyRank(classIndex,level)};
}
// Shared canonical data supplies all recruitable profiles; source enemy rank logic above is unchanged.
import {extendOwnedClassScope} from '../ng-plus/owned-class-scope.mjs?v=0.73.272-emperor';
import {extendRosterItemRules} from "../ng-plus/held-item-scope.mjs?v=0.73.271-held-items";
export function withFreeEnemyRanks(statsRules,movementProfiles,party){
 return extendOwnedClassScope({statsRules:extendRosterItemRules(statsRules,party),movementProfiles},{party});
}
