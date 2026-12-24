import {createThreeKingdomsFormation} from './three-kingdoms-free-formation.mjs?v=0.73.254';
import {createThreeKingdomsFreeScenarioInventory} from './three-kingdoms-free-scenario.mjs';
import {createBattleAI} from '../engine/battle-ai.mjs?v=0.73.257-native-animation';
import {createFreeThreeKingdomsCandidate} from '../engine/battle-state.mjs?v=0.73.257-native-animation';
import {createThreeKingdomsResultClaim} from './result-receipts.mjs?v=0.73.249';
import {replayItemDefinition} from '../ng-plus/item-catalog.mjs';
import nativeCache from './xinye-source.mjs';
const requireExact=(ok,message)=>{if(!ok)throw new RangeError(message);};
const item=replayItemDefinition(1);
export const threeKingdomsFreeStage=Object.freeze({title:'三國決戰',id:9,context:'6:0:9',victory:'首段擊敗呂蒙及司馬懿，次段消滅所有敵軍',fieldAsset:'assets/chapter5-wugong/map38.png',experienceGrant:150,awardInstance:1});
export function withOriginalThreeKingdomsAward(rules){
 requireExact(rules?.source_rom?.sha256==='acf307942c7dc645cbf66ae13127437de146a2c3ce89d68a55003509f2e97511','Authentic Free 三國決戰 item rules');
 const defs=rules.itemDefinitions.filter(d=>d.definitionId===1);
 const ids=rules.scopeItemDefinitionIds.filter(id=>id===1);
 if(defs.length||ids.length){
  requireExact(defs.length===1&&ids.length===1&&Object.keys(item).length===Object.keys(defs[0]).length&&
    Object.entries(item).every(([k,v])=>defs[0][k]===v),'Conflicting Free 三國決戰 item definition');
  return rules;
 }
 return Object.freeze({...rules,itemDefinitions:Object.freeze([...rules.itemDefinitions,item]),scopeItemDefinitionIds:Object.freeze([...rules.scopeItemDefinitionIds,1])});
}

// Owns both legs of one Free battle; deliberately no persistence authority.
export function createThreeKingdomsPreparation({base,party,statsRules,movementProfiles}={}){
 const rules=withOriginalThreeKingdomsAward(statsRules);
 const formations=[1,2].map(leg=>createThreeKingdomsFormation({leg,base,party,statsRules:rules,movementProfiles}));
 const scenario=createThreeKingdomsFreeScenarioInventory();
 const spec=formations[0].spec;
 function openTactical(ids,{persistentState,cacheStatsRules,strategyRules,seed=0,freeDuelRules}={}){
  const {itemInstances,warehouseCounts,discoveryBytes,currency}=persistentState;
  requireExact(itemInstances[1]?.slotId===1&&itemInstances[1]?.definitionId===1,'Wrong original Free 三國決戰 reward inventory');
  const cacheItemDefinitions=[...rules.itemDefinitions];
  for(const id of nativeCache.reward.tilePrizes.idsInOrder){
   const def=itemInstances[id]?.definitionId;
   if(cacheItemDefinitions.some(d=>d.definitionId===def))continue;
   const entry=cacheStatsRules.itemDefinitions.find(d=>d.definitionId===def);
   requireExact(entry,'Missing Free 三國決戰 cache item'); cacheItemDefinitions.push(entry);
  }
  const selected=[...ids,...Array(spec.capacity-ids.length).fill(null)];
  function options(index){
   const f=formations[index],leg=index+1,data={...base,...f.data,
    rulesVersion:'free-three-kingdoms-leg-'+leg+'-engine-1',scenario,
    nextBattleContext:{...f.data.nextBattleContext,leg,activeGroupStart:index?20:2,header:f.header,itemInstances,cacheItemDefinitions},
    constructor:{...base.constructor,units:f.deploy(ids).units,turnLimit:25,currency,warehouseCounts,discoveryBytes}};
   return {data,strategyRules,adapters:{ai:createBattleAI({rules:data,strategyRules})}};
  }
  const spriteRoster=Object.freeze(formations.flatMap(f=>f.deploy(ids).units));
  let leg=1, legOneTurns=null, engine=createFreeThreeKingdomsCandidate(options(0));
  let state=engine.newGame({seed,freeDuelRules,deploymentSelection:selected});
  const result=createThreeKingdomsResultClaim({inspect:()=>state});
  const permitted=new Set(['advance','acknowledge','select_unit','preview_destination','confirm_destination','cancel','wait',
    'end_player_phase','attack','attack_animated','advance_animated','strategy_animated','item_animated','attack_native_off','advance_native_off','strategy_native_off','item_native_off','begin_attack_targeting','begin_strategy_targeting','strategy','exclusive_strategy','exclusive_animated','exclusive_native_off','begin_item_targeting','item','transfer_item','transfer_stack_item']);
  return Object.freeze({result,inspect:()=>state,descriptionRules:rules,choices:()=>engine.choices(state),leg:()=>leg,legOneTurns:()=>legOneTurns,spriteRoster,
   dispatch(command){
    requireExact(permitted.has(command?.type),'Unsupported Free 三國決戰 command');
    state=engine.reduce(state,command);
    if(leg===1&&state.freeThreeHandoff&&!state.pendingEffects.length){
     const second=createFreeThreeKingdomsCandidate({...options(1),previous:state});
     const advanced=second.newGame({seed:state.initialSeed,rngState:state.rngState,freeDuelRules,deploymentSelection:selected});
     legOneTurns=state.round;engine=second;state=advanced;leg=2;
    }
    return state;
   }});
 }
 return Object.freeze({spec,deploy:formations[0].deploy,openTactical});
}
