import {allCarriedItemIds,copyItemStacks,replaceItemInventory,validateItemStacks,stackToolFromPool} from "../engine/item-stacks.mjs?v=0.73.249";
// Detached reducer-to-host receipt. This grants no access to the story save.
const profile = Object.freeze({
  '6:0:9':Object.freeze({kind:'local-three-kingdoms-victory-exit',id:'free-three-kingdoms-6:0:9',rules:'free-three-kingdoms-leg-2-engine-1',record:33,experience:150}),
  '6:0:8':Object.freeze({kind:'local-changan-victory-exit',id:'free-changan-6:0:8',rules:'free-changan-leg-two-engine-1',record:17,experience:130}),
  '6:0:7':Object.freeze({kind:'local-wuzhang-victory-exit',id:'free-wuzhang-6:0:7',rules:'free-wuzhang-engine-1',record:9,experience:120}),
  '6:0:6':Object.freeze({kind:'local-chencang-qishan-victory-exit',id:'free-chencang-qishan-6:0:6',rules:'free-chencang-qishan-engine-1',record:11,experience:110}),
  '6:0:5':Object.freeze({kind:'local-jieting-victory-exit',id:'free-jieting-6:0:5',rules:'free-jieting-engine-1',record:9,experience:100}),
  '6:0:4':Object.freeze({kind:'local-nanman-total-victory-exit',id:'free-nanman-total-6:0:4',rules:'free-nanman-total-engine-1',record:14,experience:90}),
  '6:0:3':Object.freeze({kind:'local-sanjiang-victory-exit',id:'free-sanjiang-6:0:3',rules:'free-sanjiang-engine-1',record:10,experience:80}),
  '6:0:2':Object.freeze({kind:'local-yangping-victory-exit',id:'free-yangping-6:0:2',rules:'free-yangping-engine-1',record:7,experience:70}),
  '6:0:0':Object.freeze({kind:'local-xinye-victory-exit',id:'free-xinye-6:0:0',rules:'free-xinye-engine-1',record:9,experience:50}),
  '6:0:1':Object.freeze({kind:'local-yizhou-victory-exit',id:'free-yizhou-6:0:1',rules:'free-yizhou-engine-1',record:9,experience:60}),
});
const freeze = value => {
  if(value && typeof value === 'object' && !Object.isFrozen(value)){
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
};
function ready(state,ctx,p) {
  return state?.scenarioId===p.id&&state.rulesVersion===p.rules&&
    state.phase==='settled'&&state.terminal==='victory'&&state.settlement?.outcome==='victory'&&
    state.settlement.bonusExperience===p.experience&&state.settlement.rawTurns===state.rawTurn&&
    state.settlement.currency===state.currency&&state.scenario?.vm===null&&
    state.scenario.groupStart===p.record&&state.pendingEffects.length===0&&
    state.freeModeExit?.contextId===ctx&&state.freeModeExit.recordIndex===p.record&&
    state.freeModeExit.returnCode===7&&state.freeModeExit.outcome==='victory';
}
function create(contextId,{inspect}={}) {
  if(typeof inspect!=='function')throw new TypeError('Expected owning tactical reader');
  const p=profile[contextId];
  let accepted=false,revoked=false;
  function accept(){
    if(accepted||revoked)return null;
    const state=inspect();
    if(!ready(state,contextId,p))return null;
    const {activeSlots,rawTurns,currency}=state.settlement;
    const allySlots=state.units.slice(0,15).filter(u=>u.definitionIndex!==null).map(u=>u.slotIndex);
    const allies=allySlots.map(i=>{
      const u=state.units[i];
      return {slotIndex:i,definitionIndex:u.definitionIndex,level:u.level,experience:u.experience,
        classIndex:u.classIndex,lastLearnedStrategyMarker:u.lastLearnedStrategyMarker,itemSlots:[...u.itemSlots],...copyItemStacks(u)};
    });
    const receipt=freeze({kind:p.kind,contextId,sourceRecord:p.record,returnCode:7,
      rawTurns,currency,allies,warehouseCounts:[...state.warehouseCounts],discoveryBytes:[...state.discoveryBytes]});
    accepted=true;
    return receipt;
  }
  return Object.freeze({canAccept:()=>!accepted&&!revoked&&ready(inspect(),contextId,p),accept,revoke(){revoked=true;}});
}
export const createXinyeResultClaim=options=>create('6:0:0',options);
export const createYizhouResultClaim=options=>create('6:0:1',options);

export const createYangpingResultClaim=options=>create('6:0:2',options);

export const createSanjiangResultClaim=options=>create('6:0:3',options);

export const createNanmanTotalResultClaim=options=>create('6:0:4',options);

export const createJietingResultClaim=options=>create('6:0:5',options);

export const createWuzhangResultClaim=options=>create('6:0:7',options);
export const createChencangQishanResultClaim=options=>create('6:0:6',options);

export const createChanganResultClaim=options=>create('6:0:8',options);

export const createThreeKingdomsResultClaim=options=>create('6:0:9',options);
