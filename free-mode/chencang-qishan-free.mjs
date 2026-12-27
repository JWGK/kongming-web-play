import {withFreeEnemyRanks} from '../engine/free-enemy-ranks.mjs?v=0.73.271-held-items';
import {createBattleAI} from '../engine/battle-ai.mjs?v=0.73.271-held-items';
import {createChencangQishanFreeScenarioInventory} from './chencang-qishan-free-scenario.mjs';
import {createFreeChencangQishanTacticalCandidate} from '../engine/battle-state.mjs?v=0.73.271-held-items';
import original from './chencang-qishan-free-source.mjs';
import xinyeSource from './xinye-source.mjs';
import {createChencangQishanResultClaim} from './result-receipts.mjs?v=0.73.249';
import {constructVariantUnits, preparationSpec} from '../engine/battle-variants.mjs?v=0.73.254';
import {readCampaignRecordBits} from '../engine/campaign-records.mjs';
import {refreshUnit} from '../engine/battle-stats.mjs';

const pin = original.source.romSha256;
const freeze = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
};
const expect = (ok, why) => { if (!ok) throw new RangeError(why); };
const integer = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const source = freeze(original);
const {constructor: ctor, map} = source;
const reward={tilePrizes:xinyeSource.reward.tilePrizes};
export const chencangQishanFreeStage = freeze({
  id:6, context:'6:0:6', title:'陳倉・祁山', source:source.source, victory:'全滅敵軍部隊',
  turnLimit:ctor.allyHeader[1], fixedLeader:0, optionalCapacity:14,
  fieldAsset:'assets/chencang/map-1ea9cd94de3a3c897242.png', openingBgm:4, victoryBgm:13, defeatBgm:14,
  currencyGrant:0, awardInstance:117, currencyCap:50000, experienceGrant:110,
});
// Only use a verified, already-selected manual save's native ledger. This helper
// does not authenticate raw saves, create System5 data, or infer unlocks from progress.
export function chencangQishanUnlockStatus(nativeRecordState) {
  try {
    return readCampaignRecordBits(nativeRecordState,'unlockSlots',48,1)?'unlocked':'locked';
  } catch (error) {
    return error instanceof RangeError && error.message === 'Source record condition is unknown'?'unconfirmed':'invalid';
  }
}

function engineRow(row, enemy) {
  return {
    row_index:row.row, definition:row.definition, x:row.x, y:row.y,
    allocation_selector:enemy?0:row.allocation, condition_enabled:row.condition!==0,
    condition_flag:row.flag, direction_source:row.direction, hidden:row.hidden,
    ...enemy&&{control_mode:row.control, target_argument_u16:row.target, class_source:row.cls,
      level_source:row.level, trailing_bytes:[...row.aux]},
  };
}
function enemyTemplate(row, statsRules) {
  const actor = source.actorDefinitions[row.definition];
  expect(actor?.id===row.definition, 'Unknown source enemy');
  const [strength, leadership, intelligence] = actor.base;
  return refreshUnit({
    definitionIndex:actor.id, nameJa:actor.nameJa, classIndex:row.cls, level:row.level,
    experience:0, lastLearnedStrategyMarker:0, entityControlClass:ctor.control9.includes(row.definition)?9:1,
    itemSlots:Array(13).fill(255), status24:2, status25:2, status26:0,
    statsSource:{baseFields:{武力:strength,統率力:leadership,知力:intelligence},
      sourceField08:actor.sourceField08,itemInstances:[{slotId:255,definitionId:255}]},
  },statsRules);
}
// Data consumed by the published variant constructor. Inputs have to come from
// the actual selected-save owner later; this detached constructor never loads/writes storage.
export function createChencangQishanPreparation({base,nextCatalog,statsRules,movementProfiles,party}={}) {
  ({statsRules,movementProfiles}=withFreeEnemyRanks(statsRules,movementProfiles,party));
  expect(base?.sourceRomSha256===pin && nextCatalog?.sourceRomSha256===pin && statsRules?.source_rom?.sha256===pin,'Wrong stock source identity');
  expect(nextCatalog.board.width===map.width && nextCatalog.board.height===map.height &&
    same(nextCatalog.board.terrain,map.terrain),'Stock Map 29 terrain mismatch');
  for(const id of new Set(source.enemy.map(r=>r.cls))) {
    expect(statsRules.classes.some(c=>c.classIndex===id)&&movementProfiles.some(m=>m.classIndex===id),
      'Missing original 陳倉・祁山 class '+id);
  }
  const tacticalStats=structuredClone(statsRules), tacticalMovement=structuredClone(movementProfiles);
  expect(Array.isArray(party)&&party.length>0&&party.length<=236&&party.every(p=>integer(p?.definitionIndex,0,235)),'Invalid carried allies');
  const partyIds=party.map(a=>a.definitionIndex);
  expect(new Set(partyIds).size===partyIds.length,'Duplicate ally definition');
  const blocked=new Set([...ctor.control9,...source.enemy.map(a=>a.definition)]);
  const allowed=party.filter(a=>!blocked.has(a.definitionIndex)&&[0,6].includes(a.entityControlClass));
  expect(allowed.some(a=>a.definitionIndex===0),'Missing deployed 孔明');
  const empty=base.constructor.units.find(u=>u.definitionIndex===null);
  expect(empty,'Stock empty slot required');
  const data={
    purpose:base.purpose,sourceRomSha256:pin, board:structuredClone(nextCatalog.board),
    nextBattleContext:{contextId:'6:0:6',mapIndex:29,sceneMode:map.scene},
    variant:{id:'6:0:6',scenarioBlock:6,entryFlags:Array(256).fill(false),friendlyRows:source.ally.map(a=>engineRow(a,false)),
      enemyRows:source.enemy.map(a=>engineRow(a,true))},
    statsRules:tacticalStats,movementProfiles:tacticalMovement,
    playerDefinitionPool:allowed.map(a=>a.definitionIndex),
    entityTemplates:[...structuredClone(allowed),...source.enemy.map(a=>enemyTemplate(a,tacticalStats))],
    emptyUnits:Array.from({length:45},(_,slotIndex)=>({...structuredClone(empty),slotIndex})),
  };
  const spec=freeze(preparationSpec(data));
  function deploy(selectedIds) {
    expect(Array.isArray(selectedIds)&&selectedIds.length<=14&&Array.from({length:selectedIds.length},(_,i)=>Object.hasOwn(selectedIds,i)&&spec.optionalDefinitions.includes(selectedIds[i])).every(Boolean),'Invalid ally selection');
    const {units,rows}=constructVariantUnits(data,selectedIds);
    return freeze({stage:chencangQishanFreeStage,board:structuredClone(data.board),units,rows,selectedIds:[...selectedIds]});
  }
  function tacticalSetup(selectedIds,{persistentState,cacheStatsRules}={}) {
    const deployment=deploy(selectedIds);
    const {currency,warehouseCounts,discoveryBytes,itemInstances}=persistentState??{};
    expect(integer(currency,0,50000)&&warehouseCounts?.length===255&&discoveryBytes?.length===32&&
      itemInstances?.length===255, 'Validated ChencangQishan persistent state required');
    expect(cacheStatsRules?.source_rom?.sha256===pin, 'Free ChencangQishan cache definition source required');
    const award=source.itemAward.nativeInstance;
    expect(itemInstances[award]?.slotId===award&&itemInstances[award]?.definitionId===117,'Unknown original 絶影 award instance');
    const drawDefinitions=new Set([...reward.tilePrizes.idsInOrder,award].map(id=>itemInstances[id]?.definitionId));
    const cacheItemDefinitions=structuredClone(statsRules.itemDefinitions);
    for(const definitionId of drawDefinitions) {
      if(cacheItemDefinitions.some(d=>d.definitionId===definitionId))continue;
      const definition=cacheStatsRules.itemDefinitions.find(d=>d.definitionId===definitionId)??(definitionId===source.itemAward.definition.definitionId?source.itemAward.definition:null);
      expect(definition, 'Unverified Free ChencangQishan cache item definition');
      cacheItemDefinitions.push(structuredClone(definition));
    }
    const [retreatLocked,turnLimit,,,victoryEnabled,a,b,,defeatEnabled,c,d]=ctor.allyHeader;
    const header={turn_limit:turnLimit,scene_boolean_01c6:!!retreatLocked,
      death_conditions:{victoryEnabled:!!victoryEnabled,victoryDefinition:a|(b<<8),
        defeatEnabled:!!defeatEnabled,defeatDefinition:c|(d<<8)}};
    const tacticalData={...data,rulesVersion:'free-chencang-qishan-engine-1',scenario:createChencangQishanFreeScenarioInventory(),
      terrainDefense:structuredClone(base.terrainDefense),weatherThresholds:structuredClone(base.weatherThresholds),
      classGroups:structuredClone(base.classGroups),
      constructor:{...structuredClone(base.constructor),units:structuredClone(deployment.units),
        turnLimit,currency,warehouseCounts:[...warehouseCounts],discoveryBytes:[...discoveryBytes]},
      nextBattleContext:{...data.nextBattleContext,activeGroupStart:2,header,cacheItemDefinitions,itemInstances:structuredClone(itemInstances)},
    };
    const selected=[...deployment.selectedIds,...Array(spec.capacity-deployment.selectedIds.length).fill(null)];
    return freeze({tacticalData,selected});
  }
  function openTactical(selectedIds,{strategyRules,seed=0,freeDuelRules,...options}={}) {
    const {tacticalData,selected}=tacticalSetup(selectedIds,options);
    const {newGame,reduce,choices}=createFreeChencangQishanTacticalCandidate({data:tacticalData,strategyRules,
      adapters:{ai:createBattleAI({rules:tacticalData,strategyRules})}});
    let state=newGame({seed,freeDuelRules,deploymentSelection:selected});
    return Object.freeze({
      result:createChencangQishanResultClaim({inspect:()=>state}),
      inspect:()=>state,descriptionRules:tacticalData.statsRules,
      choices:()=>choices(state),
      dispatch(command) {
        expect(['advance','acknowledge','select_unit','preview_destination','confirm_destination','cancel','wait','end_player_phase','attack','attack_animated','advance_animated','strategy_animated','item_animated','attack_native_off','advance_native_off','strategy_native_off','item_native_off','begin_attack_targeting','begin_strategy_targeting','strategy','exclusive_strategy','exclusive_animated','exclusive_native_off','begin_item_targeting','item','transfer_item','transfer_stack_item'].includes(command?.type),
          'Free ChencangQishan command not enabled in this candidate');
        state=reduce(state,command);
        return state;
      },
    });
  }
  return Object.freeze({spec,deploy,tacticalSetup,openTactical});
}
