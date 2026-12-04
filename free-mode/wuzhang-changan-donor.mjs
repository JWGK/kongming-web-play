// Changan branch attachment point. Only call with the game's existing
// canonical storyManualRead and owning chapter4WuzhangHost.prepareStoryManual.
// This is read-only; it does not write rewards or publish a chapter.
import {wuzhangUnlockStatus} from './wuzhang-unlock.mjs';
const cursors=new Set(['5:0:0:0:21','5:0:1:14:2']);
function exactManualTime(turns,frame) {
 return turns===null?frame.turns===null:
   Number.isInteger(turns)&&turns>=0&&turns<=0xffffffff&&
   frame.turns===(turns&65535)&&(frame.totalTurns===undefined||frame.totalTurns===turns);
}
export function admitWuzhangChanganDonor(raw,{readStoryManual,prepareStoryManual}={}){
 if(typeof readStoryManual!=='function'||typeof prepareStoryManual!=='function')
   throw new TypeError('Exact story frame and owner required');
 let admitted, candidate;
 try{
   admitted=readStoryManual(raw);
   const {record,frame}=admitted??{};
   if(!record||frame?.wrapped!==true||frame.channel!=='manual'||
     record.chapter!=='chapter5-changan-source'||!Array.isArray(record.cursor)||
     !cursors.has(record.cursor.join(':'))||!exactManualTime(record.turns,frame))
     return Object.freeze({status:'unsupported'});
   candidate=prepareStoryManual(record);
   const campaign=candidate?.model?.campaign;
   if(!campaign?.persistentState)throw new RangeError('Exact story carry required');
   const status=wuzhangUnlockStatus(campaign.nativeRecordState);
   if(status!=='unlocked')return Object.freeze({status});
   return Object.freeze({status:'unlocked',frame,record,campaign,candidate});
 }catch{
   return Object.freeze({status:'invalid'});
 }
}
