import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BATTLE_TEMPO_KEY,createBattleTempoPreference,createBattleTempoSettings,scalePresentationDuration,presentationTempoFactor,createPresentationFrameClock} from '../../engine/battle-presentation-tempo.mjs';
test('Browser-only settings stage/cancel/confirm, survive cold preference reload and fail safely',()=>{
 const values=new Map([['campaign-save','untouched']]),storage={getItem:key=>values.get(key)??null,setItem:(k,v)=>values.set(k,v)};
 const pref=createBattleTempoPreference(()=>storage),select={value:''},ui=createBattleTempoSettings(select,pref);
 ui.open();assert.equal(select.value,'normal');
 select.value='extreme';ui.cancel();assert.equal(select.value,'normal');assert.equal(values.has(BATTLE_TEMPO_KEY),false);
 select.value='fast';ui.apply();assert.equal(createBattleTempoPreference(()=>storage).get(),'fast');
 select.value='extreme';ui.apply();assert.equal(createBattleTempoPreference(()=>storage).get(),'extreme');
 assert.equal(values.get('campaign-save'),'untouched');assert.equal(values.size,2);
 values.set(BATTLE_TEMPO_KEY,'unknown');assert.equal(createBattleTempoPreference(()=>storage).get(),'normal');
 const blocked=createBattleTempoPreference(()=>{throw Error('storage unavailable')});assert.equal(blocked.get(),'normal');blocked.set('extreme');assert.equal(blocked.get(),'extreme');
});
test('All three modes preserve normal duration, accelerate only timed work, preserve message dwell and cue sequence',()=>{
 const frames=Array.from({length:400},(_,i)=>({sourceMessageWait:i>=60&&i<205,cues:i%11===0?[i]:[]}));
 const hz=16777216/280896,base=createPresentationFrameClock(frames,hz,1);
 for(const [mode,factor] of [['normal',1],['fast',2],['extreme',3]]){
  assert.equal(presentationTempoFactor(mode),factor);
  for(const duration of [0,16,240,500,10000])assert.equal(scalePresentationDuration(duration,factor),duration/factor);
  const clock=createPresentationFrameClock(frames,hz,factor);
  assert.ok(Math.abs((clock.timeAt(205)-clock.timeAt(60))-145*1000/hz)<1e-8);
  assert.ok(Math.abs(clock.timeAt(60)-60*1000/hz/factor)<1e-8);
  const cues=[],expected=frames.flatMap(f=>f.cues);let last=-1;
  for(let time=0;last<frames.length-1;time+=41){
   const i=clock.frameAt(time);assert.ok(i>=last);
   for(let j=last+1;j<=i;j++)cues.push(...frames[j].cues);
   last=i;
  }
  assert.deepEqual(cues,expected);
  if(factor===1)for(let t=0;t<10000;t+=13)assert.equal(clock.frameAt(t),Math.min(frames.length-1,Math.floor(t*hz/1000)));
  else assert.ok(clock.timeAt(399)<base.timeAt(399));
 }
});
test('Production shared presenter scales movement and all three native overlay types, not command pump or save config',()=>{
 const s=fs.readFileSync(new URL('../../site.bundle.mjs',import.meta.url),'utf8'),start=s.indexOf('  async function mu(We, Ze, ctx=null)'),end=s.indexOf('  n(mu, "present");',start),present=s.slice(start,end);
 assert.match(present,/normalSpeed=kmCurrentBattleTempoFactor/);assert.match(present,/duration: er/);assert.match(present,/let Fn = pace\(Jn.durationTicks/);assert.match(present,/cue:sound,normalSpeed,bgm/);assert.equal((present.match(/cue:sound,normalSpeed/g)||[]).length,3);
 assert.equal((s.match(/kmStockOrdinaryEffectsByDocument.get\(/g)||[]).length,5);
 assert.match(s,/Exactly the three reviewed battle settings are required/);
 assert.equal((s.match(/kmTempoSettings.apply\(\)/g)||[]).length,2);
 assert.match(s,/kmTempoSettings.cancel\(\)/);
 const overlay=fs.readFileSync(new URL('../../engine/native-physical-overlay.mjs',import.meta.url),'utf8');
 assert.match(overlay,/scene.play\(token.canvas,\{normalSpeed,signal:/);
 const duel=fs.readFileSync(new URL('../../engine/native-duel-overlay.mjs',import.meta.url),'utf8');
 assert.match(duel,/await showDialogue\(sourceRows\)/);
 assert.match(duel,/if\(accepted!==true\|\|!current\(\)\)/);
});
