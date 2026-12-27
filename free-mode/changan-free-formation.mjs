import {withFreeEnemyRanks} from '../engine/free-enemy-ranks.mjs?v=0.73.271-held-items';
import source from './changan-free-formation-source.mjs';
import {constructVariantUnits,preparationSpec} from '../engine/battle-variants.mjs?v=0.73.254';
import {refreshUnit} from '../engine/battle-stats.mjs';
const rom='acf307942c7dc645cbf66ae13127437de146a2c3ce89d68a55003509f2e97511';
const expect=(ok,message)=>{if(!ok)throw new RangeError(message);};
const clone=structuredClone;
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const stages=freeze(source.phases);
function fieldRows(stage){
 return {
  friendlyRows:stage.allies.map(({row,definition,x,y,other:[allocation,condition,flag,direction,hidden]})=>({
   row_index:row,definition,x,y,allocation_selector:allocation,condition_enabled:condition!==0,condition_flag:flag,direction_source:direction,hidden:!!hidden,
  })),
  enemyRows:stage.enemies.map(({row,definition,x,y,cls,level,hidden,raw:[condition,flag,direction,,control,lo,hi,,, ...tail]})=>({
   row_index:row,definition,x,y,allocation_selector:0,condition_enabled:condition!==0,condition_flag:flag,direction_source:direction,hidden,
   control_mode:control,target_argument_u16:lo|(hi<<8),class_source:cls,level_source:level,trailing_bytes:tail
  })),
 };
}
function enemyTemplates(stage,rules,controls){
 return stage.enemies.map(row=>{
  const actor=source.actors[row.definition], [strength,leadership,intelligence]=actor.base;
  return refreshUnit({
   definitionIndex:actor.id,nameJa:actor.nameJa,classIndex:row.cls,level:row.level,experience:0,lastLearnedStrategyMarker:0,
   entityControlClass:controls.has(actor.id)?9:1,itemSlots:Array(13).fill(255),status24:2,status25:2,status26:0,
   statsSource:{baseFields:{武力:strength,統率力:leadership,知力:intelligence},sourceField08:actor.sourceField08,itemInstances:[{slotId:255,definitionId:255}]},
  },rules);
 });
}
// Detached constructors only. A caller must still prove which allies and
// persistent actor/inventory/RNG state are admitted across the native handoff.
// Input party is the phase owner's verified roster, not a synthetic revival.
export function createChanganFormation({leg,base,party,statsRules,movementProfiles}={}){
 ({statsRules,movementProfiles}=withFreeEnemyRanks(statsRules,movementProfiles,party));
 const phase=stages[leg-1];
 expect((leg===1||leg===2)&&phase,'Unknown Free 長安 leg');
 expect(base?.sourceRomSha256===rom&&statsRules?.source_rom?.sha256===rom,'Wrong Free 長安 source identity');
 const ids=new Set(party?.map(p=>p.definitionIndex));
 expect(ids.size===party?.length&&ids.has(0),'Missing or duplicate carried Free 長安 actor');
 const controls=new Set(stages[0].setupActorControls.map(([id,control])=>{expect(control===9,'Original phase setup control mismatch');return id;}));
 const eligible=party.filter(p=>[0,6].includes(p.entityControlClass)&&!controls.has(p.definitionIndex));
 const used=new Set(phase.enemies.map(a=>a.definition));
 expect(eligible.some(p=>p.definitionIndex===0)&&eligible.every(p=>!used.has(p.definitionIndex)),'Invalid overlapping Free 長安 roster');
 for(const c of new Set(phase.enemies.map(x=>x.cls)))expect(statsRules.classes.some(r=>r.classIndex===c)&&
  movementProfiles.some(m=>m.classIndex===c),'Missing Free 長安 class '+c);
 const data=freeze({
  purpose:base.purpose,sourceRomSha256:rom,board:clone(source.board),nextBattleContext:{contextId:source.context,mapIndex:45,sceneMode:0x3000},
  variant:{id:source.context,scenarioBlock:8,entryFlags:Array(256).fill(false),...fieldRows(phase)},
  statsRules:clone(statsRules),movementProfiles:clone(movementProfiles),
  playerDefinitionPool:eligible.map(p=>p.definitionIndex),entityTemplates:[...clone(eligible),...enemyTemplates(phase,statsRules,controls)],
  emptyUnits:Array.from({length:45},(_,slotIndex)=>({...clone(base.constructor.units.find(u=>u.definitionIndex===null)),slotIndex}))
 });
 const spec=freeze(preparationSpec(data));
 const [,,op,retreatLocked,turnLimit,,,victoryEnabled,a,b,,defeatEnabled,c,d]=phase.header;
 expect(op===3&&turnLimit===25,'Original Free 長安 ally constructor mismatch');
 const header=freeze({turn_limit:turnLimit,scene_boolean_01c6:!!retreatLocked,
  death_conditions:{victoryEnabled:!!victoryEnabled,victoryDefinition:a|(b<<8),defeatEnabled:!!defeatEnabled,defeatDefinition:c|(d<<8)}});
 function deploy(selectedIds){
  expect(Array.isArray(selectedIds)&&selectedIds.length<=spec.capacity&&new Set(selectedIds).size===selectedIds.length&&
   Array.from(selectedIds).every(id=>spec.optionalDefinitions.includes(id)),'Invalid Free 長安 selection');
  return freeze(constructVariantUnits(data,selectedIds));
 }
 return freeze({data,header,leg,spec,deploy});
}
