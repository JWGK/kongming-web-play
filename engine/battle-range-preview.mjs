// Read-only battlefield presentation. Legal actions still come exclusively
// from the active route adapter's choices; overlays do not dispatch commands,
// mutate units, advance RNG, or make geometrically marked tiles selectable.
import {physicalRangeCode,targetingCoordinates} from './targeting.mjs';
const cardinal=[[0,-1],[1,0],[0,1],[-1,0]];
const unitAt=(units,slot)=>units.find(u=>u.slotIndex===slot&&u.state15===2&&u.position&&u.troops>0);
const isCell=(p,board)=>Number.isInteger(p?.x)&&Number.isInteger(p?.y)&&p.x>=0&&p.y>=0&&p.x<board.width&&p.y<board.height;
const cellKey=p=>p.x+','+p.y;
const empty=()=>new Map();
const includesPosition=(cells,p)=>cells?.some(q=>(q.position??q).x===p.x&&(q.position??q).y===p.y);
function sideMask(index){
 return [43,44,45,50].includes(index)?3:index>=34&&index<=51||index===53?1:0;
}
// These are the live native strategy resolver's area families (strategies.mjs).
// Native 19 differs from certain historical replay-only legacy command modes;
// the live title/field explicitly binds native battle mode for ON and OFF.
function areaOffsets(index){
 if(index===37||index===38)return [[0,0],...cardinal,[1,-1],[1,1],[-1,1],[-1,-1]];
 if(index===19||index<18&&index%6>=3||[27,29,31,47,49,51].includes(index))return [[0,0],...cardinal];
 return [[0,0]];
}
export function projectBattleRangePreview({state,choices,mode=null,targetSlot=null,locked=false}){
 const out=empty(),board=state?.board,units=state?.units;
 if(locked||!state?.boardVisible||choices?.phase!=='player'||choices.pendingEffect||choices.canAdvance||
    choices.sourceChoice||choices.sourceConfirmation||!board||!Array.isArray(units)||!Number.isInteger(choices.selection))return out;
 const actor=unitAt(units,choices.selection);
 if(!actor||actor.classIndex<0||actor.classIndex>39||!isCell(actor.position,board))return out;
 const kind=mode?.kind??mode?.type??null;
 const mark=(positions,tag)=>{
  for(const p of positions)if(isCell(p,board)){
   const k=cellKey(p);out.set(k,(out.get(k)??[]).concat(tag));
  }
 };
 // Before confirmation, preview the selected legal destination, not the
 // actor's prior position. No cursor hover or stale path can move the unit.
 if(!kind||kind==='attack'){
  if(!kind&&!['destination_selection','postmove_action_menu'].includes(choices.stage))return out;
  let position=actor.position;
  const next=state.transaction?.confirmed?null:state.transaction?.preview?.path?.at(-1);
  if(isCell(next,board)&&includesPosition(choices.destinations,next))position=next;
  mark(targetingCoordinates({position,rangeCode:physicalRangeCode(actor.classIndex),sideMask:0,width:board.width,height:board.height,units}),'attack');
  return out;
 }
 if(kind!=='strategy')return out;
 const index=mode.strategyIndex??mode.index;
 const row=choices.strategies?.find(r=>r.strategyIndex===index);
 if(!row?.usable||!Number.isInteger(row.rangeCode))return out;
 if(row.exclusive&&!['enemyAdjacent','allyAdjacent'].includes(row.targetMode))return out;
 const mask=row.exclusive?Number(row.targetMode==='allyAdjacent'):sideMask(index);
 if(index===37||index===38)mark([actor.position],'cast');
 else mark(targetingCoordinates({position:actor.position,rangeCode:128|row.rangeCode,sideMask:mask,width:board.width,height:board.height,units}),'cast');
 // The existing target picker remains the sole legal-target authority.
 // Show potential area, not a guarantee of success or injury.
 const selected=index===37||index===38?actor.slotIndex:targetSlot;
 if(!row.targets?.includes(selected))return out;
 const primary=unitAt(units,selected);
 if(primary)mark(areaOffsets(index).map(([dx,dy])=>({x:primary.position.x+dx,y:primary.position.y+dy})),'effect');
 return out;
}
const label={attack:'預覽攻擊範圍',cast:'策略施放範圍',effect:'策略影響範圍'};
export function paintBattlePreviewCell(cell,tags){
 // Called after the existing renderer has assigned the baseline aria label.
 // Keep the marks separate from selection, destinations and legal targets.
 if(tags?.length){
  cell.setAttribute('data-km-preview',tags.join(' '));
  const base=cell.getAttribute('aria-label')??'';
  cell.setAttribute('aria-label',base+' '+tags.map(t=>label[t]).join('、'));
 }else cell.removeAttribute('data-km-preview');
}
