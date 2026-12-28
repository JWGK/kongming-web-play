import {bindTownEquipmentCatalog} from "../engine/town-equipment-preview.mjs?v=0.73.296";
import {stackCount} from "../engine/item-stacks.mjs?v=0.73.249";
import {planInventoryBatch,inventoryBatchView} from "../engine/town-inventory-batch.mjs?v=0.73.296";
import {appendInventoryBatchControls} from "../engine/town-inventory-batch-ui.mjs?v=0.73.296";
// Authenticated completion carry inspection and shared detached item transactions.
// Reuses the same native stat calculation, locale and town party renderer.
import {appendTownPartyInfo,townItemOptions,chooseTownTradeOption,chooseTownInventoryOption,backWithinTownMenu} from '../engine/town-menu-core.mjs?v=0.73.57-qishan-camp';
import {createBattleStatsCalculator} from '../engine/battle-stats.mjs';
import {captureNativeEntityDefinitionCatalog,getNativeEntityDefinition} from '../engine/native-entity-definitions.mjs';
import {extendReplayStats} from './benefits.mjs?v=0.73.171-max';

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
  bindTownEquipmentCatalog(native,rules);
  const state=requireState(campaign);
  const local=(type,id,raw)=>locale.byId?.[type+':'+id]??locale.bySource?.[raw]??raw??'未解讀';
  const instance=slot=>{
    const row=state.itemInstances[slot];
    if(!Number.isInteger(row?.definitionId))throw new Error('Invalid held item instance '+slot);
    return row.definitionId;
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
  return {party,className,currency:state.currency,local:raw=>locale.bySource?.[raw]??raw};
}

function element(doc,tag,text){const node=doc.createElement(tag);if(text!==undefined)node.textContent=text;return node;}
export function paintCompletionInspection(doc,node,id,data){
  node.replaceChildren();
  if(id==='units'){
    appendTownPartyInfo(node,data.party,doc,{name:unit=>unit.nameJa,className:data.className});
    return;
  }
  throw new Error('Completion items require the shared stock town renderer');
}

// Keep native completion ownership/read-only semantics, but reuse the exact
// town item state transitions, options, item service and presenters.
function createStockCompletionItems(doc,campaign,data,stock,current,townStock){
  let persistentState=requireState(campaign);
  const options=doc.getElementById('entry-options');
  const panel=doc.getElementById('entry-item-description');
  const info=doc.getElementById('entry-information');
  const cash=doc.getElementById('entry-currency');
  const state={stage:'owners',transaction:{type:'manage'},persistentState};
  const go=stage=>{state.stage=stage};
  let dirty=false;
  function operate(actions){
    const change=stock.commit(actions);
    if(change.applied){campaign=change.campaign;persistentState=requireState(campaign);state.persistentState=persistentState;stock=townStock(campaign);dirty=true;}
    return change;
  }
  function inventory(owner){
    if(owner==='warehouse')
      return persistentState.warehouseCounts.flatMap((count,slot)=>count?[{...stock.inspect(slot),count}]:[]);
    const actor=persistentState.party.find(row=>row.definitionIndex===owner);
    return actor?actor.itemSlots.flatMap((slot,index)=>slot===255?[]:[{...stock.inspect(slot),...(index>=3&&actor.itemStacks?.[index]?{count:stackCount(actor,index)}:{}),inventoryIndex:index}]):[];
  }
  const inspections=(slot,owner)=>{try{return stock.describe(slot,owner);}catch(error){console.warn('Completion stock town description unavailable',error);return null;}};
  function option(id,labelJa,extra={}){return {id,labelJa,enabled:true,...extra};}
  let nativeReturn=null;
  function paint(prompt){
    if(!current())return;
    nativeReturn=options.querySelector('[data-luoyang-two-bonus="cancel"]')??nativeReturn;
    if(!nativeReturn)throw new Error('Native completion Return button unavailable');
    const box=element(doc,'div');
    box.dataset.completionInspection='items';
    cash.textContent='金 '+persistentState.currency;cash.hidden=false;
    options.replaceChildren();
    const owner=state.transaction?.owner;
    const definition=owner==='warehouse'?null:owner;
    const actor=persistentState.party.find(row=>row.definitionIndex===owner);
    const local=data.local;
    const stage=state.stage;
    const rawRows=townItemOptions(state,option,{stock:()=>[],inspect:stock.inspect,inventory});
    if(stage==='owners'){
      box.textContent='道具';
      stock.info(info,{},local);
    }else if(stage==='inventoryView'){
      box.textContent=owner==='warehouse'?'倉庫':data.party.find(u=>u.definitionIndex===owner)?.nameJa;
      stock.info(info,{inventory:inventory(owner)},local);
    }else if(stage==='equipmentSlots'){
      box.textContent='裝備';
      stock.info(info,{},local);
    }else if(stage==='itemActions'){
      box.textContent='道具說明';
      stock.info(info,{},local);
    }
    if(dirty)box.append(element(doc,'small','（已調整道具，請返回通關選單儲存）'));
    prompt.replaceChildren(box);prompt.hidden=false;
    stock.panel(panel,stage==='itemActions'?inspections(state.transaction.itemSlotId,definition):null);
    for(const row of rawRows){
      let display=row;
      if(stage==='owners'&&row.id!=='owner:warehouse'){
        const actor=data.party.find(a=>a.definitionIndex===Number(row.id.slice(6)));
        if(actor)display={...row,labelJa:actor.nameJa};
      }
      const slot=row.itemSlotId??(stage==='equipmentSlots'?actor?.itemSlots[row.inventoryIndex]:null);
      const description=Number.isInteger(slot)&&slot<255&&slot>=0?inspections(slot,definition):null;
      // The stock inspect result may retain a source-font glyph in a composite
      // label; use its stock, localized description name for the visible row.
      if(description?.nameZhHant){
        if(stage==='equipmentSlots')display={...row,labelJa:row.labelJa.split('　')[0]+'　'+description.nameZhHant};
        else if(stage==='inventoryView'&&row.id.startsWith('item:'))
          display={...row,labelJa:description.nameZhHant+(row.count?' ×'+row.count:'')};
      }
      const button=stock.button(stock.label(display,local));
      button.dataset.completionStockOption=row.id;
      // Read-only here: do not issue an equipment, consume or exchange operation.
      button.disabled=row.enabled===false;
      button.addEventListener('click',()=>{
        if(!current()||!options.contains(button)||button.disabled)return;
        stock.cue();
        try{
          if(stage==='owners')chooseTownTradeOption(state,row,go);
          else if(stage==='useConfirm'){
            if(row.id==='use:yes')operate([{type:'use',definitionIndex:state.transaction.owner,inventoryIndex:state.transaction.inventoryIndex}]);
            state.transaction={type:'manage',owner:state.transaction.owner};go('inventoryView');
          }else chooseTownInventoryOption(state,row,go,action=>operate([action]));
          paint(prompt);
        }catch(error){console.warn('Completion inventory refused',error);box.append(element(doc,'p','未能完成，道具保持不變。'));}
      });

      options.append(stock.row(button,description));
    }
    const batch=inventoryBatchView({persistentState,stage,transaction:state.transaction,inventory,isAvailable:a=>[0,6].includes(a.entityControlClass)});
    appendInventoryBatchControls(doc,options,batch,{current,local,submit(intent){
      if(!current())return {applied:false,reason:'stale'};
      const plan=planInventoryBatch(persistentState,intent,{inspect:stock.inspect,isAvailable:a=>[0,6].includes(a.entityControlClass)});
      if(!plan.ok)return plan;
      if(plan.actions.length)operate(plan.actions);
      paint(prompt);return {applied:true};
    }});
    if(stage==='owners')options.append(nativeReturn);
    else {
      const back=stock.button('返回');back.dataset.completionStockOption='back';
      back.addEventListener('click',()=>{
        if(!current()||!options.contains(back))return;
        stock.cue();
        backWithinTownMenu(state,go);
        paint(prompt);
      });
      options.append(back);
    }
  }
  return {paint,stop(){stock.panel(panel,null);info.replaceChildren();info.hidden=true;cash.hidden=true;}};
}

export function createCompletionInspection({readCompletion,isCurrent,readScreen,onError,townStock}){
  let watcher,active=null,request=0,items=null;
  const stop=()=>{watcher?.disconnect();watcher=null;active=null;request++;items?.stop();items=null;};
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
      if(data&&id==='items'){items??=createStockCompletionItems(document,completion.campaign,data,townStock(completion.campaign),current,townStock);items.paint(prompt);return;}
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
      .catch(error=>{if(!current())return;data=null;failed=true;finish();onError?.(error);});
  }
  return Object.freeze({show,stop});
}
