// Original-only 絕影 supplement. Call after loading an already authenticated
// post-Chencang rule set. The caller must still run the exact campaign owner
// and its ordinary inventory validation, and must not bypass pinned loading.
import source from './chencang-qishan-free-source.mjs';
const {row,...award}=source.itemAward.definition;
const rom='acf307942c7dc645cbf66ae13127437de146a2c3ce89d68a55003509f2e97511';
const need=(condition,why)=>{if(!condition)throw new RangeError(why);};
need(row===0x82774&&award.definitionId===117&&source.itemAward.nativeInstance===117,
  'Exact original Chencang reward source');
Object.freeze(award);
export function withOriginalChencangRewardItem(rules) {
  need(rules?.source_rom?.sha256===rom&&rules.physicalProfile==='chencang'&&
    Array.isArray(rules.itemDefinitions)&&Array.isArray(rules.scopeItemDefinitionIds),
    'Authenticated Chencang stats rules required');
  const ids=rules.scopeItemDefinitionIds.filter(id=>id===award.definitionId);
  const definitions=rules.itemDefinitions.filter(x=>x.definitionId===award.definitionId);
  if(ids.length||definitions.length){
    need(ids.length===1&&definitions.length===1&&Object.keys(definitions[0]).length===Object.keys(award).length&&
      Object.entries(award).every(([key,value])=>definitions[0][key]===value),'Conflicting original 絕影 definition');
    return rules;
  }
  return Object.freeze({...rules,itemDefinitions:Object.freeze([...rules.itemDefinitions,award]),
    scopeItemDefinitionIds:Object.freeze([...rules.scopeItemDefinitionIds,award.definitionId])});
}
