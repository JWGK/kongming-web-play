import {allCarriedItemIds,copyItemStacks,replaceItemInventory,validateItemStacks,stackToolFromPool} from "../engine/item-stacks.mjs?v=0.73.249";
// Only this exact original save point can serve this game's Free Mode donor.
// The inherited battle and story provenance is validated by the stock graph owner.
import xinye from './xinye-source.mjs';
const cache=new Set(xinye.reward.tilePrizes.idsInOrder);
const grantIds=new Set([...cache,167]);
const key='freeNanmanTotal';
export const nanmanTotalGraph='root3-section0-nanman-resolution-v1';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const need=(ok,why)=>{if(!ok)throw new TypeError('南蠻總力戰獎勵：'+why);};
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const dense=(x,n,min,max)=>Array.isArray(x)&&x.length===n&&
  Array.from({length:n},(_,i)=>integer(x[i],min,max)).every(Boolean);
const keys=(x,k)=>Object.keys(x??{}).sort().join(',')===k;
const ctx={root:3,section:0,block:10};
function checkCarry(c) {
  need(c?.kind==='campaign-story-continuation-carry'&&same(c.sourceContext,{root:3,section:0,block:6})&&
    same(c.targetContext,ctx)&&typeof c.provenance?.battleSave==='string'&&typeof c.provenance?.storyOriginCheckpoint==='string'&&
    Array.isArray(c.persistentState?.party)&&c.persistentState.itemInstances?.[167]?.slotId===167&&
    c.persistentState.itemInstances[167].definitionId===167,'非指定原作戰後記錄');
}
export function isNanmanTotalRewardCheckpoint(entry){
  return entry?.kind==='campaign-story-graph'&&entry.chapterId==='nanman-resolution'&&
    entry.graphId===nanmanTotalGraph&&entry.host===null&&entry.state?.receipt===null&&
    entry.state.mode==='flow'&&entry.state.index===0&&entry.state.saveUi==='prompt'&&
    /^second-original-save-(high|middle|low)-(alive|dead)$/.test(entry.state.node);
}
function inventory(persistent){
  const counts=[...persistent.warehouseCounts];
  for(const u of persistent.party)for(const item of allCarriedItemIds(u))counts[item]++;
  return counts;
}
function present(x){
  return {definitionIndex:x.definitionIndex,level:x.level,experience:x.experience,
    lastLearnedStrategyMarker:x.lastLearnedStrategyMarker,itemSlots:[...x.itemSlots],...copyItemStacks(x)};
}
function validateProgress(prior,after,isTool){
  validateItemStacks(after,isTool);
  need(integer(after.level,prior.level,99)&&integer(after.experience,0,255)&&
    integer(after.lastLearnedStrategyMarker,0,255)&&dense(after.itemSlots,prior.itemSlots.length,0,255),'武將資料不符');
  if(after.level===prior.level)need(after.experience>=prior.experience&&
    after.lastLearnedStrategyMarker===prior.lastLearnedStrategyMarker,'武將經驗倒退');
  if(prior.level>=99||prior.definitionIndex>235)need(after.level===prior.level&&after.experience===prior.experience&&
    after.lastLearnedStrategyMarker===prior.lastLearnedStrategyMarker,'武將已達經驗上限');
  if(after.level!==prior.level||after.experience!==prior.experience)need(after.experience<100,'武將經驗進位不符');
}
function validateLoot(before,after,plays){
  let cached=0;
  const a=inventory(before),b=inventory(after);
  need(before.discoveryBytes.every((v,i)=>(v&after.discoveryBytes[i])===v),'道具發現倒退');
  for(let id=0;id<255;id++){
    const newBit=(after.discoveryBytes[id>>3]&~before.discoveryBytes[id>>3])&(1<<(id&7));
    const delta=b[id]-a[id];
    if(newBit||delta>0)need(grantIds.has(id),'取得非本關道具');
    if(delta>0) {
      need((after.discoveryBytes[id>>3]&(1<<(id&7)))!==0,'道具欠缺發現紀錄');
      if(id===167)need(delta<=plays,'神仙丹超出本關數量');
      else cached+=delta;
    }
    if(after.warehouseCounts[id]>99)need(after.warehouseCounts[id]<=before.warehouseCounts[id],'倉庫上限被改動');
  }
  need(cached<=3*plays&&!(after.discoveryBytes[31]&~before.discoveryBytes[31]&128),'寶物超出本關寶物格數量');
}
export function applyNanmanTotalReward(entry,receipt,selected,stockCarry){
  need(isNanmanTotalRewardCheckpoint(entry),'暫不支援此存檔位置');
  const out=structuredClone(entry),c=out.state.carry;
  checkCarry(c);checkCarry(stockCarry);
  const prior=c.persistentState,stock=stockCarry.persistentState;
  need(c.nativeRecordState.unlockSlots!==undefined&&stockCarry.lifespan===c.lifespan&&
    stockCarry.sourceCampaignWord16===c.sourceCampaignWord16,'原作紀錄不符');
  const allowed=new Set(selected);
  need(allowed.has(0)&&allowed.size===selected.length&&allowed.size<=15&&
    [...allowed].every(id=>prior.party.some(u=>u.definitionIndex===id)),'出陣名單不符');
  need(receipt?.kind==='local-nanman-total-victory-exit'&&receipt.contextId==='6:0:4'&&receipt.sourceRecord===14&&
    receipt.returnCode===7&&integer(receipt.rawTurns,1,25)&&receipt.currency===prior.currency&&
    dense(receipt.warehouseCounts,255,0,255)&&dense(receipt.discoveryBytes,32,0,255)&&
    Array.isArray(receipt.allies)&&receipt.allies.length<=allowed.size,'勝利獎勵不符');
  const before=structuredClone(prior), actors=new Set(),slots=new Set();
  for(const a of receipt.allies){
    need(allowed.has(a.definitionIndex)&&!actors.has(a.definitionIndex)&&integer(a.slotIndex,0,14)&&!slots.has(a.slotIndex),'受獎者不符');
    actors.add(a.definitionIndex);slots.add(a.slotIndex);
    const target=prior.party.find(u=>u.definitionIndex===a.definitionIndex);
    need(a.classIndex===target.classIndex,'兵種不符');validateProgress(target,a,stackToolFromPool(prior.itemInstances));Object.assign(target,present(a));replaceItemInventory(target,a,stackToolFromPool(prior.itemInstances));
  }
  prior.warehouseCounts=[...receipt.warehouseCounts];prior.discoveryBytes=[...receipt.discoveryBytes];
  need((prior.discoveryBytes[167>>3]&(1<<(167&7)))!==0,'未完成神仙丹結算');
  validateLoot(before,prior,1);
  const plays=(c.provenance[key]?.plays??0)+1;need(integer(plays,1,65535),'獎勵記錄數超出上限');
  const party=prior.party.map(present).filter(u=>!same(u,present(stock.party.find(a=>a.definitionIndex===u.definitionIndex))))
    .sort((a,b)=>a.definitionIndex-b.definitionIndex);
  const warehouse=prior.warehouseCounts.flatMap((quantity,id)=>quantity===stock.warehouseCounts[id]?[]:[[id,quantity]]);
  const discoveries=prior.discoveryBytes.flatMap((v,i)=>Array.from({length:8},(_,j)=>8*i+j).filter(id=>
    v&~stock.discoveryBytes[i]&(1<<(id&7))));
  c.provenance[key]={version:1,plays,party,warehouse,discoveries};
  return out;
}
export function hasNanmanTotalProjection(carry){return Object.hasOwn(carry?.provenance??{},key);}
export function restoreNanmanTotalRewardBaseline(baseline,carry,phase,receipt){
  if(!hasNanmanTotalProjection(carry))return baseline;
  checkCarry(baseline);checkCarry(carry);
  need(same(phase?.context,ctx)&&phase.currentCity===7&&receipt===null&&
    Array.isArray(phase.grantedItemInstanceIds)&&phase.grantedItemInstanceIds.length<=1&&
    phase.grantedItemInstanceIds.every(i=>i===174),'獎勵只適用於原作第二存檔點及其後續');
  const out=structuredClone(baseline),p=out.persistentState;
  // Ir has already restored the authenticated origin and applied the source
  // mutations/discovery bits. Its ordinary resource validator adds this one count.
  if(phase.grantedItemInstanceIds.length&&p.warehouseCounts[174]<99)p.warehouseCounts[174]++;
  const previous=structuredClone(p),patch=carry.provenance[key];
  need(keys(patch,'discoveries,party,plays,version,warehouse')&&patch.version===1&&integer(patch.plays,1,65535)&&
    Array.isArray(patch.party)&&patch.party.length<=p.party.length&&Array.isArray(patch.warehouse)&&patch.warehouse.length<=255&&
    Array.isArray(patch.discoveries)&&patch.discoveries.length<=grantIds.size,'獎勵記錄格式不符');
  let last=-1;
  for(const a of patch.party){
    need(keys(a,a.itemStacks===undefined?'definitionIndex,experience,itemSlots,lastLearnedStrategyMarker,level':'definitionIndex,experience,itemSlots,itemStacks,lastLearnedStrategyMarker,level')&&integer(a.definitionIndex,last+1,235),'武將記錄不符');
    last=a.definitionIndex;
    const target=p.party.find(u=>u.definitionIndex===a.definitionIndex);
    need(target,'原隊伍缺少該武將');validateProgress(target,a,stackToolFromPool(p.itemInstances));Object.assign(target,present(a));replaceItemInventory(target,a,stackToolFromPool(p.itemInstances));
  }
  last=-1;
  for(const a of patch.warehouse){
    need(Array.isArray(a)&&a.length===2&&integer(a[0],last+1,254)&&integer(a[1],0,255),'倉庫記錄不符');
    last=a[0];p.warehouseCounts[last]=a[1];
  }
  last=-1;
  for(const id of patch.discoveries){
    need(integer(id,last+1,254)&&grantIds.has(id),'寶物記錄不符');
    last=id;p.discoveryBytes[id>>3]|=1<<(id&7);
  }
  need((p.discoveryBytes[167>>3]&(1<<(167&7)))!==0,'獎勵發現記錄欠缺神仙丹');
  validateLoot(previous,p,patch.plays);
  out.provenance[key]=structuredClone(patch);
  return out;
}
export const verifyNanmanTotalProjectedResources=(carry,expected)=>
  same(carry.persistentState,expected.persistentState)&&carry.rngState===expected.rngState&&
  same(carry.campaignEntityOverrides,expected.campaignEntityOverrides);
