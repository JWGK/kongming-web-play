import {occupancyOf} from './battle-movement.mjs?v=0.73.285';
// 4786C sets priorities for every slot in a partition, including inactive slots.
const lowTroops=u=>u.troops>0&&u.troops<=Math.floor(u.stats.最大兵数/5)*(u.definitionIndex<=235?2:1);
const recoveryTerrain=t=>(t>=7&&t<=9)||t===12||t===13;
export function assignAIPhasePriorities({units,board,allied},readOccupancy=occupancyOf){
  if(typeof allied!=='boolean')throw new TypeError('Explicit allied partition required');
  readOccupancy(board,units);
  const ordered=units.filter(u=>(u.slotIndex<15)===allied).sort((a,b)=>a.slotIndex-b.slotIndex);
  const priorities=new Map(ordered.map(u=>[u.slotIndex,255]));let rank=0;
  const terrain=u=>u.position?board.terrain[u.position.x+board.width*u.position.y]:255;
  for(const predicate of [u=>recoveryTerrain(terrain(u)),u=>u.definitionIndex!==null&&lowTroops(u),()=>true])
    for(const u of ordered)if(priorities.get(u.slotIndex)===255&&predicate(u))priorities.set(u.slotIndex,rank++);
  return units.map(u=>priorities.has(u.slotIndex)?{...u,priority20:priorities.get(u.slotIndex)}:{...u});
}
