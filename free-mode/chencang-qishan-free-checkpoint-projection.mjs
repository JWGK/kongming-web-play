// Scope this credit to an admitted source-only exact settled checkpoint.
// Stock native encoder and a separate fresh owner still have to re-admit.
import {chencangQishanManualEligibility} from './chencang-qishan-free-checkpoints.mjs';
import {projectChencangQishanVictory} from './chencang-qishan-free-result-projection.mjs';

export function advanceChencangQishanSnapshot(snapshot,route,receipt,selection) {
  if(chencangQishanManualEligibility(snapshot,route)!=='unlocked')
    throw new RangeError('Exact eligible post-Chencang manual source required');
  const prior=snapshot.origin.persistentState;
  const graph=snapshot.graph.state.carry;
  if(!graph||JSON.stringify(prior)!==JSON.stringify(graph.persistentState)||
     snapshot.origin.lifespan!==graph.lifespan)
    throw new RangeError('Paired storage and live checkpoint resources required');
  const {persistentState,patch}=projectChencangQishanVictory(prior,receipt,selection);
  const successor=structuredClone(snapshot);
  successor.origin.persistentState=persistentState;
  successor.graph.state.carry.persistentState=structuredClone(persistentState);
  if(chencangQishanManualEligibility(successor,route)!=='unlocked')
    throw new RangeError('Changed source Checkpoint');
  return {successor,patch};
}
