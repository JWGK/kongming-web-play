// Read-only inspection of the authenticated Map49 completion carry.
// Reuses the same native stat calculation, locale and town party renderer.
import {appendTownPartyInfo} from '../engine/town-menu-core.mjs?v=0.73.57-qishan-camp';
import {createBattleStatsCalculator} from '../engine/battle-stats.mjs';
import {captureNativeEntityDefinitionCatalog,getNativeEntityDefinition} from '../engine/native-entity-definitions.mjs';
import {extendReplayStats} from './benefits.mjs?v=0.73.171-max';
import {replayItemDefinition} from './item-catalog.mjs';

let resources;
async function readJson(path){
  const response=await fetch(new URL(path,import.meta.url));
  if(!response.ok)throw new Error('Completion catalog unavailable: '+path);
  return response.json();
}
function catalogs(){
  return resources??=Promise.all([
    readJson('../locales/terms.zh-Hant.json?v=full-item-officer-catalog'),
    readJson('../post-chencang-statsRules.json'),
    readJson('../assets/native-entity-definitions/catalog.json').then(captureNativeEntityDefinitionCatalog)
  ]).then(([locale,rules,native])=>({locale,rules,native})).catch(error=>{resources=undefined;throw error;});
}
function requireState(campaign){
  const state=campaign?.persistentState;
  if(!state||!Array.isArray(state.party)||!Array.isArray(state.itemInstances)||!Array.isArray(state.warehouseCounts)||state.warehouseCounts.length!==255)
    throw new Error('No authenticated completed campaign inventory');
  return state;
}
export function completionInspectorData(campaign,{locale,rules,native}){
  const state=requireState(campaign);
  const local=(type,id,raw)=>locale.byId?.[type+':'+id]??locale.bySource?.[raw]??raw??'未解讀';
  const instance=slot=>{
    const row=state.itemInstances[slot];
    if(!Number.isInteger(row?.definitionId))throw new Error('Invalid held item instance '+slot);
    return row.definitionId;
  };
  const itemName=slot=>{
    const id=instance(slot);
    const row=replayItemDefinition(id)??rules.itemDefinitions.find(r=>r.definitionId===id);
    return local('item',id,row?.nameJa??('未解讀道具 #'+id));
  };
  const names=actor=>{
    const row=getNativeEntityDefinition(native,actor.definitionIndex);
    return local('character',actor.definitionIndex,row.nameJa);
  };
  const className=id=>local('class',id,rules.classes.find(c=>c.classIndex===id)?.nameJa??('兵種 '+id));
  const statRules=extendReplayStats(rules,state);
  const calculate=createBattleStatsCalculator(statRules);
  // Town statistics are post-equipment, not the current battle buff/debuff layer.
  const party=state.party.map(actor=>{
    const template=getNativeEntityDefinition(native,actor.definitionIndex);
    const unit={...actor,nameJa:names(actor),status24:2,status25:2,status26:0,statsSource:{
      baseFields:actor.baseFields,sourceField08:template.sourceField08,
      itemInstances:[...new Set([...actor.itemSlots,255])].map(slot=>({slotId:slot,definitionId:slot===255?255:instance(slot)}))
    }};
    try{return {...actor,nameJa:unit.nameJa,stats:calculate(unit).stats};}
    catch(error){console.warn('Completion effective stats unavailable',actor.definitionIndex,error.message);return {...actor,nameJa:unit.nameJa};}
  });
  const owners=[{name:'倉庫',items:state.warehouseCounts.flatMap((count,slot)=>count>0?[{name:itemName(slot),count}]:[])}];
  for(const actor of state.party){
    const equipment=actor.itemSlots.slice(0,3).map((slot,index)=>({category:['武器','防具','輔助'][index],name:slot===255?'－':itemName(slot)}));
    const items=actor.itemSlots.slice(3).flatMap(slot=>slot===255?[]:[{name:itemName(slot),count:1}]);
    owners.push({name:names(actor),equipment,items});
  }
  return {party,owners,className,currency:state.currency};
}
function element(doc,tag,text){const node=doc.createElement(tag);if(text!==undefined)node.textContent=text;return node;}
export function paintCompletionInspection(doc,node,id,data){
  node.replaceChildren();
  if(id==='units'){
    appendTownPartyInfo(node,data.party,doc,{name:unit=>unit.nameJa,className:data.className});
    return;
  }
  node.append(element(doc,'h3','道具'),element(doc,'p','金 '+data.currency));
  for(const owner of data.owners){
    const group=element(doc,'details');
    group.append(element(doc,'summary',owner.name+'（'+(owner.equipment?owner.items.length+' 件道具':owner.items.length+' 種道具')+'）'));
    if(owner.equipment)for(const e of owner.equipment)group.append(element(doc,'p',e.category+'　'+e.name));
    if(!owner.items.length)group.append(element(doc,'p','沒有道具。'));
    else for(const row of owner.items)group.append(element(doc,'p',row.name+' × '+row.count));
    node.append(group);
  }
  node.querySelector('details')?.setAttribute('open','');
}

export function createCompletionInspection({readCompletion,isCurrent,readScreen,onError}){
  let watcher,active=null,request=0;
  const stop=()=>{watcher?.disconnect();watcher=null;active=null;request++;};
  function show(view){
    if(view.screen!=='stock-boundary'||!['units','items'].includes(view.id)||!isCurrent()){stop();return;}
    const prompt=document.getElementById('entry-prompt');
    if(!prompt)return;
    const id=view.id;
    stop();
    const token=request;
    let data=null,failed=false;
    const current=()=>request===token&&isCurrent()&&readScreen().screen==='stock-boundary'&&readScreen().id===id;
    const publish=()=>{
      if(!current()){stop();return;}
      if(prompt.querySelector('[data-completion-inspection]'))return;
      const box=element(document,'div');
      box.dataset.completionInspection=id;
      box.className='entry-information';
      if(data)paintCompletionInspection(document,box,id,data);
      else if(failed){
        box.append(element(document,'p','未能讀取通關資料，原有記錄未有更改。'));
        const retry=element(document,'button','重試');retry.type='button';retry.addEventListener('click',()=>{if(current())show(readScreen());});box.append(retry);
      }else box.append(element(document,'p','正在讀取洛陽之戰Ⅱ戰後資料…'));
      prompt.replaceChildren(box);prompt.hidden=false;
    };
    const finish=()=>{if(current()){prompt.replaceChildren();publish();}};
    const completion=readCompletion();
    active=id;
    watcher=new MutationObserver(publish);
    watcher.observe(prompt,{childList:true});
    prompt.replaceChildren();publish();
    catalogs().then(value=>{if(!current())return;data=completionInspectorData(completion?.campaign,value);finish();})
      .catch(error=>{if(!current())return;failed=true;finish();onError?.(error);});
  }
  return Object.freeze({show,stop});
}
