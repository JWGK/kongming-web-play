import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {deploymentOfficerName,renderDeploymentCard,updateDeploymentCardButton,storyDeploymentView} from '../../story/deployment-picker.mjs?v=0.73.299-deployment-names';

const root=new URL('../../',import.meta.url);
const terms=JSON.parse(await fs.readFile(new URL('locales/terms.zh-Hant.json',root),'utf8')).byId;
const difficult=new Map([[2,'関羽'],[13,'\ue00c統'],[15,'蒋\ue019'],[16,'費\ue017'],[19,'\ue00a芝'],[24,'呉懿'],[30,'李厳'],[45,'趙広'],[91,'張\ue003'],[131,'\ue00a艾']]);
const nameOf=id=>terms['character:'+id];
// Minimal DOM adapter for real shipped renderer (no parallel formatting logic).
class Element {
 constructor(tag){this.tagName=tag;this.attrs={};this.childNodes=[];this.textContent='';this.dataset={};this.disabled=false;this.className='';this.classList={add(){}};}
 append(...nodes){for(const node of nodes){node.parent=this;this.childNodes.push(node);}}
 prepend(...nodes){for(const node of nodes)node.parent=this;this.childNodes.unshift(...nodes);}
 setAttribute(key,value){this.attrs[key]=value;}
 replaceChildren(...nodes){this.childNodes=[];this.append(...nodes);}
 replaceWith(node){const i=this.parent.childNodes.indexOf(this);node.parent=this.parent;this.parent.childNodes[i]=node;}
 querySelectorAll(){return this.childNodes.filter(x=>x.dataset.imperialPost);}
}
const doc={createElement:tag=>new Element(tag)};
let bundle,imperial;
async function instrument(relative,exportText){
 const src=new URL(relative,root);
 const name=new URL('./.regression-deployment-'+randomUUID()+'.mjs',src);
 const base=await fs.readFile(src,'utf8');
 try{await fs.writeFile(name,base+'\n'+exportText);return await import(name.href);}
 finally{await fs.rm(name,{force:true});}
}
const ship=await instrument('site.bundle.mjs','export function __deploymentProbe(){GN();return {renderDeploymentCard,updateDeploymentCardButton,jKe}}');
bundle=ship.__deploymentProbe();
imperial=await instrument('imperial-yangping/story.mjs','export {Pn as __imperialPreparation};');

test('Every one of the 512 original character IDs renders the established Traditional Chinese name independently of raw tokens',()=>{
 for(let id=0;id<512;id++){
  const expected=nameOf(id),raw=difficult.get(id)??'\ue000';
  assert.ok(expected&&!/[\u3040-\u30ff\ue000-\uf8ff\uff66-\uff9f\ufffd]/u.test(expected));
  assert.equal(deploymentOfficerName(id,raw),expected);
  for(const level of [undefined,47]){
   const button=doc.createElement('button');
   const row=renderDeploymentCard(doc,button,{name:raw,definitionIndex:id,level,selected:false,portraitUrl:'portrait.png'});
   const label=expected+(level===undefined?'':' Lv.47');
   assert.equal(row.childNodes[0].src,'portrait.png');
   assert.equal(button.textContent,label+'　未選擇');
   updateDeploymentCardButton(button,{name:raw,definitionIndex:id,level,selected:true});
   assert.equal(button.textContent,label+'　已選擇');
   assert.equal(button.attrs['aria-pressed'],'true');
  }
 }
 assert.equal(deploymentOfficerName(13,'wrong name'),'龐統');
 assert.equal(deploymentOfficerName(91,'張\ue003'),'張郃');
 assert.equal(deploymentOfficerName(131,'\ue00a艾'),'鄧艾');
 assert.equal(deploymentOfficerName(-1,'\ue000'),'未辨識武將');
 assert.equal(deploymentOfficerName(undefined,'李厳'),'李嚴');
});

test('Actual bundled ordinary/late shared card and legacy required-roster summary use stable IDs rather than Japanese labels',()=>{
 for(const [id,name] of difficult){
  const btn=doc.createElement('button');
  bundle.renderDeploymentCard(doc,btn,{definitionIndex:id,name,required:true,selected:false});
  assert.equal(btn.textContent,nameOf(id)+'　必須');
  assert.equal(btn.disabled,true);
  assert.equal(btn.attrs['aria-pressed'],'true');
  const mutable=doc.createElement('button');
  bundle.updateDeploymentCardButton(mutable,{definitionIndex:id,name,selected:true});
  assert.equal(mutable.textContent,nameOf(id)+'　已選擇');
 }
 const panel=doc.createElement('section');
 bundle.jKe({document:doc,node:panel,preparation:{requiredDefinitions:[13,30,45],selectedSlots:[null],maxParticipants:4},resolveCharacter:id=>({nameJa:difficult.get(id)})});
 assert.deepEqual(panel.childNodes[2].childNodes.map(row=>row.childNodes[0].textContent),['必須出陣：龐統','必須出陣：李嚴','必須出陣：趙廣']);
});

test('Xinye/legacy and late native story adapters preserve option IDs, selections and original state while producing canonical labels',()=>{
 for(const kind of ['deploy','member','unit']){
  for(const [requiredKey,selectedKey] of [['requiredDefinitions','selectedSlots'],['fixedDefinitions','selectionSlots']]){
   const view={stage:'preparation',preparation:{[requiredKey]:[0],[selectedKey]:[13,null],maxParticipants:3},menuOptions:[...difficult].map(([id,labelJa])=>({id:kind+':'+id,labelJa:'○ '+labelJa,enabled:true})).concat({id:kind==='deploy'?'deploy:confirm':'confirm',labelJa:'確定'})};
   view.preparation[selectedKey]=Object.freeze(view.preparation[selectedKey]);const original=JSON.stringify(view);
   const next=storyDeploymentView(view);
   assert.equal(JSON.stringify(view),original);
   assert.deepEqual(next.menuOptions.slice(0,-1).map(o=>[o.definitionIndex,o.labelJa,o.selected]),[...difficult.keys()].map(id=>[id,nameOf(id),id===13]));
   assert.deepEqual(next.preparation.selectedSlots,[13,null]);
   assert.equal(next.menuOptions.at(-1).id,view.menuOptions.at(-1).id);
  }
 }
 const untouched={stage:'town',menuOptions:[{id:'talk:13',labelJa:'\ue00c統'}]};assert.equal(storyDeploymentView(untouched),untouched);
});

test('Actual Imperial Yangping and Wei/Baidi preparation capture: initial and updated names keep correct ID/selection',()=>{
 for(const block of [5,6]){
  const summary=doc.createElement('section'),options=doc.createElement('section');
  let callbacks;
  const imperialDoc={...doc,getElementById:id=>id==='entry-preparation'?summary:options};
  const sourceCursor=[4,2,4,20,3],optionalDefinitions=[...difficult.keys()];
  const app=imperial.__imperialPreparation({
   document:imperialDoc,renderStockPreparation:bundle.jKe,
   renderRosterCard:bundle.renderDeploymentCard,updateRosterCard:bundle.updateDeploymentCardButton,
   resolveCharacter:id=>({nameJa:difficult.get(id)??'\ue000',portraitUrl:'portrait.png'}),
   prepareFormation:()=>({contextId:'4:2:'+block,preparationCursor:sourceCursor,capacity:10,maxParticipants:11,requiredDefinitions:[0],optionalDefinitions}),
   confirmDeployment:()=>{},
   drawFrame:args=>{callbacks=args.callbacks;return {publish(){options.replaceChildren(...args.view.menuOptions.map(o=>{const b=doc.createElement('button');b.dataset.imperialPost=o.id;b.textContent=o.labelJa;return b;}));return true},verify(){return true},rollback(){return true}}}
  });
  const preparation=app.prepareFormation({targetContext:{root:4,section:2,block}});
  const ticket=app.capturePreparation({view:{stage:'preparation',sourceCursor,preparation},callbacks:{activate(){}},isCurrent:()=>true});
  assert.equal(ticket.publish(),true);
  assert.equal(ticket.verify(),true);
  const required=options.childNodes[0].childNodes[1];assert.equal(required.textContent,'諸葛亮　必須');
  for(let i=0;i<optionalDefinitions.length;i++){const id=optionalDefinitions[i],button=options.childNodes[i+1].childNodes[1];assert.equal(button.textContent,nameOf(id)+'　未選擇');}
  assert.equal(callbacks.activate('member:13'),true);
  const picked=options.childNodes[optionalDefinitions.indexOf(13)+1].childNodes[1];
  assert.equal(picked.textContent,'龐統　已選擇');
  assert.equal(callbacks.activate('member:13'),true);
  assert.equal(picked.textContent,'龐統　未選擇');
 }
});

test('Every production deployment-card adapter supplies a stable definition ID, including Free Mode repeated updates',async()=>{
 const bundleSource=await fs.readFile(new URL('site.bundle.mjs',root),'utf8');
 const uses=[...bundleSource.matchAll(/renderDeploymentCard\([^\n]{0,100}?(?:,\{\s*|,\{)([\s\S]{0,150}?)(?:,portraitUrl:|,paintPortrait:)/g)].map(m=>m[1]);
 assert.equal(uses.length,6);
 for(const use of uses)assert.match(use,/definitionIndex:/);
 const free=await fs.readFile(new URL('entry/title.mjs',root),'utf8');
 assert.match(free,/const displayIdentity = actor => \(\{definitionIndex:actor\.definitionIndex,name:actor\.name,level:actor\.level\}\)/);
 assert.match(free,/updateDeploymentCardButton\(control,\{\.\.\.displayIdentity\(actor\)/);
 assert.match(free,/renderDeploymentCard\(document,control,\{\s*\.\.\.displayIdentity\(actor\)/);
 const imperialSrc=await fs.readFile(new URL('imperial-yangping/story.mjs',root),'utf8');
 assert.equal((imperialSrc.match(/(?:render|update)RosterCard\(.*?\{definitionIndex:id,/g)||[]).length,3);
});
