// Shared campaign entity transfer core. Recruited entities remain in party;
// observed non-owned entities retain their provenance. No unobserved entity
// is invented and the serialization of legacy records is intentionally stable.
import {copyItemStacks} from "./item-stacks.mjs?v=0.73.249";

export function persistentEntityFields(entity) {
 return {
  definitionIndex:entity.definitionIndex,
  nameJa:entity.nameJa,
  classIndex:entity.classIndex,
  level:entity.level,
  experience:entity.experience,
  lastLearnedStrategyMarker:entity.lastLearnedStrategyMarker,
  entityControlClass:entity.entityControlClass,
  itemSlots:structuredClone(entity.itemSlots),
  ...copyItemStacks(entity),
  baseFields:structuredClone(entity.statsSource?.baseFields??entity.baseFields)
 };
}
export const isAvailableCampaignEntity=entity=>[0,6].includes(entity.entityControlClass);

export function canonicalOwnedStackRow(actor) {
 if(!Object.hasOwn(actor,"itemStacks"))return actor;
 const {itemStacks,...rest}=actor;
 return {...rest,itemStacks};
}

export function partitionKnownCampaignEntities(persistentState,overrides,entities=[]) {
 if(overrides?.version!==2||overrides.unobserved!=="unknown")throw new TypeError("Explicit prior entity observations required");
 const p=structuredClone(persistentState),o=structuredClone(overrides),known=new Map();
 for(const entity of [...p.party,...o.entries]){
  if(known.has(entity.definitionIndex))throw new TypeError("Duplicate persistent entity identity");
  known.set(entity.definitionIndex,structuredClone(entity));
 }
 for(const entity of entities){
  if(!known.has(entity.definitionIndex))o.origins[entity.definitionIndex]="observed-current-battle";
  known.set(entity.definitionIndex,persistentEntityFields(entity));
 }
 const all=[...known.values()].sort((a,b)=>a.definitionIndex-b.definitionIndex);
 p.party=all.filter(isAvailableCampaignEntity).map(canonicalOwnedStackRow);
 o.entries=all.filter(entity=>!isAvailableCampaignEntity(entity));
 o.origins=Object.fromEntries(o.entries.map(entity=>[entity.definitionIndex,o.origins[entity.definitionIndex]??"observed-current-battle"]));
 return {persistentState:p,campaignEntityOverrides:o};
}
