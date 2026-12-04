/** Exact wugong source binding. Structural validity is never current origin authority. */
import {validateChapter5ChanganRules} from './chapter5-changan-source.mjs';
import {source,statsDelta} from './chapter5-wugong-source-constants.mjs';
const stable=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(stable):Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])]))):x;
export const sameChapter5Wugong=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const need=(v,m)=>{if(!v)throw new TypeError(m);},clone=structuredClone;
export const CHAPTER5_WUGONG_CONTEXTS=Object.freeze(['5:0:6','5:0:7']);
export const isChapter5WugongContext=id=>CHAPTER5_WUGONG_CONTEXTS.includes(id);
const pin=id=>{need(isChapter5WugongContext(id),'Unknown wugong context');return source.profiles.find(p=>p.contextId===id);};
export const chapter5WugongProfile=id=>clone(pin(id));
export function chapter5WugongSourceCursors(id){const p=pin(id);return clone({friendlyConstructorSourceCursor:p.friendlyConstructorSourceCursor,preparationSourceCursor:p.preparationSourceCursor,enemyConstructorSourceCursor:p.enemyConstructorSourceCursor});}
export function validateChapter5WugongBoard(b){const p=source.profiles[0].board;need(b?.width===32&&b.height===22&&sameChapter5Wugong(b.terrain,p.terrain),'Exact map38 immutable board');}

export function validateChapter5WugongProfile(p){need(sameChapter5Wugong(p,pin(p?.contextId)),'Exact wugong profile');return p;}
export function validateChapter5WugongAdditions(a){need(sameChapter5Wugong(a,source.sourceInitialEntityTemplateAdditions),'Exact wugong enemy recipes');}
export function validateChapter5WugongStatsDelta(d){need(sameChapter5Wugong(d,statsDelta),'Exact wugong item delta');}
export function validateChapter5WugongRules(stats,movement,strategy){const n=statsDelta.append.itemDefinitions.length;need(sameChapter5Wugong(stats?.itemDefinitions?.slice(-n),statsDelta.append.itemDefinitions)&&sameChapter5Wugong(stats?.scopeItemDefinitionIds?.slice(-n),statsDelta.append.scopeItemDefinitionIds),'Exact Wugong appended item rules');return validateChapter5ChanganRules({...stats,itemDefinitions:stats.itemDefinitions.slice(0,-n),scopeItemDefinitionIds:stats.scopeItemDefinitionIds.slice(0,-n)},movement,strategy);}
export function validateChapter5WugongRuntimeData(d){const n=d?.nextBattleContext,p=pin(n?.contextId);need(d.rulesVersion==='chapter5-wugong-engine-1'&&n.mapIndex===38&&d.variant?.id===p.contextId&&d.variant.scenarioBlock===p.block,'Exact wugong runtime identity');validateChapter5WugongBoard(d.board);need(sameChapter5Wugong(d.scenario,p.scenario),'Exact wugong scenario');for(const[k,v]of Object.entries(chapter5WugongSourceCursors(p.contextId)))need(sameChapter5Wugong(n[k],v),'Exact wugong constructor cursor');need(sameChapter5Wugong(n.header,p.friendlyDeployment)&&sameChapter5Wugong(d.variant.friendlyRows,p.friendlyDeployment.rows.filter(r=>r.definition!==65535&&r.allocation_selector===1))&&sameChapter5Wugong(d.variant.enemyRows,p.enemyDeployment.rows.filter(r=>r.definition!==65535))&&n.activeGroupStart===2&&sameChapter5Wugong(n.reviewedDuels,p.reviewedDuels),'Exact wugong constructors/groups/duels');}
export function validateChapter5WugongEffect(id,record,command,e){const c=pin(id).scenario.scripts[record]?.commands[command];need(c&&c.opcode===e.opcode&&sameChapter5Wugong(c.decoded,e.arguments),'Unreviewed wugong source effect');}
export function chapter5WugongCompletionReceipt(id,kind){const p=pin(id),expected=p.block===6?'next-block-consumed':'terminal-ff-consumed';need(kind===undefined||kind===expected,'Exact Wugong branch exit kind');return {sourceCursor:{root:5,section:0,block:p.block,record:11,commandIndex:10},pendingNextContext:{root:5,section:0,block:8},kind:expected,narrativeOutcome:'chapter5-wugong-victory',strategyBlock:p.block};}
export function isChapter5WugongCompletionCursor(id,v){const r=chapter5WugongCompletionReceipt(id),transition=r.kind==='next-block-consumed'?'set_block':'next_block';return v?.status==='complete'&&v.sceneMode===0x1000&&v.returnCode===0&&v.transition?.kind===transition&&v.transition.blockIndex===8&&v.recordIndex===11&&v.commandIndex===10;}
/** Delayed conservative evidence: successful ACK of a fixed ordinary effect.
 * Not native message-entry timing, not native knowledge, not traversal authority. */
export function chapter5WugongDialogueBinding(id,record,commandIndex){const p=pin(id),c=p.scenario.scripts[record]?.commands[commandIndex];need(c?.opcode===0,'Exact ordinary wugong source command');return {contextId:id,record,commandIndex,sourceCommandOffset:c.romOffset,textReference:c.decoded.value_u16,siteKey:`rom:${c.romOffset.toString(16)}:dialogue`};}
export function chapter5WugongDialogueKeys(id){return pin(id).scenario.scripts.flatMap((s,r)=>s.commands.flatMap((c,k)=>c.opcode===0?[chapter5WugongDialogueBinding(id,r,k).siteKey]:[]));}
export function validateChapter5WugongCompletedDialogueEffects(value,id){const keys=chapter5WugongDialogueKeys(id);need(Array.isArray(value)&&value.length<=keys.length&&sameChapter5Wugong(value,keys.filter(k=>value.includes(k))),'Finite canonical completed dialogue effects');return value;}
export function validateChapter5WugongDialogueEffect(e,s,id){need(e?.type==='dialogue'&&s.scenario?.vm,'Issued ordinary dialogue head required');const b=e.sourceDialogueBinding,v=s.scenario.vm;need(b&&b.contextId===id&&b.record===v.recordIndex&&b.commandIndex+1===v.commandIndex&&sameChapter5Wugong(b,chapter5WugongDialogueBinding(id,b.record,b.commandIndex))&&e.value_u16===b.textReference,'Exact consumed source dialogue binding');return b;}
export function acknowledgeChapter5WugongDialogueEffect(s,e,id){const b=validateChapter5WugongDialogueEffect(e,s,id);validateChapter5WugongCompletedDialogueEffects(s.completedDialogueEffects,id);return chapter5WugongDialogueKeys(id).filter(k=>k===b.siteKey||s.completedDialogueEffects.includes(k));}
/** Fixed existing removal quote: consumes normally but is not source00 evidence. */
export function isChapter5WugongRemovalQuote(e){if(!e||Object.getPrototypeOf(e)!==Object.prototype)return false;const d=Object.getOwnPropertyDescriptors(e),keys=Reflect.ownKeys(d);return keys.length===3&&['id','type','textKey'].every(k=>Object.hasOwn(d,k)&&d[k].enumerable&&Object.hasOwn(d[k],'value'))&&typeof d.id.value==='string'&&/^\d+:\d+$/.test(d.id.value)&&d.type.value==='dialogue'&&['removal_quote:0','removal_quote:1','removal_quote:2','removal_quote:3','removal_quote:6','removal_quote:55','removal_quote:56','removal_quote:57'].includes(d.textKey.value);}



// Web correction requested by Gavin. Keep the ROM source table untouched:
// Map38 event 5 matches 關索 (21) against 夏侯霸 (124), but its
// original level opcode names 關興 (8) in both branches.
export function wugongDuelLevelRecipient(contextId,vm,args) {
  return (contextId==='5:0:6'||contextId==='5:0:7')&&
    vm?.recordIndex===5&&vm.commandIndex===3&&
    args.definition===8&&args.amount===1&&args.cap===99?21:args.definition;
}

// Kept separate from the pinned original media/text package, which is also
// used as the exact predecessor media configuration by subsequent chapters.
export function wugongDuelLocale(locale) {
  const ja='関興はレベルが上がった！',old='關興的等級提升了！',now='關索的等級提升了！';
  const ids=['5:0:7657','5:0:8508'];
  if (!ids.every(id=>locale.bySystemId[id]===old) || locale.bySource[ja]!==old)
    throw new RangeError('Unexpected original Wugong duel panel');
  const bySystemId={...locale.bySystemId,...Object.fromEntries(ids.map(id=>[id,now]))};
  const bySource={...locale.bySource,[ja]:now};
  for(let i=1;i<=now.length;i++)bySource[now.slice(0,i)]=now.slice(0,i);
  const sourceRuns=locale.bySourceRuns[ja];
  if(sourceRuns?.length!==1||sourceRuns[0].kind!=='text'||sourceRuns[0].text!==old)
    throw new RangeError('Unexpected original Wugong duel text runs');
  const runs=[{...sourceRuns[0],text:now}];
  const runVariants={...locale.runVariants};
  for (const [key,value] of Object.entries(runVariants)) {
    const source=JSON.parse(key);
    if(source.length===1&&source[0].kind==='text'&&source[0].text===ja)runVariants[key]=runs;
  }
  return {...locale,bySource,bySystemId,bySourceRuns:{...locale.bySourceRuns,[ja]:runs},runVariants};
}
