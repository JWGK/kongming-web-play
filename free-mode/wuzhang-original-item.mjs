// Original-only stage 7 reward definition. This does not give it to the player
// or permit a save by itself; the exact story owner must still admit the save.
import source from './wuzhang-free-source.mjs';
const {row,...definition}=source.itemAward.definition;
const item=Object.freeze(definition);
const rom='acf307942c7dc645cbf66ae13127437de146a2c3ce89d68a55003509f2e97511';
function requireExact(ok,message){if(!ok)throw new RangeError(message);}
requireExact(row===0x82804&&item.definitionId===123&&source.itemAward.nativeInstance===123,'Exact original Wuzhang reward');
export function withOriginalWuzhangRewardItem(rules){
 requireExact(rules?.source_rom?.sha256===rom&&rules.schema_version==='1.0.0'&&
   Array.isArray(rules.itemDefinitions)&&Array.isArray(rules.scopeItemDefinitionIds),
   'Authenticated stock rules required for 飛燕車');
 const definitions=rules.itemDefinitions.filter(x=>x.definitionId===123);
 const ids=rules.scopeItemDefinitionIds.filter(x=>x===123);
 if(definitions.length||ids.length){
   requireExact(definitions.length===1&&ids.length===1&&
     Object.keys(definitions[0]).length===Object.keys(item).length&&
     Object.entries(item).every(([key,value])=>definitions[0][key]===value),'Conflicting original 飛燕車 definition');
   return rules;
 }
 return Object.freeze({...rules,itemDefinitions:Object.freeze([...rules.itemDefinitions,item]),
   scopeItemDefinitionIds:Object.freeze([...rules.scopeItemDefinitionIds,123])});
}
