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

// Same transfer used by story graph battle engines and late stock engines.
export function synchronizeFieldEntityRegistry(registry,units) {
 const result=structuredClone(registry);
 for(const unit of units){
  if(unit.definitionIndex===null||unit.state15===0)continue;
  const index=result.findIndex(entity=>entity.definitionIndex===unit.definitionIndex);
  if(index<0)throw new TypeError("Unbound field entity");
  result[index]=structuredClone(unit);
 }
 return result;
}

export function synchronizePersistentParty(previous,state) {
 const result=structuredClone(previous);
 const units=new Map(state.units.filter(unit=>unit.definitionIndex!==null&&unit.slotIndex<15).map(unit=>[unit.definitionIndex,unit]));
 result.party=result.party.map(actor=>{
  const unit=units.get(actor.definitionIndex);
  if(!unit)return actor;
  for(const row of unit.statsSource.itemInstances){
   if(row.slotId===255)continue;
   const item=result.itemInstances[row.slotId];
   item.definitionId=row.definitionId;
   item.bytes[0]=row.definitionId;
  }
  const {itemStacks,...rest}=actor;
  return {...rest,classIndex:unit.classIndex,level:unit.level,experience:unit.experience,lastLearnedStrategyMarker:unit.lastLearnedStrategyMarker??actor.lastLearnedStrategyMarker,entityControlClass:unit.entityControlClass,itemSlots:[...unit.itemSlots],...copyItemStacks(unit),baseFields:{...unit.statsSource.baseFields}};
 });
 result.currency=state.currency;
 result.warehouseCounts=[...state.warehouseCounts];
 result.discoveryBytes=[...state.discoveryBytes];
 return result;
}

// The registry is synchronized by the caller from the authenticated field.
// Rebind the synthetic ownership slots without altering the tactical slots.
export function projectBattlePersistentState(previous,overrides,state,registry) {
 const owned=previous.party.map(actor=>actor.definitionIndex);
 const persistent=synchronizePersistentParty(previous,{
  ...state,units:registry.map(unit=>({...unit,slotIndex:owned.includes(unit.definitionIndex)?0:15}))
 });
 persistent.cityAvailabilityBytes=structuredClone(state.cityAvailabilityBytes);
 return partitionKnownCampaignEntities(persistent,overrides,registry);
}

// Late source-owner adapters prove drained victory, records and branching
// before invoking this function. Their distinct native exit/receipt metadata
// remains in each adapter; this common projection only transfers data.
export function projectCompletedBattleCarry(prior,previous,state,nextContext,flagsToBytes) {
 const registry=synchronizeFieldEntityRegistry(state.campaignEntityRegistry,state.units);
 const projected=projectBattlePersistentState(previous,prior.campaignEntityOverrides,state,registry);
 return {
  ...structuredClone(prior),...projected,
  targetContext:structuredClone(nextContext),
  rngState:state.rngState,
  nativeRecordState:structuredClone(state.nativeRecordState),
  records:structuredClone(state.records),
  unlockedRecords:structuredClone(state.unlockedRecords),
  lifespan:state.campaignLifespan,
  sceneFlagBytes:flagsToBytes(state.scenario.flags),
  persistentState:projected.persistentState,
  sourceCampaignByte33:state.sourceCampaignByte33,
  sourceCampaignWord16:state.sourceCampaignWord16
 };
}
