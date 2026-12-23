// 14188 checks 0xC3; FB88 draws one bucket from 37 via 4C124,
// then passes the byte at 08080E0E + bucket to the ordinary FC28
// acquisition handler. That handler indexes warehouse/discovery by instance,
// including setting discovery when the instance is full (FC5E..FCA8).
import source from './xinye-source.mjs';
import {drawOriginalRandom} from '../engine/combat.mjs?v=0.73.257-native-animation';
import {acquireScenarioWarehouseItem} from '../engine/scenario-inventory.mjs';

export function drawXinyeCacheItem({rngState,selector,recordIndex,contextId='6:0:0',...inventory}) {
  const table=source.reward.tilePrizes;
  const cacheRecords={'6:0:0':[6,8],'6:0:1':[5,6],'6:0:2':[3,4],'6:0:3':[5],'6:0:4':[10,11,12],'6:0:5':[6,7,8],'6:0:6':[7,8],'6:0:7':[4,5],'6:0:8':[2,3,11,12],'6:0:9':[14,15,16,30,31,32]}[contextId];
  if(selector!==table.selector||!cacheRecords?.includes(recordIndex))throw new RangeError('Wrong Free Xinye cache cursor');
  const rng=drawOriginalRandom(rngState,table.rngUpperExclusive);
  return {rngState:rng.state,bucket:rng.value,
    ...acquireScenarioWarehouseItem({...inventory,itemInstanceId:table.idsInOrder[rng.value]})};
}
