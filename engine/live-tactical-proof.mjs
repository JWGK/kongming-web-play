// An owner may reuse only the exact tactical snapshots it already checked and froze.
export function createLiveTacticalProof(freeze){
  if(typeof freeze!=="function")throw new TypeError("Original immutable tactical publication required");
  const verified=new WeakSet();
  return Object.freeze({
    has:state=>verified.has(state),
    publish(checked){
      const state=freeze(checked);
      if(!state||!Object.isFrozen(state))throw new TypeError("A validated, frozen tactical state is required");
      verified.add(state);
      return state;
    }
  });
}
