// Exact scripted duel animation draw plan, from native result table 0x8A254.
// Only a version-bound ON reducer consumes draws; old effect shape remains unchanged.
import {nativePhysicalAnimationActive} from './physical-animation-mode.mjs?v=0.73.257-native-animation';
import {advanceOriginalLcg} from './original-rng.mjs';
const cueResults=Object.freeze([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 19, 16, 16, 18, 18, 17, 19, 17, 19, 19, 16, 16, 17, 19, 3, 17, 19, 17, 16, 19, 18, 18, 18, 17, 19, 16, 16, 18, 18, 19, 16, 17, 18, 17, 19, 20, 17, 19, 2, 0, 17, 2, 1, 17, 19, 18, 16, 0, 21, 6, 18]);
export function nativeDuelDrawCount(cue,{enabled=true,resultLineAHeld=false}={}){
 if(!Number.isInteger(cue)||cue<0||cue>=cueResults.length||typeof enabled!=='boolean'||typeof resultLineAHeld!=='boolean')throw new RangeError('Unreviewed native duel plan');
 const k=cueResults[cue]&15;
 return enabled?(cue===63?9:36)+(![0,4].includes(k)&&!resultLineAHeld?16:0):0;
}
// Browser result-line hold/skip is not currently offered. Always execute the
// native normal released-A path. Rendering never mutates the PRNG.
export function nativeDuelReceipt(s,participants,args){
 if(!nativePhysicalAnimationActive())return {};
 const cue=args.argument_2_plus_2, sourceParams=[args.argument_0,args.argument_1,cue];
 const draws=nativeDuelDrawCount(cue),seed=s.rngState;
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Array.isArray(participants)||participants.length!==2||!sourceParams.every(x=>Number.isInteger(x)&&x>=0&&x<=79))throw new RangeError('Incomplete source-issued scripted duel');
 const originalParticipants=participants.map(u=>{
  const {slotIndex,definitionIndex,classIndex,entityControlClass}=u;
  if(![slotIndex,definitionIndex,classIndex,entityControlClass].every(Number.isInteger)||slotIndex<0||slotIndex>44||definitionIndex<0||definitionIndex>255||classIndex<0||classIndex>42||entityControlClass<0||entityControlClass>31)throw new RangeError('Unreviewed source duel participant');
  return {slotIndex,definitionIndex,classIndex,entityControlClass};
 });
 for(let j=0;j<draws;j++)s.rngState=advanceOriginalLcg(s.rngState,2).state;
 return {duelAnimation:'on',duelAnimationSeed:seed,duelAnimationDraws:draws,duelAnimationParticipants:originalParticipants,duelSourceParams:sourceParams,duelResultLineAHeld:false};
}
// The resolved receipt follows the same source command immediately; copy a
// marker only (never advance twice). Legacy OFF remains byte-for-byte.
export function nativeDuelResolvedReceipt(s){
 const p=s.pendingEffects.at(-1);
 return p?.type==='duel_started'&&p.duelAnimation==='on'?{duelAnimationResolved:'on'}:{};
}
