import {physicalClassAllowed} from "./physical-profile.mjs?v=0.73.286";
/** Source 373B4 category -> 8C228 facing offset: arrows1, cannon2, tiger0.
 * Only individually reviewed class domains are enabled. */
import {UnsupportedRuleError} from './abilities.mjs';
export function battleFacingPair(actor,target,{physicalProfile=null}={}, {runtime=false,reject=rule=>{throw new UnsupportedRuleError(rule)}}={}){
 if(!physicalClassAllowed(actor,physicalProfile,runtime))reject('battle_facing_class');
 if(!actor.position||!target.position)throw new RangeError('Facing participants must be on-grid');
 const a=structuredClone(actor),b=structuredClone(target),offset=[12,13,14].includes(a.classIndex)?2:[3,4,5,15,16].includes(a.classIndex)?1:0;
 let da=null,db=null;
 if(a.position.x+offset<b.position.x){da=1;db=3;}else if(a.position.x-offset>b.position.x){da=3;db=1;}
 else if(a.position.y+offset<b.position.y){da=2;db=0;}else if(a.position.y-offset>b.position.y){da=0;db=2;}
 if(da!==null){a.facing18=da;b.facing18=db;if(da===1){a.flags16|=16;b.flags16&=~16;}else if(da===3){a.flags16&=~16;b.flags16|=16;}}
 return {actor:a,target:b};
}
