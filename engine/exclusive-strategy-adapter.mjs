import {nativePhysicalAnimationActive} from './physical-animation-mode.mjs?v=0.73.257-native-animation';
import {exclusiveLearnedStrategies,exclusiveStrategyTargets,resolveExclusiveStrategy} from './exclusive-strategies.mjs?v=0.73.257-native-animation';
export function exclusiveRowsForState(state,unit,context){
 return exclusiveLearnedStrategies({unit,context,flags:state.scenario.flags}).map(row=>({...row,exclusive:true,targets:row.usable?exclusiveStrategyTargets({actor:unit,units:state.units,strategyIndex:row.strategyIndex}):[]}));
}
export function exclusiveStateAction(state,unit,command,context,refresh){
 if(!unit)throw new RangeError('Exclusive strategy requires selected unit');
 return resolveExclusiveStrategy({units:state.units,actorSlot:unit.slotIndex,strategyIndex:command.strategyIndex,targetSlot:command.targetSlot===255?null:command.targetSlot,weatherChoice:command.weatherChoice===2?null:command.weatherChoice,context,flags:state.scenario.flags,weather:state.weather,rngState:state.rngState,animationOn:nativePhysicalAnimationActive(),refreshUnit:refresh});
}
export function consumeExclusiveState(state,result,consume){
 const units=structuredClone(result.deferredUnits);
 for(const req of result.retreatRequests)units[req.slotIndex].troops=0;
 state.weather=result.weather;
 const value=consume(state,{...result,units});
 // Native inactive HP is retained in deathCandidate receipt; existing scenario proof requires zero HP for removed field units.
 return value;
}
