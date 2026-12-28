// Browser-only presentation preference. Never part of original config words,
// campaign records, RNG, command receipts, or action/acknowledgement policy.
export const BATTLE_TEMPO_KEY='kongming.presentation-tempo.v1';
const factors=Object.freeze({normal:1,fast:2,extreme:3});
export const normalizePresentationTempo=value=>Object.hasOwn(factors,value)?value:'normal';
export const presentationTempoFactor=value=>factors[normalizePresentationTempo(value)];
export function createBattleTempoPreference(storageProvider=()=>globalThis.localStorage){
 let value;
 return Object.freeze({
  get(){if(value===undefined){try{value=normalizePresentationTempo(storageProvider()?.getItem(BATTLE_TEMPO_KEY))}catch{value='normal'}}return value;},
  set(next){value=normalizePresentationTempo(next);try{storageProvider()?.setItem(BATTLE_TEMPO_KEY,value)}catch{/* In-memory preference remains usable. */}return value;}
 });
}
export const battleTempoPreference=createBattleTempoPreference();
// The settings dialog stages the selection; only successful confirmation writes it.
export function createBattleTempoSettings(select,preference=battleTempoPreference){
 if(!select)throw new TypeError('Tempo selector required');
 return Object.freeze({open(){select.value=preference.get();},apply(){return preference.set(select.value);},cancel(){select.value=preference.get();}});
}
export const currentBattleTempoFactor=()=>presentationTempoFactor(battleTempoPreference.get());
export function scalePresentationDuration(milliseconds,factor=1){
 if(!Number.isFinite(milliseconds)||milliseconds<0||!Object.values(factors).includes(factor))throw new RangeError('Invalid presentation duration or tempo');
 return milliseconds/factor;
}
// Preserve authored, readable result message frames even at accelerated tempo.
// For normal speed exactly the existing uniform timebase is retained. Accelerated
// frames use a cumulative schedule; skipped visual frames never skip their cues.
export function createPresentationFrameClock(frames,hz,factor=1){
 if(!Array.isArray(frames)||frames.length===0||!Number.isFinite(hz)||hz<=0||!Object.values(factors).includes(factor))throw new RangeError('Invalid frame clock');
 const step=1000/hz,last=frames.length-1;
 if(factor===1)return Object.freeze({timeAt:i=>i*step,frameAt:elapsed=>Math.max(0,Math.min(last,Math.floor(elapsed*hz/1000)))});
 const cumulative=[0];
 for(let i=0;i<last;i++)cumulative.push(cumulative[i]+step/(frames[i]?.sourceMessageWait?1:factor));
 return Object.freeze({
  timeAt:i=>cumulative[Math.max(0,Math.min(last,i))],
  frameAt:elapsed=>{let lo=0,hi=last;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(cumulative[mid]<=elapsed)lo=mid;else hi=mid-1}return lo;}
 });
}
