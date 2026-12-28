import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {randomUUID} from 'node:crypto';
import {withNativePhysicalAnimation} from '../../engine/physical-animation-mode.mjs?v=0.73.257-native-animation';
import {nativeActiveItemIds,nativeHeldBookStrategies} from '../../ng-plus/held-item-scope.mjs';
import {classChangeEligibility} from '../../engine/class-transition-eligibility.mjs';
import {replayItemDefinition} from '../../ng-plus/item-catalog.mjs';
import {unit,board,strategyRules,statsRules,itemPool,emptyWarehouse,summarize} from './fixtures.mjs';

// Audit production adapters, not a parallel implementation. Test-only exports
// are injected into a temporary sibling of the shipped module and always removed.
// If bundle identifiers change, update only the explicit adapter bindings;
// changes to behavior/goldens need evidence and review.
const root=new URL('../../',import.meta.url);
const temp=new URL('.regression-'+randomUUID()+'.mjs',root);
const base=await fs.readFile(new URL('site.bundle.mjs',root),'utf8');
const anchor='function dS({rules:t,strategyRules:n}){';
assert.equal(base.split(anchor).length,2,'Native late runtime audit anchor changed');
const instrumented=base.replace(anchor,'globalThis.__kmRegressionLate=()=>{zg();qu();i4();return [{targets:r2,apply:Sg,resolve:Km,transfer:$m,strategy:Sa},{targets:f5,apply:BD,resolve:w6,transfer:C6,strategy:pC}]};'+anchor)+'\nexport function __kmRegression(){CCe();jD();__kmHuashanW31();return [{targets:S$,apply:Kmt,resolve:iCe,transfer:sCe,strategy:zD},...globalThis.__kmRegressionLate()]};\n';
let runtime;
try{await fs.writeFile(temp,instrumented);runtime=await import(temp.href);}finally{await fs.rm(temp,{force:true});}
const adapters=runtime.__kmRegression();
delete globalThis.__kmRegressionLate;
const digest=(rows)=>createHash('sha256').update(JSON.stringify(rows)).digest('hex');
const run=(fn,input,mode)=>summarize(()=>mode===null?fn(input):withNativePhysicalAnimation(()=>fn(input),mode));
const ids=Array.from(nativeActiveItemIds).sort((a,b)=>a-b);
const expected={
 items:'fc6abb6eb5eb6a6ee47395a9895c4e5478cf133206433fd9114de72936eb1a56',
 strategies:'75d28becdb8ddbc6a45b4061b081c893942150e00b3fa08597307d73af407109',
 transfers:'c9e501c4735479cca3607a83627c37fb6ee1d3fb643dde2a672913db176d6294'
};
function verify(name,rows){const actual=digest(rows);assert.equal(actual,expected[name],name+' baseline digest changed: '+actual)}
test('Actual three runtime item adapters: all 67 active items, stacks, animation and effects',()=>{
 const results=[],applied=new Set();
 for(const id of ids)for(const seed of [0,1,2,3,4])for(const stack of [1,2,99]){
  const a=unit(20,0,4,4),enemy=unit(6,15,4,5,seed),e2=unit(20,16,5,5,seed),d=replayItemDefinition(id);
  const cl=d.family===27?(Array.from({length:43},(_,i)=>i).find(c=>classChangeEligibility({classIndex:c,destinationClass:d.primaryMagnitude}).eligible)??6):6;
  const friend=unit(cl,1,4,3,seed),f2=unit(6,2,5,3,seed);
  a.flags16=0;a.strategyPoints=250;a.itemSlots[3]=id;a.statsSource.itemInstances=[{slotId:id,definitionId:id}];
  if(stack>1)a.itemStacks={3:Array(stack).fill(id)};
  const units=[a,friend,f2,enemy,e2],sid=nativeHeldBookStrategies[id];
  const targetSlot=[37,38,51].includes(sid)?0:sid===undefined||sid>=34&&sid<=51||sid===53?1:15;
  const input={units,actorSlot:0,targetSlot,inventoryIndex:3,board,rules:strategyRules,rngState:seed*12345,refreshUnit:x=>x,configurationScale:seed%3,statsRules,itemInstances:itemPool(id),warehouseCounts:emptyWarehouse(),physicalProfile:seed?'jicheng':null,kmOffBookDraws:true};
  for(const [i,adapter] of adapters.entries()){
   results.push([i,id,'targets',summarize(()=>adapter.targets({actor:a,units,width:10,height:10,inventoryIndex:3,rules:strategyRules}))]);
   for(const mode of [null,'off','on']){
    const row=run(adapter.resolve,input,mode);results.push([i,id,mode,row]);
    if(row.value?.applied){const effect=row.value.events.find(e=>e.type==='itemConsumed');assert.equal(effect?.definitionId,id);applied.add(id);}
   }
  }
 }
 assert.equal(applied.size,67,"uncovered "+ids.filter(id=>!applied.has(id)));verify('items',results);
});
test('Actual strategy adapters: all supported ordinary strategies and legacy policy',()=>{
 const rules=structuredClone(strategyRules),results=[],applied=new Set();
 const ids=[...Array(20).keys(),...Array.from({length:19},(_,i)=>i+23),...Array.from({length:11},(_,i)=>i+43)];
 // Force synthetic learning to reach each ordinary resolver branch, not a shipped rule change.
 for(const row of rules.strategies)if(ids.includes(row.strategyIndex))row.requiredLevelByClass[20]=1;
 for(const id of ids)for(const seed of [0,1,17])for(const mode of [null,'off','on']){
  const a=unit(20,0,4,4),friend=unit(6,1,4,3),f2=unit(6,2,5,3),enemy=unit(6,15,4,5),e2=unit(20,16,5,5);
  a.strategyPoints=500;a.status26=0;a.flags16=0;friend.status26=16;enemy.status26=seed?0:8;enemy.troops=e2.troops=seed===1?1:500;
  const targetSlot=[37,38,51].includes(id)?0:id>=34&&id<=51||id===53?1:15;
  const input={units:[a,friend,f2,enemy,e2],actorSlot:0,targetSlot,strategyIndex:id,board,rules,rngState:seed,refreshUnit:x=>x,statsRules,itemInstances:itemPool(255),warehouseCounts:emptyWarehouse(),configurationScale:seed%3,offHpDraws:true,offStrategyRules:true,kmOffBookDraws:true};
  for(const [i,adapter] of adapters.entries()){const row=run(adapter.strategy,input,mode);results.push([i,id,mode,row]);if(row.value?.applied)applied.add(id);}
 }
 assert.equal(applied.size,50);verify('strategies',results);
});
test('Actual battle transfers: full receiver and stack cap, no mutation of input',()=>{
 const rows=[];
 for(const id of [1,159,175,194])for(const length of [1,2,99])for(const receiver of [0,98,99])for(const full of [false,true])for(const allowStack of [false,true]){
  const a=unit(20,0,4,4),b=unit(6,1,4,3);
  a.itemSlots[3]=id;a.statsSource.itemInstances=[{slotId:id,definitionId:id}];
  if(length>1)a.itemStacks={3:Array(length).fill(id)};
  if(full)for(let j=3;j<13;j++)b.itemSlots[j]=j+10;
  if(receiver){b.itemSlots[3]=id;b.statsSource.itemInstances=[{slotId:id,definitionId:id}];if(receiver>1)b.itemStacks={3:Array(receiver).fill(id)};}
  const input={units:[a,b],actorSlot:0,targetSlot:1,inventoryIndex:3,board,refreshUnit:x=>x,allowStack};
  const original=JSON.stringify(input);
  for(const [i,adapter] of adapters.entries()){rows.push([i,id,length,receiver,full,allowStack,summarize(()=>adapter.transfer(input))]);assert.equal(JSON.stringify(input),original);}
 }
 verify('transfers',rows);
});
