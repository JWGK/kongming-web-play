// Physical animation RNG is game state, not a rendering timer. Native mode is
// latched by the exact tactical command, including replayed AI advance steps.
// Unknown/legacy commands have no mode and retain their earlier behavior.
import {advanceOriginalLcg,advanceOffPhysicalHpDisplay} from './original-rng.mjs';
export const NATIVE_PHYSICAL_PRE_HIT_DRAWS=150;
const variants=Object.freeze({attack_animated:'attack',advance_animated:'advance',strategy_animated:'strategy',item_animated:'item',attack_native_off:'attack',advance_native_off:'advance',strategy_native_off:'strategy',item_native_off:'item',exclusive_animated:'exclusive_strategy',exclusive_native_off:'exclusive_strategy'});
const canonicalKeys={attack_animated:['type','targetSlot'],advance_animated:['type'],strategy_animated:['type','strategyIndex','targetSlot'],item_animated:['type','inventoryIndex','targetSlot'],attack_native_off:['type','targetSlot'],advance_native_off:['type'],strategy_native_off:['type','strategyIndex','targetSlot'],item_native_off:['type','inventoryIndex','targetSlot'],exclusive_animated:['type','strategyIndex','targetSlot','weatherChoice'],exclusive_native_off:['type','strategyIndex','targetSlot','weatherChoice']};
export function decodePhysicalAnimationCommand(command){
 if(!command||!Object.hasOwn(variants,command.type))return null;
 if(Object.getPrototypeOf(command)!==Object.prototype)throw new TypeError('Plain native physical animation command required');
 const expected=canonicalKeys[command.type].concat(Object.hasOwn(command,'expectedRevision')?['expectedRevision']:[]).sort().join(',');
 if(Object.keys(command).sort().join(',')!==expected)throw new TypeError('Exact native physical animation command required');
 if(variants[command.type]!=='advance'&&(!Number.isInteger(command.targetSlot)||command.targetSlot<0||(command.targetSlot>44&&!(variants[command.type]==='exclusive_strategy'&&command.targetSlot===255))))throw new RangeError('Invalid target slot');
 if(variants[command.type]==='strategy'&&(!Number.isInteger(command.strategyIndex)||command.strategyIndex<0||command.strategyIndex>55))throw new RangeError('Invalid strategy index');
 if(variants[command.type]==='exclusive_strategy'&&(![20,21,22,42,54,55].includes(command.strategyIndex)||!Number.isInteger(command.weatherChoice)||command.weatherChoice<0||command.weatherChoice>2))throw new RangeError('Invalid exclusive strategy command');
 if(variants[command.type]==='item'&&(!Number.isInteger(command.inventoryIndex)||command.inventoryIndex<3||command.inventoryIndex>12))throw new RangeError('Invalid inventory index');
 if(Object.hasOwn(command,'expectedRevision')&&(!Number.isInteger(command.expectedRevision)||command.expectedRevision<0||command.expectedRevision>0xffffffff))throw new RangeError('Invalid native revision');
 return {...command,type:variants[command.type]};
}
export function encodePhysicalAnimationCommand(command,mode){
 if(mode!=='on'&&mode!=='off')throw new RangeError('Explicit physical animation mode required');
 if(!command||typeof command.type!=='string')throw new TypeError('Command required');
 if(Object.hasOwn(variants,command.type))throw new RangeError('Command is already mode-bound');
 if(mode==='off'||!['attack','advance','strategy','item','exclusive_strategy'].includes(command.type))return command;
 const modeCommand={...command,type:command.type==='exclusive_strategy'?'exclusive_animated':command.type+'_animated'};
 decodePhysicalAnimationCommand(modeCommand);
 return modeCommand;
}
/** Explicit new version; legacy raw actions remain byte-exact. The menu binding
 * must choose one of these per action, including AI advance. */
export function encodeNativeBattleCommand(command,mode){
 if(mode==='legacy')return command;
 if(mode==='on')return encodePhysicalAnimationCommand(command,'on');
 if(mode!=='off')throw new RangeError('Explicit native battle mode required');
 if(!command||typeof command.type!=='string')throw new TypeError('Command required');
 if(Object.hasOwn(variants,command.type))throw new RangeError('Command is already mode-bound');
 if(!['attack','advance','strategy','item','exclusive_strategy'].includes(command.type))return command;
 const modeCommand={...command,type:command.type==='exclusive_strategy'?'exclusive_native_off':command.type+'_native_off'};decodePhysicalAnimationCommand(modeCommand);return modeCommand;
}
const modeStack=[];
export function nativePhysicalAnimationActive(){return modeStack.at(-1)==='on'}
export function nativeBattleRulesActive(){return modeStack.length>0}
export function withNativePhysicalAnimation(run,mode='on'){
 if(typeof run!=='function'||!['on','off'].includes(mode))throw new TypeError('Synchronous native animation reducer and mode required');
 modeStack.push(mode);
 try{const out=run();if(out&&typeof out.then==='function')throw new TypeError('Native animation reducer must be synchronous');return out;}
 finally{modeStack.pop();}
}
// The only PRNG is the original 32-bit LCG. Raw steps are advanced using a
// bound of 2, which writes the same state as the native raw RNG call.
export function advanceNativePhysicalPrelude(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError('Original seed required');
 for(let i=0;i<NATIVE_PHYSICAL_PRE_HIT_DRAWS;i++)seed=advanceOriginalLcg(seed,2).state;
 return seed;
}
export function physicalAnimationPrelude(seed,active=nativePhysicalAnimationActive()){
 if(!active)return {seed,metadata:null};
 return {seed:advanceNativePhysicalPrelude(seed),metadata:{physicalAnimation:'on',physicalAnimationSeed:seed}};
}
export function physicalAnimationPostlude(seed,damage,applyLegacyOffHpDraws=false,active=nativePhysicalAnimationActive()){
 return damage>0&&(active||nativeBattleRulesActive()||applyLegacyOffHpDraws)?advanceOffPhysicalHpDisplay(seed):seed;
}
