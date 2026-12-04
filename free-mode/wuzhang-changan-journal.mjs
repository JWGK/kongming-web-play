// Extra journal at an independently authenticated Changan story checkpoint.
// Do not replace the historical entry snapshot, RNG, turn count or save slot.
import {advanceWuzhangCumulativeProjection,restoreWuzhangCumulativeProjection}
  from './wuzhang-free-result-projection.mjs';
import {wuzhangUnlockStatus} from './wuzhang-unlock.mjs';

const owner='chapter5-changan-source';
const cursors=new Set(['5:0:0:0:21','5:0:1:14:2']);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const position=(cursor,atChoice,atOp)=>({cursor:[...cursor],atChoice,atOp});
const between=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
function need(ok,why){if(!ok)throw new RangeError('Free Wuzhang Changan '+why);}
export function changanRewardMarks(record,opCount){
  if(!Object.hasOwn(record,'freeWuzhangV1'))return [];
  const marks=record.freeWuzhangV1;
  need(record.chapter===owner&&Array.isArray(marks)&&marks.length>=1&&marks.length<=8,'owner or count');
  for(let i=0;i<marks.length;i++){
    const m=marks[i],p=marks[i-1];
    need(m&&Object.keys(m).sort().join(',')==='atChoice,atOp,cursor,projection'&&
      Array.isArray(m.cursor)&&m.cursor.length===5&&m.cursor.every(v=>between(v,65535))&&
      cursors.has(m.cursor.join(':'))&&between(m.atChoice,record.choices.length)&&between(m.atOp,opCount)&&
      (!p||(p.atChoice<=m.atChoice&&p.atOp<=m.atOp&&
        !(p.atChoice===m.atChoice&&p.atOp===m.atOp&&same(p.cursor,m.cursor)))),'journal boundary');
  }
  return marks;
}
export function applyChanganRewardMark(campaign,mark){
  need(wuzhangUnlockStatus(campaign.nativeRecordState)==='unlocked','native qualifying record required');
  campaign.persistentState=restoreWuzhangCumulativeProjection(campaign.persistentState,mark.projection);
}
export function makeChanganRewardRecord(record,check,receipt,selected){
  const opCount=record.townOperations?.length??0;
  const marks=changanRewardMarks(record,opCount);
  need(record.chapter===owner&&cursors.has(record.cursor.join(':')),'source cursor');
  const pos=position(record.cursor,record.choices.length,opCount),last=marks.at(-1);
  const replace=last&&same(position(last.cursor,last.atChoice,last.atOp),pos);
  need(replace||marks.length<8,'journal full');
  // Obtain a second canonical replay without the current mark if aggregating.
  // Earlier marks and all ordinary story choices/town activity remain intact.
  const earlier=replace?marks.slice(0,-1):marks;
  const clean={...record};delete clean.freeWuzhangV1;
  if(earlier.length)clean.freeWuzhangV1=earlier;
  const stock=check(clean);
  need(wuzhangUnlockStatus(stock.nativeRecordState)==='unlocked','native qualifying record required');
  const projection=advanceWuzhangCumulativeProjection(stock.persistentState,replace?last.projection:null,receipt,selected);
  return {...clean,freeWuzhangV1:[...earlier,{...pos,projection}]};
}
