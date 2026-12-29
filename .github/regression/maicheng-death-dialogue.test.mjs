import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
const root=new URL('../../',import.meta.url),temp=new URL('.regression-maicheng-'+randomUUID()+'.mjs',root);
const bundle=await fs.readFile(new URL('site.bundle.mjs',root),'utf8');
const anchor='n(A, "advanceScenario"), Object.freeze({';
assert.equal(bundle.split(anchor).length,2);
const code=bundle.replace(anchor,'n(A, "advanceScenario"), Object.freeze({ __test:{removeDead:Ft,executeTask:st,advanceScenario:A,refresh:$,vm:j},')+'\nexport function __map8Test(input){zC();return pCe(input);}\n';
let runtime;
try {await fs.writeFile(temp,code);runtime=(await import(temp.href)).__map8Test;}finally{await fs.rm(temp,{force:true})}
const json=async path=>JSON.parse(await fs.readFile(new URL(path,root),'utf8'));
const catalog=await json('map8-battle-catalog.json'),template=await json('first-battle-rules.json'),statsRules=await json('map8-battle-stats-rules.json'),strategyRules=await json('variant-strategy-rules.json');
const profileRefs={
 '2:0:4':{direct:{2:12882,57:13980,56:14023,59:14091},captureCompanions:{57:12979,59:13133},sons:[13275,13306],relief:null,final:14},
 '2:0:5':{direct:{2:15511,57:16631,56:16690,59:16732},captureCompanions:{57:15608,59:15766},sons:[15908,15939],relief:15977,final:15}
};
const flagFor={57:11,56:12,59:13};
function makeFixture(profile){
 const data={...structuredClone(template),scenario:profile.scenario,board:profile.board,nextBattleContext:{contextId:profile.contextId},movementProfiles:catalog.movementProfiles,statsRules};
 let targetSlot;
 const ai={chooseAIAction:({rngState})=>({rngState,action:{type:'attack',targetSlot}})};
 const h=runtime({data,strategyRules,adapters:{ai}}).__test;
 const makeUnit=(definitionIndex,slotIndex)=>{const u=structuredClone(data.constructor.units[0]);Object.assign(u,{definitionIndex,slotIndex,classIndex:6,itemSlots:Array(13).fill(255),state15:2,position:{x:slotIndex,y:1},lastFieldPosition:null,flags16:0,control17:1,followSlot:255,status26:0,troops:20,level:5,statsSource:{...u.statsSource,itemInstances:[{slotId:255,definitionId:255}]}});return h.refresh(u)};
 const makeState=()=>{const s={nextEffectId:1,pendingEffects:[],units:[2,56,57,59].map(makeUnit),scenario:{flags:Array(256).fill(false),groupStart:2,sceneMode:0x3000,vm:null,returnTask:null,deathConditions:{victoryEnabled:false,victoryDefinition:154,defeatEnabled:true,defeatDefinition:profile.contextId==='2:0:4'?8:0}},tasks:[],phase:'enemy',boardVisible:true,board:{...profile.board,terrainDefense:data.terrainDefense},weather:0,configurationScale:0,rngState:12,rawTurn:0,revision:0,terminal:null}; 
 while(s.units.length<45){const slot=s.units.length;s.units.push({state15:1,slotIndex:slot,definitionIndex:null,position:null,flags16:0,followSlot:255,control17:1,classIndex:0})}
 s.units[15]=makeUnit(154,15);s.units[15].level=45;s.units[15].troops=700;Object.assign(s.units[15],h.refresh(s.units[15]));return s;};
 function attack(s,definitionIndex){targetSlot=s.units.find(u=>u.definitionIndex===definitionIndex).slotIndex;s.units[targetSlot].troops=1;s.units[targetSlot].position={x:targetSlot,y:1};s.units[15].position={x:targetSlot,y:2};s.units[15].flags16=0;s.aiOrder=[15,16];s.tasks=[];h.executeTask(s,{type:'ai_next',allied:false});assert.equal(s.units[targetSlot].troops,0);assert.equal(s.units[targetSlot].state15,4);assert.deepEqual(s.tasks[0].queries[0],{kind:'postdeath',value:definitionIndex});}
 function drain(s,until){const effects=[];for(let i=0;i<80;i++){effects.push(...s.pendingEffects);s.pendingEffects=[];if(until(s))return effects;if(s.scenario.vm)h.advanceScenario(s);else h.executeTask(s,s.tasks.shift())}throw Error('postdeath continuation did not finish');}
 return {makeState,attack,drain,h};
}
const dialogue=effects=>effects.filter(e=>e.type==='dialogue').map(e=>e.value_u16);
for(const profile of catalog.profiles){
 const refs=profileRefs[profile.contextId];
 test('Maicheng '+profile.contextId+': native type12 falls before next enemy action, both capture routes',()=>{
  const {makeState,attack,drain}=makeFixture(profile);
  for(const order of [[57,56,59],[56,59,57],[59,57,56]])for(const cut of [false,true]){
   let s=makeState(); 
   for(const id of order){attack(s,id);if(cut)s=JSON.parse(JSON.stringify(s));const effects=drain(s,t=>!t.scenario.vm&&t.tasks[0]?.type==='ai_next');assert.deepEqual(dialogue(effects),[refs.direct[id]]);assert.equal(s.scenario.flags[flagFor[id]],true);}
   attack(s,2);if(cut)s=JSON.parse(JSON.stringify(s));const effects=drain(s,t=>!t.scenario.vm&&t.scenario.groupStart===refs.final);
   assert.deepEqual(dialogue(effects),[refs.direct[2],...refs.sons]);assert.equal(s.scenario.flags[1],true);
   assert.equal(s.tasks[0].type,'generic');
  }
 });
 test('Maicheng '+profile.contextId+': capture speaks only for companions not previously defeated',()=>{
  const {makeState,attack,drain}=makeFixture(profile);
  for(const previouslyDead of [[],[57],[59],[57,59]])for(const hasRelief of [false,true]){
    const s=makeState();s.scenario.flags[14]=hasRelief;
    for(const id of previouslyDead){attack(s,id);drain(s,t=>!t.scenario.vm&&t.tasks[0]?.type==='ai_next');}
    attack(s,2);const effects=drain(s,t=>!t.scenario.vm&&t.scenario.groupStart===refs.final);
    const expected=[refs.direct[2],...[57,59].filter(id=>!previouslyDead.includes(id)).map(id=>refs.captureCompanions[id]),...refs.sons,...(hasRelief&&refs.relief?[refs.relief]:[])];
    assert.deepEqual(dialogue(effects),expected);
    assert.equal(s.scenario.flags[11],true);assert.equal(s.scenario.flags[13],true);
    assert.equal(s.scenario.flags[1],true);assert.equal(s.scenario.flags[195],false);
  }
 });
}
for(const profile of catalog.profiles){
 const refs=profileRefs[profile.contextId];
 test('Maicheng '+profile.contextId+': simultaneous defeats cannot duplicate capture dialogue or run next actor before script',()=>{
   const {makeState,drain,h}=makeFixture(profile);
   let s=makeState();
   // Tactical batch result has already supplied zero HP; the canonical death
   // remover and scenario VM (not a mock) decide ordering and flag effects.
   s.tasks=[{type:'check_annihilation'},{type:'ai_next',allied:false}];
   for(const id of [2,56,57,59])s.units.find(u=>u.definitionIndex===id).troops=0;
   assert.equal(h.removeDead(s),4);
   assert.deepEqual(s.tasks.slice(0,4).map(t=>t.queries[0].value),[2,56,57,59]);
   s=JSON.parse(JSON.stringify(s));
   const effects=drain(s,t=>!t.scenario.vm&&t.scenario.groupStart===refs.final);
   assert.deepEqual(dialogue(effects),[refs.direct[2],refs.captureCompanions[57],refs.captureCompanions[59],...refs.sons]);
   // Capture advanced to non-repeat result; delayed queries for the other
   // simultaneously removed units no longer have type12 descriptors there.
   for(const id of [56,57,59])assert.equal(h.vm.findEvent({groupStart:s.scenario.groupStart,flags:s.scenario.flags},{kind:'postdeath',value:id}),null);
   assert.equal(s.tasks[0].type,'generic');
   assert.equal(s.scenario.flags[1],true);
 });
}
for(const profile of catalog.profiles){
 const refs=profileRefs[profile.contextId];
 test('Maicheng '+profile.contextId+': no-capture annihilation keeps its original victory event',()=>{
   const {makeState,drain,h}=makeFixture(profile);
   const s=makeState();s.units[15].state15=5;s.units[15].position=null;
   s.tasks=[{type:'check_annihilation'},{type:'ai_next',allied:false}];
   const effects=drain(s,t=>!t.scenario.vm&&t.scenario.groupStart===refs.final);
   assert.deepEqual(dialogue(effects),[profile.contextId==='2:0:4'?13962:16613]);
   assert.equal(s.scenario.flags[1],false);
   assert.equal(s.scenario.flags[6],true);
   assert.equal(s.scenario.flags[195],false); // true only in the original rescue aftermath script
   assert.ok([2,56,57,59].every(id=>s.units.find(u=>u.definitionIndex===id).state15===2));
 });
}
