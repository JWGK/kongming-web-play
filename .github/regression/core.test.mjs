import test from 'node:test';
import assert from 'node:assert/strict';
import {createCampaignStorage} from '../../campaign-storage.mjs';
import {recordTextChecksum} from '../../entry/local-record-codec.mjs';
import {advanceOriginalLcg,advanceOffPhysicalHpDisplay} from '../../engine/original-rng.mjs';
import {drawOriginalRandom} from '../../engine/combat.mjs';
import {advanceNativePhysicalPrelude,withNativePhysicalAnimation,nativePhysicalAnimationActive,nativeBattleRulesActive,encodeNativeBattleCommand} from '../../engine/physical-animation-mode.mjs?v=0.73.257-native-animation';
import {targetingCoordinates,enumerateTargets} from '../../engine/targeting.mjs';
import {occupancyOf} from '../../engine/battle-movement.mjs';
import {rankPromotionEligibility} from '../../engine/rank-promotion-eligibility.mjs';
import {partitionKnownCampaignEntities,persistentEntityFields} from '../../engine/campaign-handoff.mjs';
import {maxPreviewMask,maxClearMask} from '../../free-mode/max-progress-meta.mjs';
import {bagStack,putBagItem,takeBagItem,findBagDestination} from '../../engine/item-stacks.mjs';
import {unit,board} from './fixtures.mjs';

test('Native LCG is deterministic; visual draws preserve exact 150/30-step policy',()=>{
 const ref=(seed,count)=>{let s=BigInt(seed);for(let i=0;i<count;i++)s=(s*1103515245n+12345n)&0xffffffffn;return Number(s);};
 for(const seed of [0,1,17,65535,65536,0x12345678,0xffffffff]){
  for(const bound of [2,16,100,32768])assert.deepEqual(advanceOriginalLcg(seed,bound),{value:(ref(seed,1)>>>16&32767)%bound,state:ref(seed,1)});
  for(const bound of [0,1])assert.deepEqual(drawOriginalRandom(seed,bound),{value:0,state:seed});
  assert.equal(advanceNativePhysicalPrelude(seed),ref(seed,150));assert.equal(advanceOffPhysicalHpDisplay(seed),ref(seed,30));
 }
 assert.equal(nativeBattleRulesActive(),false);
 assert.throws(()=>withNativePhysicalAnimation(()=>{assert.equal(nativePhysicalAnimationActive(),true);throw Error('fixture')},'on'),/fixture/);
 assert.equal(nativeBattleRulesActive(),false);
 assert.equal(encodeNativeBattleCommand({type:'attack',targetSlot:15},'off').type,'attack_native_off');
 assert.equal(encodeNativeBattleCommand({type:'attack',targetSlot:15},'on').type,'attack_animated');
});
test('Target geometry and occupied side masks are deterministic and reject duplicate occupancy',()=>{
 const a=unit(6,0,4,4),f=unit(6,1,4,3),e=unit(6,15,5,4),u=[a,f,e];
 assert.deepEqual(targetingCoordinates({position:a.position,rangeCode:0,width:10,height:10}),[{x:4,y:3},{x:5,y:4},{x:4,y:5},{x:3,y:4}]);
 assert.deepEqual(enumerateTargets({actor:a,units:u,rangeCode:0,width:10,height:10,sideMask:0}),[15]);
 assert.deepEqual(enumerateTargets({actor:a,units:u,rangeCode:0,width:10,height:10,sideMask:1}),[0,1]);
 assert.throws(()=>occupancyOf(board,[a,{...e,position:a.position}]));
});
test('Native rank thresholds and no untracked class promotion',()=>{
 for(const [c,lv,next] of [[0,15,1],[1,30,2],[18,15,19],[19,30,20],[27,15,28]]){
  assert.equal(rankPromotionEligibility({classIndex:c,level:lv-1}).eligible,false);
  assert.equal(rankPromotionEligibility({classIndex:c,level:lv}).destinationClass,next);
  assert.equal(rankPromotionEligibility({classIndex:c,level:lv}).eligible,true);
 }
 assert.equal(rankPromotionEligibility({classIndex:20,level:99}).eligible,false);
 assert.equal(rankPromotionEligibility({classIndex:32,level:99}).eligible,false);
});
test('Stack capacity, one-item action and canonical legacy representation',()=>{
 const a=unit(6,0,4,4);assert.deepEqual(bagStack(a,3),[]);
 for(let i=0;i<99;i++)putBagItem(a,3,159);
 assert.equal(bagStack(a,3).length,99);assert.equal(findBagDestination(a,159),4);
 assert.throws(()=>putBagItem(a,3,159));
 for(let i=0;i<98;i++)assert.equal(takeBagItem(a,3,159),159);
 assert.equal(a.itemSlots[3],159);assert.equal(a.itemStacks,undefined);
 assert.equal(takeBagItem(a,3,159),159);assert.equal(a.itemSlots[3],255);
});
test('Campaign partitions preserve exact ownership, item stacks and observed nonparty entities',()=>{
 const a=unit(6,0,4,4);a.itemSlots[3]=159;a.itemStacks={3:[159,159]};
 const b={...unit(6,1,4,3),entityControlClass:1};
 const prior={party:[persistentEntityFields(a)]};
 const overrides={version:2,unobserved:'unknown',entries:[],origins:{}};
 const copy=JSON.stringify({prior,overrides});
 const out=partitionKnownCampaignEntities(prior,overrides,[a,b]);
 assert.equal(out.persistentState.party.length,1);
 assert.deepEqual(out.persistentState.party[0].itemStacks,{3:[159,159]});
 assert.equal(out.campaignEntityOverrides.entries[0].definitionIndex,1);
 assert.equal(JSON.stringify({prior,overrides}),copy);
});
test('Max preview mask counts all ten Free Mode stage IDs only',()=>{
 const rows=Array.from({length:10},(_,stage)=>({stage,receipt:{contextId:'6:0:'+stage,returnCode:7},selected:[]}));
 assert.equal(maxPreviewMask(rows),maxClearMask);
 assert.equal(maxPreviewMask([rows[0],rows[0]]),1);
 assert.throws(()=>maxPreviewMask([{...rows[0],receipt:{contextId:'6:0:1',returnCode:7}}]));
 assert.throws(()=>maxPreviewMask([{...rows[0],receipt:{contextId:'6:0:0',returnCode:6}}]));
});
const manual='kongming-first-battle.slot.v1.1',other='kongming-first-battle.slot.v1.2',suspend='kongming-first-battle.suspend.v1';
function storageFixture({failWrite=false,failRemove=false,replaceDuringWrite=false,optIn=true}={}){
 const data=new Map([[manual,'old'],[other,'untouched'],[suspend,'original suspend']]);let retired=0,cleanupErrors=0;
 const raw={get length(){return data.size},key(i){return [...data.keys()][i]??null},getItem:k=>data.get(k)??null,setItem(k,v){if(failWrite)throw Error('quota');data.set(k,v);if(replaceDuringWrite&&k===manual)data.set(suspend,'newer suspend')},removeItem(k){if(failRemove)throw Error('cleanup');data.delete(k)}};
 const options={compress:()=>null,expand:()=>{throw Error('not compressed')},checksum:recordTextChecksum,...optIn?{onManualSaveSuspendRetired:()=>retired++,onSuspendCleanupError:()=>cleanupErrors++}:{}};
 return {raw,store:createCampaignStorage(raw,options),data,retired:()=>retired,cleanupErrors:()=>cleanupErrors};
}
test('Ordinary save retires only the unchanged suspend after verified write',()=>{
 const x=storageFixture();x.store.setItem(manual,'new');assert.equal(x.data.get(manual),'new');assert.equal(x.data.has(suspend),false);assert.equal(x.retired(),1);assert.equal(x.data.get(other),'untouched');
});
test('Import/Free Mode writer does not retire suspend, and slot isolation survives quota',()=>{
 const x=storageFixture({optIn:false});x.store.setItem(manual,'reward');assert.equal(x.data.get(suspend),'original suspend');
 const y=storageFixture({failWrite:true});assert.throws(()=>y.store.setItem(manual,'failed'),/quota/);assert.equal(y.data.get(manual),'old');assert.equal(y.data.get(suspend),'original suspend');assert.equal(y.data.get(other),'untouched');
});
test('A replaced suspend or cleanup failure cannot invalidate a committed manual save',()=>{
 const x=storageFixture({replaceDuringWrite:true});x.store.setItem(manual,'new');assert.equal(x.data.get(suspend),'newer suspend');assert.equal(x.retired(),0);
 const y=storageFixture({failRemove:true});y.store.setItem(manual,'new');assert.equal(y.data.get(manual),'new');assert.equal(y.cleanupErrors(),1);
});
