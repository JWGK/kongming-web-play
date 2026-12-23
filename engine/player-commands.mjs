// Shared original battle player transactions. Story and Free Mode supply their
// own scenario adapters, data and reviewed calculation profile.
export function runBattlePlayerCommand(s,c,a){
  const u=s.selection===null?null:s.units[s.selection];
  const {guard,integer,emit,finish}=a;
  switch(c.type){
   case 'select_unit':{
    if(s.selection!==null)throw new RangeError('Cancel current selection first');
    const slot=integer(c.slotIndex,0,44,'slotIndex');
    guard(a.permission(s.units[slot]).allowed,'unit_not_controllable');
    s.selection=slot;s.transaction={origin:{...s.units[slot].position},preview:null,confirmed:false};return;
   }
   case 'preview_destination':{
    guard(u&&!s.transaction.confirmed,'not_selecting_destination');
    const p=a.path({board:s.board,units:s.units,mover:u,destination:{x:c.x,y:c.y}});
    if(!p)throw new RangeError('Illegal destination');s.transaction.preview=p;return;
   }
   case 'confirm_destination':{
    guard(u&&!s.transaction.confirmed&&s.transaction.preview,'no_destination_preview');
    const p=s.transaction.preview;
    u.position={...p.path.at(-1)};u.facing18=p.finalFacing;u.flags16=p.orientationFlags|64;s.transaction.confirmed=true;
    emit(s,'unit_movement',{slotIndex:u.slotIndex,...p});return;
   }
   case 'cancel':{
    guard(u,'nothing_selected');if(s.transaction.confirmed){u.position={...s.transaction.origin};u.flags16&=~64;emit(s,'movement_cancelled',{slotIndex:u.slotIndex,position:u.position,facing18:u.facing18,flags16:u.flags16});}
    s.selection=null;s.transaction=null;return;
   }
   case 'begin_attack_targeting':{
    guard(a.attackTargeting(s)&&u&&a.choices(s).attackTargets?.length,a.attackTargetingError);
    for(let i=0;i<16;i++)s.rngState=a.draw(s.rngState,2).state;return;
   }
   case 'begin_strategy_targeting':{
    guard(u,'strategy_targeting_requires_selection');
    guard(([20,21,22,42,54,55].includes(c.strategyIndex)?a.choices(s).strategies:a.strategies(u)).find(x=>x.strategyIndex===c.strategyIndex&&x.usable),'strategy_targeting_unavailable');
    if(c.strategyIndex<20)s.strategyContextIndex=c.strategyIndex;return;
   }
   case 'begin_item_targeting':{
    guard(u&&s.transaction.confirmed,'item_targeting_requires_postmove');
    integer(c.inventoryIndex,3,12,'inventory index');
    const item=definition(u,c.inventoryIndex,a);
    guard(item&&a.allowedItems().includes(item.definitionId),'item_targeting_unavailable');
    if(item.family===23&&item.primaryMagnitude<20)s.strategyContextIndex=item.primaryMagnitude;return;
   }
   case 'wait':guard(u&&s.transaction.confirmed,'wait_requires_postmove_menu');finish(s,u.slotIndex);return;
   case 'attack':{
    a.prepare(s,u);a.face(s,u.slotIndex,c.targetSlot);
    const r=a.attack({...inputs(s,a),attackerSlot:u.slotIndex,defenderSlot:c.targetSlot,...a.attackProfile(s,u)});
    a.consume(s,r);finish(s,u.slotIndex);return;
   }
   case 'exclusive_strategy':{
    guard(u,'exclusive_requires_selection');
    guard(a.exclusive&&a.choices(s).strategies?.some(x=>x.strategyIndex===c.strategyIndex&&x.exclusive&&x.usable),'exclusive_strategy_unavailable');
    a.prepare(s,u);
    const targetSlot=c.targetSlot===255?null:integer(c.targetSlot,0,44,'targetSlot');
    const weatherChoice=c.weatherChoice===2?null:integer(c.weatherChoice,0,1,'weatherChoice');
    const r=a.exclusive(s,u,{strategyIndex:c.strategyIndex,targetSlot,weatherChoice});
    a.consume(s,r);finish(s,u.slotIndex);return;
   }
   case 'strategy':{
    const stationary=!!u&&!s.transaction.confirmed,priorMoved=u?.flags16&64;
    a.prepare(s,u);
    const r=a.strategy({...magic(s,a),actorSlot:u.slotIndex,targetSlot:c.targetSlot,strategyIndex:c.strategyIndex,...a.strategyProfile(s,u)});
    a.consume(s,r);
    if(c.strategyIndex<20)s.strategyContextIndex=c.strategyIndex;
    if(r.applied===false)emit(s,'action_no_effect',{actorSlot:u.slotIndex,targetSlot:c.targetSlot,strategyIndex:c.strategyIndex,reason:r.reason,actionApplied:false});
    if(r.applied!==false)finish(s,u.slotIndex);
    else if(stationary){const actor=s.units[u.slotIndex];actor.flags16=(actor.flags16&~64)|priorMoved;s.transaction={origin:{...actor.position},preview:null,confirmed:false};}
    return;
   }
   case 'item':{
    guard(u&&s.transaction.confirmed,'item_requires_postmove_menu');
    const item=definition(u,c.inventoryIndex,a);
    const r=a.item({...magic(s,a),actorSlot:u.slotIndex,targetSlot:c.targetSlot,inventoryIndex:c.inventoryIndex,...a.itemProfile(s,u)});
    a.consume(s,r);
    if(item?.family===23&&item.primaryMagnitude<20)s.strategyContextIndex=item.primaryMagnitude;
    if(r.applied===false){
      if(a.sourceSealPanel&&item?.definitionId===174&&item.family===23&&item.primaryMagnitude===52&&r.reason==='target_already_sealed')emit(s,'message_panel',{textKey:'action_unavailable',actorSlot:u.slotIndex,targetSlot:c.targetSlot,inventoryIndex:c.inventoryIndex,definitionId:174,strategyIndex:52,reason:r.reason,actionApplied:false,sourceContextId:a.contextId,presentationFeedback:'fengming_seal_target_unavailable'});
      else emit(s,'action_no_effect',{actorSlot:u.slotIndex,targetSlot:c.targetSlot,inventoryIndex:c.inventoryIndex,reason:r.reason,actionApplied:false});
    }
    if(r.applied!==false)finish(s,u.slotIndex);return;
   }
   case 'retreat':{
    if(s.selection!==null)throw new RangeError('Cancel current selection first');
    guard(!s.scenario.retreatLocked||!!(s.controlConfigurationByte&1),'retreat_disabled_by_original_scenario');
    if(c.confirmed!==true)throw new RangeError('Retreat requires explicit confirmation');a.restart(s,'manual_retreat');return;
   }
   case 'transfer_stack_item':
   case 'transfer_item':{
    guard(u&&s.transaction.confirmed,'transfer_requires_postmove_menu');
    const r=a.transfer({units:s.units,actorSlot:u.slotIndex,targetSlot:c.targetSlot,inventoryIndex:c.inventoryIndex,board:a.board(s),refreshUnit:a.refresh,allowStack:c.type==='transfer_stack_item'});
    if(r.applied){r.rngState=s.rngState;a.consume(s,r);finish(s,u.slotIndex);}return;
   }
   case 'end_player_phase':{
    if(s.selection!==null)throw new RangeError('Cancel current selection first');
    s.phase='allied';s.tasks.push({type:'poison',side:1},{type:'ai_begin',allied:true});return;
   }
   default:throw new RangeError('Unknown battle command');
  }
}
function definition(u,ix,a){
  const instance=u.statsSource.itemInstances.find(i=>i.slotId===u.itemSlots[ix]);
  return a.statsRules.itemDefinitions.find(i=>i.definitionId===instance?.definitionId);
}
function inputs(s,a){return {units:s.units,board:a.board(s),rngState:s.rngState,configurationScale:s.configurationScale,refreshUnit:a.refresh};}
function magic(s,a){return {...inputs(s,a),rules:a.rules,statsRules:a.statsRules,itemInstances:a.itemInstances(s),warehouseCounts:s.warehouseCounts};}
