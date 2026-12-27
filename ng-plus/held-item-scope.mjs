// A valid current carried instance may predate its authored shop/award chapter (NG+).
// Extend the reviewed catalog only with exact native rows; never add stock or change inventory.
import {replayItemDefinition} from './item-catalog.mjs';
const named=Array.from({length:255},(_,id)=>replayItemDefinition(id)).filter(Boolean);
export const nativeHeldBookStrategies=Object.freeze(Object.fromEntries(named.filter(row=>row.family===23).map(row=>[row.definitionId,row.primaryMagnitude])));
export const nativeAbilityItemIds=Object.freeze(named.filter(row=>row.family===24).map(row=>row.definitionId));
export const nativeClassItemIds=Object.freeze(named.filter(row=>row.family===26||row.family===27).map(row=>row.definitionId));
export const nativeActiveItemIds=Object.freeze([...Object.keys(nativeHeldBookStrategies).map(Number),...nativeAbilityItemIds,...nativeClassItemIds].sort((a,b)=>a-b));
export const nativeHealAbilityCueIds=Object.freeze([159,160,...nativeAbilityItemIds]);

export function extendRosterItemRules(rules,roster){
 if(!rules||!Array.isArray(roster))return rules;
 const known=new Map(rules.itemDefinitions.map(row=>[row.definitionId,row]));
 const extra=new Map();let book=false;
 for(const actor of roster){
  const slots=actor.itemSlots,mappings=actor.statsSource?.itemInstances;
  if(!Array.isArray(slots)||!Array.isArray(mappings))continue;
  const ids=new Map(mappings.map(row=>[row.slotId,row.definitionId]));
  for(const slot of slots){
   if(slot===255)continue;
   const id=ids.get(slot);
   if(!Number.isInteger(id))throw new RangeError('Missing authenticated held item mapping');
   const original=known.get(id)??replayItemDefinition(id);
   if(!original)throw new RangeError('Missing original held item definition '+id);
   if(original.family===25)book=true;
   if(!known.has(id))extra.set(id,original);
  }
 }
 const families=rules.universalApplicableFamilies??[0,23,24,63],addBook=book&&!families.includes(25);
 if(!extra.size&&!addBook)return rules;
 const additions=[...extra.values()].sort((a,b)=>a.definitionId-b.definitionId),itemDefinitions=[...rules.itemDefinitions,...additions],books=additions.filter(row=>row.family===25).map(row=>row.definitionId);
 return {...rules,itemDefinitions,scopeItemDefinitionIds:itemDefinitions.map(row=>row.definitionId),
 ...(books.length?{replayAddedBookIds:[...(rules.replayAddedBookIds??[]),...books]}:{}),
 universalApplicableFamilies:addBook?[...families,25]:families};
}
