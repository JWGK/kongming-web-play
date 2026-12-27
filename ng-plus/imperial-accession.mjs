// Web-only accession feature. Original class profile and shared equipment predicate;
// no item allocation, RNG draw, level or base ability change.
import {nativeClassProfile} from './owned-class-scope.mjs?v=0.73.272-emperor';
import {replayItemDefinition} from './item-catalog.mjs';
import {equipmentEligibility} from '../engine/battle-stats.mjs';
const emperor=nativeClassProfile(32).stats;
export const isPlayerEmperor=unit=>unit?.definitionIndex===0&&unit.classIndex===32;
export function emperorAccession(campaign){
 const p=campaign?.persistentState,actor=p?.party?.find(a=>a.definitionIndex===0);
 if(!actor||![0,6].includes(actor.entityControlClass)||!Array.isArray(actor.itemSlots)||actor.itemSlots.length!==13||p.warehouseCounts?.length!==255||p.itemInstances?.length!==255)throw new TypeError('Invalid accession roster');
 if(isPlayerEmperor(actor))return structuredClone(campaign);
 const next=structuredClone(campaign),owned=next.persistentState,leader=owned.party.find(a=>a.definitionIndex===0);
 for(let i=0;i<3;i++){
   const slot=leader.itemSlots[i];if(slot===255)continue;
   const id=owned.itemInstances[slot]?.definitionId,item=replayItemDefinition(id);
   if(!item)throw new RangeError('未能核對諸葛亮的裝備資料。');
   const rules={purpose:'private_first_battle_passive_stats_rules',schema_version:'1.0.0',source_rom:{sha256:'acf307942c7dc645cbf66ae13127437de146a2c3ce89d68a55003509f2e97511'},scopeClassIndices:[32],classes:[emperor],scopeItemDefinitionIds:[id],itemDefinitions:[item],universalApplicableFamilies:[0,23,24,25,63]};
   const result=equipmentEligibility({classIndex:32,itemSlotId:slot,itemDefinitionId:id,rules});
   if(result.eligible&&result.category===i)continue;
   if(owned.warehouseCounts[slot]>=99)throw new RangeError('倉庫內的裝備已達上限，請先騰出空間再選擇稱帝。原有裝備未被更改。');
   owned.warehouseCounts[slot]++;leader.itemSlots[i]=255;
 }
 leader.classIndex=32;leader.lastLearnedStrategyMarker=0;
 return next;
}
