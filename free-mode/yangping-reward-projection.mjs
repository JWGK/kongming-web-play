import {allCarriedItemIds,copyItemStacks,replaceItemInventory,validateItemStacks,stackToolFromPool} from "../engine/item-stacks.mjs?v=0.73.249";
// The eligible donor is the exact authenticated post-陽平關 story checkpoint.
// Only the source-supported reward fields can cross the battle/story boundary.
import xinyeSource from './xinye-source.mjs';
const cacheIds = new Set(xinyeSource.reward.tilePrizes.idsInOrder);
const context = '6:0:2';
const kind = 'local-yangping-victory-exit';
const keys = (x, list) => Object.keys(x??{}).sort().join(',') === list;
const integer = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
const need = (ok, why) => { if (!ok) throw new TypeError('陽平關獎勵：'+why); };
const array = (v,n,hi) => Array.isArray(v)&&v.length===n&&v.every(x=>integer(x,0,hi));
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const pendingGraph = 'root2-section1-yangping-aftermath-v1';

function checkCarry(c) {
  need(c?.kind==='yangping-aftermath-carry' && same(c.sourceContext,{root:2,section:1,block:3}) &&
    typeof c.provenance?.battleSave==='string' && Array.isArray(c.persistentState?.party),'非陽平關戰後記錄');
}

function progression(prior, award) {
  need(integer(award.level,prior.level,99)&&integer(award.experience,0,255)&&
    integer(award.lastLearnedStrategyMarker,0,255),'經驗資料不符');
  if (prior.level>=99 || prior.definitionIndex>235) {
    need(award.level===prior.level&&award.experience===prior.experience&&
      award.lastLearnedStrategyMarker===prior.lastLearnedStrategyMarker,'已達上限的武將不能再加經驗');
  } else if(award.level===prior.level) {
    need(award.experience>=prior.experience&&award.lastLearnedStrategyMarker===prior.lastLearnedStrategyMarker,'經驗倒退');
  }
  if(award.level>prior.level||award.experience!==prior.experience)
    need(award.experience<100,'經驗進位不符');
  return {definitionIndex:prior.definitionIndex,level:award.level,experience:award.experience,
    lastLearnedStrategyMarker:award.lastLearnedStrategyMarker};
}

// Only these three actor fields depend on the bonus outside ordinary town
// resource validation. All source identity, class and flags remain native.
export function restoreYangpingRewardBaseline(base,current,phase) {
  if(!Object.hasOwn(current?.provenance??{},'freeYangping'))return base;
  checkCarry(base);checkCarry(current);
  const p=current.provenance.freeYangping;
  need(keys(p,'actors,discovered,version')&&p.version===1&&Array.isArray(p.actors)&&p.actors.length<=236,'獎勵記錄格式不符');
  const out=structuredClone(base);
  let last=-1, kongmingGrowth=0;
  for (const a of p.actors) {
    need(keys(a,'definitionIndex,experience,lastLearnedStrategyMarker,levelGain')&&integer(a.levelGain,0,99)&&
      integer(a.definitionIndex,last+1,235),'重複或不存在的武將');
    last=a.definitionIndex;
    const before=out.persistentState.party.find(u=>u.definitionIndex===last);
    need(before,'原始隊伍沒有該武將');
    const beforeLevel=before.level;
    if(beforeLevel<99){
      Object.assign(before,progression(before,{...a,level:Math.min(99,beforeLevel+a.levelGain)}));
    }else if(a.levelGain>0){
      // A later native story event can add levels after the bonus; preserve
      // the earned remainder but never advance the level past the native cap.
      need(integer(a.experience,0,99)&&integer(a.lastLearnedStrategyMarker,0,255),'上限經驗格式不符');
      before.experience=a.experience;
      before.lastLearnedStrategyMarker=a.lastLearnedStrategyMarker;
    }
    if(last===0)kongmingGrowth=before.level-beforeLevel;
  }
  need(Array.isArray(p.discovered)&&p.discovered.every((id,i)=>cacheIds.has(id)&&
    (i===0||p.discovered[i-1]<id)),'未知或重複的戰場寶物');
  for(const id of p.discovered)out.persistentState.discoveryBytes[id>>3]|=1<<(id&7);
  if(kongmingGrowth>0){
    const owned=new Set(phase?.completedRecordIds??[]);
    for(const record of out.records??[]){
      if(!owned.has(record.recordId))continue;
      const observed=current.records?.find(r=>r.recordId===record.recordId);
      // The story can have issued this native record before or after one or
      // more rewards. Only that historical level, not the record, can differ.
      if(integer(observed?.zhugeLevel,record.zhugeLevel,Math.min(99,record.zhugeLevel+kongmingGrowth)))
        record.zhugeLevel=observed.zhugeLevel;
    }
  }
  out.provenance.freeYangping=structuredClone(p);
  return out;
}

export function isYangpingRewardCheckpoint(entry) {
  if(entry?.kind!=='campaign-story-graph'||entry.graphId!==pendingGraph||entry.chapterId!=='yangping'||entry.state?.receipt)return false;
  if(entry.state?.mode==='flow')return entry.host===null;
  if(entry.state?.mode!=='town'||typeof entry.host!=='string')return false;
  try{
    const native=JSON.parse(entry.host);
    return native?.kind==='town-exploration'&&!native.state?.receipt&&
      ['town','world','townMenu','facility'].includes(native.state?.stage)&&same(native.origin,entry.state.carry);
  }catch{return false;}
}

// This accepts the original one-use holder's victory receipt, not caller
// supplied save bytes. The writer subsequently verifies both story envelopes.
export function applyYangpingReward(entry,receipt,selectedIds) {
  need(isYangpingRewardCheckpoint(entry),'暫不支援此存檔位置');
  const out=structuredClone(entry), c=out.state.carry;
  checkCarry(c);
  const host=out.state.mode==='town'?JSON.parse(out.host):null;
  const p=host?.state.persistentState??c.persistentState, allowed=new Set(selectedIds);
  need(allowed.has(0)&&allowed.size===selectedIds.length&&allowed.size<=15&&
    [...allowed].every(id=>p.party.some(u=>u.definitionIndex===id)),'出陣名單不符');
  need(receipt?.kind===kind&&receipt.contextId===context&&receipt.sourceRecord===7&&receipt.returnCode===7&&
    integer(receipt.rawTurns,1,30)&&receipt.currency===Math.min(50000,p.currency+1400)&&
    array(receipt.warehouseCounts,255,255)&&array(receipt.discoveryBytes,32,255)&&
    Array.isArray(receipt.allies)&&receipt.allies.length<=allowed.size,'勝利獎勵不符');
  need(p.discoveryBytes.every((v,i)=>(v&receipt.discoveryBytes[i])===v),'發現記錄倒退');
  const discovered=new Set(c.provenance.freeYangping?.discovered??[]);
  let newDiscoveries=0;
  for(let id=0;id<256;id++)if((receipt.discoveryBytes[id>>3]&~p.discoveryBytes[id>>3])&(1<<(id&7))){
    need(cacheIds.has(id)&&++newDiscoveries<=2,'寶物發現與戰場不符');discovered.add(id);
  }
  const inventoryCounts = p => {
    const total = [...p.warehouseCounts];
    for(const u of p.party)for(const item of allCarriedItemIds(u))total[item]++;
    return total;
  };
  const previousInventory=inventoryCounts(p);
  const boosts=new Map((c.provenance.freeYangping?.actors??[]).map(a=>[a.definitionIndex,a]));
  const seen=new Set(), slots=new Set();
  for(const a of receipt.allies){
    need(allowed.has(a.definitionIndex)&&!seen.has(a.definitionIndex)&&integer(a.slotIndex,0,14)&&
      !slots.has(a.slotIndex),'獎勵武將與出陣名單不符');
    seen.add(a.definitionIndex);slots.add(a.slotIndex);
    const u=p.party.find(u=>u.definitionIndex===a.definitionIndex);
    need(a.classIndex===u.classIndex&&array(a.itemSlots,u.itemSlots.length,255),'兵種或裝備格式不符');
    const gain=progression(u,a);
    if(u.level!==gain.level||u.experience!==gain.experience||u.lastLearnedStrategyMarker!==gain.lastLearnedStrategyMarker){
      boosts.set(a.definitionIndex,{definitionIndex:a.definitionIndex,
        levelGain:(boosts.get(a.definitionIndex)?.levelGain??0)+gain.level-u.level,
        experience:gain.experience,lastLearnedStrategyMarker:gain.lastLearnedStrategyMarker});
      Object.assign(u,gain);
    }
    replaceItemInventory(u,a,stackToolFromPool(p.itemInstances));
  }
  if(boosts.size||discovered.size)c.provenance.freeYangping={version:1,
    actors:[...boosts.values()].sort((a,b)=>a.definitionIndex-b.definitionIndex),
    discovered:[...discovered].sort((a,b)=>a-b)};
  p.currency=receipt.currency;
  p.warehouseCounts=[...receipt.warehouseCounts];
  p.discoveryBytes=[...receipt.discoveryBytes];
  let acquired=0;
  inventoryCounts(p).forEach((quantity,id)=>{
    if(quantity>previousInventory[id])need(cacheIds.has(id)&&(acquired+=quantity-previousInventory[id])<=2,'道具淨增加超出本關寶物');
  });
  if(host){
    c.persistentState.discoveryBytes=[...p.discoveryBytes];
    for(const a of c.provenance.freeYangping?.actors??[]){
      const originActor=c.persistentState.party.find(u=>u.definitionIndex===a.definitionIndex);
      const liveActor=p.party.find(u=>u.definitionIndex===a.definitionIndex);
      need(originActor&&liveActor&&originActor.classIndex===liveActor.classIndex,'暫未支援城內轉職後的獎勵');
      Object.assign(originActor,{level:liveActor.level,experience:liveActor.experience,
        lastLearnedStrategyMarker:liveActor.lastLearnedStrategyMarker});
    }
    host.origin=structuredClone(c);
    out.host=JSON.stringify(host);
  }
  return out;
}
