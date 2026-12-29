import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
// Native source SHA acf307942c7dc645cbf66ae13127437de146a2c3ce89d68a55003509f2e97511.
// At 0x15DE28, flag 193 clear selects ref 19940; set selects ref 20044.
// At 0x163FC0, four alive-route pages have speakers [1,0,0,13].
// The alternate non-Pang battle 1:2:5 uses ref 14184 [1,0,0,0].
// Synthetic opening/entry, source-event cursor and real production reducer. No player save or ROM needed in CI.
const root=new URL('../../',import.meta.url),temp=new URL('.regression-yizhou-'+randomUUID()+'.mjs',root);
const read=async path=>JSON.parse(await fs.readFile(new URL(path,root),'utf8'));
const source=await fs.readFile(new URL('site.bundle.mjs',root),'utf8');
const anchor='return (n(A, "advanceScenario"), Object.freeze({\n    newGame: Je,';
assert.equal(source.split(anchor).length,2);
let runtime;
try {
 const instrumented=source.replace(anchor,anchor+'\n    __sourceEventProbe(state,record,group){const x=structuredClone(state);x.pendingEffects=[];x.tasks=[];x.scenario.groupStart=group;x.scenario.vm=null;x.phase="events";x.terminal=null;x.terminalReason=null;Oe(x,record);return x;},')+
 '\nexport function __auditYizhou(){Vs();Q_();V_();GN();return {data:Jve,engine:t6,empty:G8e,fields:Q5,createLocalizer:pKe}};\n';
 await fs.writeFile(temp,instrumented);
 runtime=(await import(temp.href)).__auditYizhou();
} finally {await fs.rm(temp,{force:true});}
const [base,firstCatalog,nextCatalog,map2Catalog,map3Catalog,map4Catalog,map5Catalog,section2Catalog,statsRules,strategyRules,townData,dialogue,locale,manifest]=await Promise.all([
 'first-battle-rules.json','battle-variants.json','next-battle-catalog.json','map2-battle-catalog.json','map3-battle-catalog.json','map4-battle-catalog.json','map5-battle-catalog.json','section2-battle-catalog.json','section2-battle-stats-rules.json','variant-strategy-rules.json','assets/free-roam/free-roam-data.json','assets/campaign-story/yizhou-battle-dialogue.json','assets/campaign-story/section2.zh-Hant.json','assets/yizhou-field/manifest.json'
].map(read));
const localizer=runtime.createLocalizer([locale]);
const pageEntry=ref=>dialogue.entries.find(e=>e.reference===ref);
function prepare(contextId,dead){
 const p=structuredClone(townData.initialPersistentState);
 for(const id of [5,7,13,47,58])if(!p.party.find(u=>u.definitionIndex===id)){
  const row=section2Catalog.sourceInitialEntityTemplates.find(t=>t.definitionIndex===id);
  p.party.push({...runtime.fields(row),entityControlClass:6,itemSlots:Array(13).fill(255)});
 }
 p.party.sort((a,b)=>a.definitionIndex-b.definitionIndex);
 const flags=Array(256).fill(false);flags[193]=dead;
 const data=runtime.data({base,firstCatalog,nextCatalog,map2Catalog,map3Catalog,map4Catalog,map5Catalog,section2Catalog,statsRules,strategyRules,persistentState:p,flags,contextId,entityOverrides:runtime.empty()});
 const engine=runtime.engine({data,strategyRules,adapters:{ai:()=>{}}});
 let state=engine.newGame({seed:123,campaignLifespan:100,preludeFlags:flags,deploymentSelection:Array(data.variant.friendlyRows.filter(r=>r.definition===1024).length).fill(null)});
 for(let i=0;i<300&&state.phase!=='player';i++){
  const c=engine.choices(state);
  if(c.pendingEffect)state=engine.reduce(state,{type:'acknowledge',effectId:c.pendingEffect.id});
  else if(c.canAdvance)state=engine.reduce(state,{type:'advance'});
  else if(state.phase==='preparation')state=engine.reduce(state,{type:'confirm_deployment',confirmed:true});
  else assert.fail('Unexpected opening choice '+state.phase);
 }
 assert.equal(state.phase,'player');
 return {engine,state};
}
test('Yizhou source battle endings: surrender or annihilation, both life flags, alternate battle',()=>{
 for(const [context,record,group,dead,ref,reward] of [
  ['1:2:6',9,2,false,19940,20227],['1:2:6',11,2,false,19940,20227],
  ['1:2:6',9,2,true,20044,20245],['1:2:6',11,2,true,20044,20245],
  ['1:2:5',14,14,false,14184,14287]
 ]){
  const {engine,state:initial}=prepare(context,dead);
  let state=engine.__sourceEventProbe(initial,record,group), effects=[];
  for(let i=0;i<180&&(state.phase!=='settled'||state.pendingEffects.length>0);i++){
   const c=engine.choices(state);
   if(c.pendingEffect){const eff=c.pendingEffect;effects.push(eff);state=engine.reduce(state,{type:'acknowledge',effectId:eff.id});}
   else if(c.canAdvance)state=engine.reduce(state,{type:'advance'});
   else assert.fail('Unexpected ending choice '+state.phase);
  }
  assert.equal(state.phase,'settled');assert.equal(state.terminal,'victory');
  const authored=effects.filter(e=>e.type==='dialogue'&&[19940,20044,14184].includes(e.value_u16));
  assert.deepEqual(authored.map(e=>e.value_u16),[ref]);
  const index=effects.indexOf(authored[0]);
  assert.ok(index<effects.findIndex(e=>e.type==='message_panel'&&e.value_u16===reward));
  assert.ok(index<effects.findIndex(e=>e.type==='battle_result'));
  assert.ok(index<effects.findIndex(e=>e.type==='settlement'));
 }
});
test('Actual battle dialogue page renderer exhausts all source pages before acknowledgement',async()=>{
 // Extract the original production function unchanged; DOM/timer boundary is a deterministic synthetic fixture.
 const from=source.indexOf('  function o0(We, Ze, At, {levelUp: rn');
 const to=source.indexOf('  n(o0, "presentText");',from);
 assert.ok(from>0&&to>from);
 const elements=new Map(), names=new Map();
 const elem=id=>{if(!elements.has(id))elements.set(id,{hidden:true,textContent:'',onclick:null,classList:{toggle(){}},setAttribute(){},removeAttribute(){},focus(){}});return elements.get(id);};
 const rendered=(id,definition)=>{const name=manifest.dialogueDefinitions[definition]?.nameJa;names.set(id,definition);return name?localizer.translate(name):'';};
 const make=new Function('me','a','Ja','Mc','o4','Ms','n','ao','se','pt','e','Ie','Ue','r',
  'let ue=null,$e=null;'+source.slice(from,to)+'\nreturn o0;');
 const show=make(elem,localizer.dialogue,definition=>({nameJa:rendered('speaker',definition)}),(_element,definition)=>names.set('portrait',definition),(el,text)=>el.textContent=text,()=>{},fn=>fn,()=>{},null,{state:null},{activeElement:null},()=>1,()=>{},localizer.translate);
 for(const [ref,speakers] of [[19940,[1,0,0,13]],[20044,[1,1,0,0,0,1]],[14184,[1,0,0,0]]]){
  const entry=pageEntry(ref);
  assert.deepEqual(entry.messages.map(m=>m.speakerDefinition),speakers);
  const expectedTexts=entry.messages.map((m,index)=>localizer.dialogue(m,{reference:ref,index}).textJa);
  let done=false;const pending=show(entry,{type:'dialogue',value_u16:ref},{isCurrent:()=>true}).then(x=>{done=true;return x});
  for(let i=0;i<speakers.length;i++){
   await Promise.resolve();assert.equal(done,false);
   assert.equal(names.get('portrait'),speakers[i]);
   assert.equal(elem('scene-speaker').textContent,localizer.translate(manifest.dialogueDefinitions[speakers[i]].nameJa));
   elem('scene-next').onclick(); // reveal complete page
   assert.equal(elem('scene-text').textContent,expectedTexts[i]);
   elem('scene-next').onclick(); // acknowledge current page only
  }
  assert.equal(await pending,true); assert.equal(elem('game-scene').hidden,true);
  if(ref===19940)assert.equal(expectedTexts.at(-1),'「如此一來，我軍便勝了。');
 }
});
