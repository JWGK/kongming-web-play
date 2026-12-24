import source from './changan-free-formation-source.mjs';
import {createChanganFormation} from './changan-free-formation.mjs?v=0.73.254';
import {createChanganFreeScenarioInventory} from './changan-free-scenario.mjs';
import {createBattleAI} from '../engine/battle-ai.mjs?v=0.73.257-native-animation';
import {createFreeChanganLegOneCandidate,createFreeChanganLegTwoCandidate} from '../engine/battle-state.mjs?v=0.73.257-native-animation';
import {createChanganResultClaim} from './result-receipts.mjs?v=0.73.249';
import {replayItemDefinition} from '../ng-plus/item-catalog.mjs';
import nativeCache from './xinye-source.mjs';
const requireExact=(ok,message)=>{if(!ok)throw new RangeError(message);};
const item=replayItemDefinition(126);
const {romOffset,slotId,...native}=source.award;
requireExact(romOffset==='0x8284c'&&slotId===126&&Object.entries(native).every(([k,v])=>item?.[k]===v),'Exact Free 長安 reward item');
export const changanFreeStage=Object.freeze({title:'長安',id:8,context:'6:0:8',victory:'首段擊退司馬懿，次段消滅所有敵軍',fieldAsset:'assets/chapter5-second-changan-battle/map45.png',experienceGrant:130,awardInstance:126});
export function withOriginalChanganRewardItem(rules){
 requireExact(rules?.source_rom?.sha256==='acf307942c7dc645cbf66ae13127437de146a2c3ce89d68a55003509f2e97511','Authentic Free 長安 item rules');
 const defs=rules.itemDefinitions.filter(d=>d.definitionId===126);
 const ids=rules.scopeItemDefinitionIds.filter(id=>id===126);
 if(defs.length||ids.length){
  requireExact(defs.length===1&&ids.length===1&&Object.keys(item).length===Object.keys(defs[0]).length&&
    Object.entries(item).every(([k,v])=>defs[0][k]===v),'Conflicting Free 長安 item definition');
  return rules;
 }
 return Object.freeze({...rules,itemDefinitions:Object.freeze([...rules.itemDefinitions,item]),scopeItemDefinitionIds:Object.freeze([...rules.scopeItemDefinitionIds,126])});
}

// Owns both legs of one Free battle; deliberately no persistence authority.
export function createChanganPreparation({base,party,statsRules,movementProfiles}={}){
 const rules=withOriginalChanganRewardItem(statsRules);
 const formations=[1,2].map(leg=>createChanganFormation({leg,base,party,statsRules:rules,movementProfiles}));
 const scenario=createChanganFreeScenarioInventory();
 const spec=formations[0].spec;
 function openTactical(ids,{persistentState,cacheStatsRules,strategyRules,seed=0,freeDuelRules}={}){
  const {itemInstances,warehouseCounts,discoveryBytes,currency}=persistentState;
  requireExact(itemInstances[126]?.slotId===126&&itemInstances[126]?.definitionId===126,'Wrong original Free 長安 reward inventory');
  const cacheItemDefinitions=[...rules.itemDefinitions];
  for(const id of nativeCache.reward.tilePrizes.idsInOrder){
   const def=itemInstances[id]?.definitionId;
   if(cacheItemDefinitions.some(d=>d.definitionId===def))continue;
   const entry=cacheStatsRules.itemDefinitions.find(d=>d.definitionId===def);
   requireExact(entry,'Missing Free 長安 cache item'); cacheItemDefinitions.push(entry);
  }
  const selected=[...ids,...Array(spec.capacity-ids.length).fill(null)];
  function options(index){
   const f=formations[index],leg=index+1,data={...base,...f.data,
    rulesVersion:index?'free-changan-leg-two-engine-1':'free-changan-leg-one-engine-1',scenario,
    nextBattleContext:{...f.data.nextBattleContext,leg,activeGroupStart:index?11:2,header:f.header,itemInstances,cacheItemDefinitions},
    constructor:{...base.constructor,units:f.deploy(ids).units,turnLimit:25,currency,warehouseCounts,discoveryBytes}};
   return {data,strategyRules,adapters:{ai:createBattleAI({rules:data,strategyRules})}};
  }
  const spriteRoster=Object.freeze([...formations[0].deploy(ids).units,...formations[1].deploy(ids).units]);
  let leg=1, legOneTurns=null, engine=createFreeChanganLegOneCandidate(options(0));
  // Original fresh Free 長安 first selector/deployment reaches Map45 with action context 00.
  let state=engine.newGame({seed,freeDuelRules,strategyContextIndex:0,deploymentSelection:selected});
  const result=createChanganResultClaim({inspect:()=>state});
  const permitted=new Set(['advance','acknowledge','select_unit','preview_destination','confirm_destination','cancel','wait',
    'end_player_phase','attack','attack_animated','advance_animated','strategy_animated','item_animated','attack_native_off','advance_native_off','strategy_native_off','item_native_off','begin_attack_targeting','begin_strategy_targeting','strategy','exclusive_strategy','exclusive_animated','exclusive_native_off','begin_item_targeting','item','transfer_item','transfer_stack_item']);
  return Object.freeze({result,inspect:()=>state,descriptionRules:rules,choices:()=>engine.choices(state),leg:()=>leg,legOneTurns:()=>legOneTurns,spriteRoster,
   dispatch(command){
    requireExact(permitted.has(command?.type),'Unsupported Free 長安 command');
    state=engine.reduce(state,command);
    if(leg===1&&state.freeChanganHandoff&&!state.pendingEffects.length){
     const second=createFreeChanganLegTwoCandidate({...options(1),previous:state});
     const advanced=second.newGame({seed:state.initialSeed,rngState:state.rngState,freeDuelRules,strategyContextIndex:state.strategyContextIndex,deploymentSelection:selected});
     legOneTurns=state.round;engine=second;state=advanced;leg=2;
    }
    return state;
   }});
 }
 return Object.freeze({spec,deploy:formations[0].deploy,openTactical});
}
