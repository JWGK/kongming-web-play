import {nativeActiveItemIds,nativeAbilityItemIds,nativeClassItemIds} from "../ng-plus/held-item-scope.mjs?v=0.73.271-held-items";
import {nativeSupportPrelude} from './native-strategy-animation.mjs?v=0.73.257-native-animation';
import {takeBagItem,putBagItem,findBagDestination,isMappedStackTool} from "./item-stacks.mjs?v=0.73.249";
/** Active first-battle consumables. Passive equipment is in battle-stats.mjs. */
import {applyFamily26RankPromotion} from './rank-promotion.mjs';
import {applyFamily27ClassChange} from './class-change.mjs';
import {drawOriginalRandom,calculateHealingExperience,applyExperience} from './combat.mjs?v=0.73.271-held-items';
import {UnsupportedRuleError} from './abilities.mjs';
import {calculateTroopHealing,strategyTargets,resolveStrategyAction,itemStrategies} from './strategies.mjs?v=0.73.290';
import {enumerateTargets} from './targeting.mjs';
import {captureActionPresentation} from './action-presentation.mjs';
function int(v,min,max,label){if(!Number.isSafeInteger(v)||v<min||v>max)throw new RangeError(label);return v;}
export function implementedConsumableDefinitionIds({physicalProfile=null}={}){return nativeActiveItemIds;}
export function consumableTargets({actor,units,width,height,inventoryIndex,rules,physicalProfile=null},{books=itemStrategies,bookTargets=strategyTargets,targets=enumerateTargets,classItems=nativeClassItemIds,abilityItems=nativeAbilityItemIds}={}){
 const dispatch=books(physicalProfile);
 if(inventoryIndex!==undefined){int(inventoryIndex,3,12,'inventory index');const slot=actor.itemSlots?.[inventoryIndex],id=actor.statsSource?.itemInstances?.find(x=>x.slotId===slot)?.definitionId;
  if(id in dispatch)return bookTargets({actor,units,width,height,rules,strategyIndex:dispatch[id],itemMode:true,itemInstanceId:slot});
  if(![...classItems,...abilityItems].includes(id))return Object.freeze([]);
 }
 return targets({actor,units,width,height,rangeCode:0x83,sideMask:1});
}
const rejectRule=rule=>{throw new UnsupportedRuleError(rule)};
export function applyFirstBattleConsumable({actor,target,inventoryIndex,definitionId,rules,rngState,physicalProfile=null},{reject=rejectRule,heal=calculateTroopHealing,abilityItems=nativeAbilityItemIds}={}){
 int(inventoryIndex,3,12,'consumable inventory index');const seed=int(rngState,0,0xffffffff,'rngState');
 if(!Array.isArray(actor.itemSlots)||actor.itemSlots.length!==13)throw new TypeError('Explicit13 item slots required');
 const itemSlot=int(actor.itemSlots[inventoryIndex],0,254,'item slot');
 const instance=actor.statsSource?.itemInstances?.find(x=>x.slotId===itemSlot);
 if(!instance||instance.definitionId!==definitionId)throw new TypeError('Explicit item-instance mapping mismatch');
 let effect,baseChange=null,nextSeed=seed;
 if(definitionId===159||definitionId===160){effect=heal({actor,target,strategyIndex:definitionId===159?34:35,rules,itemMode:true});}
 else if(abilityItems.includes(definitionId)){
  const ability=({176:'統率力',177:'統率力',178:'武力',179:'武力',180:'知力',181:'知力'})[definitionId];
  const base=int(target.statsSource?.baseFields?.[ability],0,255,'base '+ability);
  if(int(target.stats?.[ability],0,ability==='知力'?500:1000,'effective '+ability)>=255)return Object.freeze({applied:false,reason:ability==='知力'?'effective_intelligence_at_seed_cap':'effective_ability_at_seed_cap',rngStateAfterCalculation:seed,itemConsumed:false});
  if(definitionId===179&&base===255)return Object.freeze({applied:false,reason:'base_ability_at_cap',rngStateAfterCalculation:seed,itemConsumed:false});
  const r=drawOriginalRandom(seed,6);nextSeed=r.state;const nominal=5+r.value;const after=Math.min(255,base+nominal);
  baseChange=Object.freeze({ability,before:base,after,nominalIncrease:nominal,increase:after-base});
  effect=Object.freeze({applied:true,baseChange});
 }else reject('active_item_definition');
 if(!effect.applied)return Object.freeze({...effect,itemConsumed:false,rngStateAfterCalculation:seed});
 // Shared family23 caller searches ORIGINAL GLOBAL ID across slots0..12 (EEFC),
 // not the selected bag index or a remapped definition. Jicheng seeds use the same source24416 caller; older-family contracts stay unchanged.
 const consumedInventoryIndex=(['jicheng','qishan','xiping','jieting','hanzhong-retreat','chencang','second-chencang'].includes(physicalProfile)||[159,160].includes(definitionId))?actor.itemSlots.indexOf(itemSlot):inventoryIndex;
 const slots=[...actor.itemSlots];slots[consumedInventoryIndex]=actor.itemStacks?.[consumedInventoryIndex]?.length>1?itemSlot:255;
 return Object.freeze({applied:true,itemConsumed:true,consumedSlotId:itemSlot,consumedInventoryIndex,definitionId,actorItemSlots:Object.freeze(slots),actorFlags16:int(actor.flags16,0,255,'flags16')|128,targetTroops:[159,160].includes(definitionId)?effect.remainingTroops:target.troops,baseChange,effect,rngStateAfterCalculation:nextSeed,requiresStatsRefresh:baseChange!==null});
}

/** Apply a consumable to canonical state; item ownership, range and success gates. */
function consumeBag(actor,index,id){
 if(index>=3)return takeBagItem(actor,index,id);
 actor.itemSlots[index]=255;return id;
}
function applyConsumableBag(actor,result){
 consumeBag(actor,result.consumedInventoryIndex,result.consumedSlotId);
 if(actor.itemSlots.some((id,i)=>id!==result.actorItemSlots[i]))throw new RangeError("stack_consumption_witness");
 return actor.itemSlots;
}
/** All native entry points share the transaction; the caller's scoped class
 * validation, book RNG policy and historic stack operations stay explicit. */
export function resolveConsumableAction({units,actorSlot,targetSlot,inventoryIndex,board,rules,rngState,refreshUnit,configurationScale=1,statsRules,itemInstances,warehouseCounts,physicalProfile=null,kmOffBookDraws=false},{
 books=itemStrategies,targets=consumableTargets,apply=applyFirstBattleConsumable,
 promote=applyFamily26RankPromotion,classChange=applyFamily27ClassChange,
 capture=captureActionPresentation,take=takeBagItem,consume=consumeBag,applyBag=applyConsumableBag,
 resolveBook=resolveStrategyAction,healXp=calculateHealingExperience,growthFor=applyExperience
}={}){
 const dispatch=books(physicalProfile);
 if(!Array.isArray(units)||!board)throw new TypeError('Explicit units and board required');
 const updated=structuredClone(units),bySlot=new Map(updated.map(u=>[u.slotIndex,u]));
 if(bySlot.size!==updated.length)throw new TypeError('Duplicate slots');
 const actor=bySlot.get(actorSlot),target=bySlot.get(targetSlot);
 for(const u of [actor,target])if(!u||u.state15!==2||!u.position||u.troops<=0)throw new RangeError('Actor and target must be alive and on-grid');
 int(inventoryIndex,3,12,'consumable inventory index');const slot=actor.itemSlots?.[inventoryIndex];const definitionId=actor.statsSource?.itemInstances?.find(x=>x.slotId===slot)?.definitionId;
 if(definitionId===undefined)throw new TypeError('Missing item-instance mapping');
 if(!targets({actor,units:updated,width:board.width,height:board.height,inventoryIndex,rules,physicalProfile}).includes(targetSlot))throw new RangeError('Item target outside original item range or side');
 if([175,182,183,184,185,186,187,188,189,190,191,192,193,194].includes(definitionId)){
  const d=statsRules?.itemDefinitions.find(x=>x.definitionId===definitionId);if(d?.family!==(definitionId===175?26:27))throw new TypeError('Reviewed family27 item rules required');
  const r=definitionId===175?promote({entity:target,itemInstances,warehouseCounts,rules:statsRules}):classChange({entity:target,destinationClass:d.primaryMagnitude,itemInstances,warehouseCounts,rules:statsRules});if(!r.applied)return {units:updated,rngState,events:[],applied:false,reason:r.reason};
  const presentation=capture({actor,target,board}),previousClassIndex=target.classIndex,beforeTroops=target.troops,beforeStrategyPoints=target.strategyPoints;
  Object.assign(target,r.entity);take(actor,inventoryIndex,slot);actor.flags16|=128;
  if(typeof refreshUnit!=='function')throw new TypeError('Class change requires stats refresh');Object.assign(target,refreshUnit(structuredClone(target)));if(actor!==target)Object.assign(actor,refreshUnit(structuredClone(actor)));
  if(definitionId!==175){target.troops=Math.min(beforeTroops,target.stats.最大兵数);target.strategyPoints=Math.min(beforeStrategyPoints,target.stats.最大策略値);}
  return {units:updated,rngState,warehouseCounts:r.warehouseCounts,applied:true,events:[{type:'classChanged',actorSlot,targetSlot,definitionIndex:target.definitionIndex,previousClassIndex,classIndex:target.classIndex,equipmentChanges:r.equipmentChanges,beforeTroops,afterTroops:target.troops,beforeStrategyPoints,afterStrategyPoints:target.strategyPoints,definitionId,itemSlotId:slot,source:'battle_item',presentation},{type:'itemConsumed',actorSlot,targetSlot,inventoryIndex,definitionId,consumedSlotId:slot,itemConsumed:true,applied:true,presentationFeedback:'preceding_class_change',presentation}]};
 }
 if(definitionId in dispatch && ![159,160].includes(definitionId)){
  const result=resolveBook({units,actorSlot,targetSlot,strategyIndex:dispatch[definitionId],board,rules,rngState,refreshUnit,configurationScale,physicalProfile,itemUse:{inventoryIndex,definitionId},kmOffBookDraws});
  if(!result.applied)return result;
  const nextActor=result.units.find(u=>u.slotIndex===actorSlot),consumedInventoryIndex=nextActor.itemSlots.indexOf(slot);
  if(consumedInventoryIndex<0)throw new TypeError('Selected global book instance missing after effect');
  consume(nextActor,consumedInventoryIndex,slot);
  if(typeof refreshUnit!=='function')throw new TypeError('Consumed item requires validated passive-stat refresh');
  Object.assign(nextActor,refreshUnit(structuredClone(nextActor)));
  result.events.push({type:'itemConsumed',actorSlot,targetSlot,inventoryIndex,consumedInventoryIndex,definitionId,strategyIndex:dispatch[definitionId],presentationFeedback:'preceding_strategy_effect',consumedSlotId:slot,itemConsumed:true,applied:true,presentation:capture({actor,target,board})});
  return result;
 }
 const presentation=capture({actor,target,board});
 const r=apply({actor,target,inventoryIndex,definitionId,rules,rngState,physicalProfile});
 if(!r.applied)return {units:updated,rngState,events:[],applied:false,reason:r.reason};
 const itemAnimation=[159,160].includes(definitionId)?nativeSupportPrelude(r.rngStateAfterCalculation,definitionId===159?34:35,actor,target):{seed:r.rngStateAfterCalculation,metadata:null};
 applyBag(actor,r);actor.flags16=r.actorFlags16;target.troops=r.targetTroops;
 if(r.baseChange)target.statsSource.baseFields[r.baseChange.ability]=r.baseChange.after;
 if(typeof refreshUnit!=='function')throw new TypeError('Consumed item requires validated passive-stat refresh');
 Object.assign(actor,refreshUnit(structuredClone(actor)));if(actor!==target)Object.assign(target,refreshUnit(structuredClone(target)));
 const events=[{type:'itemConsumed',actorSlot,targetSlot,inventoryIndex,...r,...(itemAnimation.metadata?{strategyIndex:definitionId===159?34:35,afterTroops:r.targetTroops,...itemAnimation.metadata}:{}),presentation}];
 if([159,160].includes(definitionId)){const reward=healXp({attackerSlot:actorSlot,attackerLevel:actor.level,recoveredTroops:r.effect.recovered});
  const previousLevel=actor.level,previousExperience=actor.experience;const growth=growthFor(actor,reward);actor.level=growth.level;actor.experience=growth.experience;
  if(growth.levelsGained){Object.assign(actor,refreshUnit(structuredClone(actor)));events.push({type:'levelUp',slotIndex:actorSlot,previousLevel,level:actor.level});}
  if(reward)events.push({type:'experienceChange',slotIndex:actorSlot,previousLevel,previousExperience,level:actor.level,experience:actor.experience,total:reward});
 }
 return {units:updated,rngState:itemAnimation.seed,events,applied:true,rngScope:'original_algorithm_game_logic_draws_excluding_visual_animation_draws'};
}

/** Original 渡す path 0x36680..0x36724, first empty bag index3..12. */
export function transferCarriedItem({units,actorSlot,targetSlot,inventoryIndex,board,refreshUnit,allowStack=false},{targets=enumerateTargets,find=findBagDestination,stackable=isMappedStackTool,put=putBagItem,take=takeBagItem,capture=captureActionPresentation}={}){
 if(!Array.isArray(units)||!board)throw new TypeError('Explicit units and board required');
 const updated=structuredClone(units),bySlot=new Map(updated.map(u=>[u.slotIndex,u]));
 const actor=bySlot.get(actorSlot),target=bySlot.get(targetSlot);
 if(actorSlot===targetSlot)throw new RangeError('Cannot transfer to self');
 for(const u of [actor,target])if(!u||u.state15!==2||!u.position||u.troops<=0||!Array.isArray(u.itemSlots)||u.itemSlots.length!==13)throw new RangeError('Alive on-grid units with inventory required');
 if(!targets({actor,units:updated,width:board.width,height:board.height,rangeCode:1,sideMask:1}).includes(targetSlot))throw new RangeError('Transfer target outside original friendly range');
 int(inventoryIndex,3,12,'bag inventory index');const itemSlot=int(actor.itemSlots[inventoryIndex],0,254,'item slot');
 const targetIndex=find(target,itemSlot,{allowStack:allowStack&&stackable(actor,itemSlot)});
 if(targetIndex<0)return {units:updated,events:[],applied:false,reason:'target_bag_full'};
 const instance=actor.statsSource?.itemInstances?.find(x=>x.slotId===itemSlot);if(!instance)throw new TypeError('Missing item instance');
 if(!Array.isArray(target.statsSource?.itemInstances))throw new TypeError('Target requires explicit item-instance mapping');
 const existing=target.statsSource.itemInstances.find(x=>x.slotId===itemSlot);
 if(existing&&existing.definitionId!==instance.definitionId)throw new TypeError('Conflicting item-instance identity');
 if(!existing)target.statsSource.itemInstances.push(structuredClone(instance));
 const presentation=capture({actor,target,board});
 put(target,targetIndex,itemSlot,{allowStack:allowStack&&stackable(actor,itemSlot)});take(actor,inventoryIndex,itemSlot);actor.flags16|=128;
 if(typeof refreshUnit!=='function')throw new TypeError('Transfer requires validated passive-stat refresh');
 Object.assign(actor,refreshUnit(structuredClone(actor)));Object.assign(target,refreshUnit(structuredClone(target)));
 return {units:updated,events:[{type:'itemTransferred',actorSlot,targetSlot,itemSlot,inventoryIndex,targetInventoryIndex:targetIndex,presentation}],applied:true};
}
