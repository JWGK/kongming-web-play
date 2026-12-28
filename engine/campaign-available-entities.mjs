/** Source F7F0/18A70/16FC0 availability: persistent low-five control 0 or 6.
 * This is a partition of known entity history, not a historical recruitment flag.
 */
import {persistentEntityFields} from './campaign-entities.mjs';
import {partitionKnownCampaignEntities} from "./campaign-handoff.mjs?v=0.73.278";
export {partitionKnownCampaignEntities};
const clone=structuredClone;
/** Mechanical operation only, not source-event admission. Callers must prove the
 * operation and (separately) any first writer before calling. Missing history is
 * never inferred from a definition ID. Initializers return a reviewed row; they
 * do not run for known records. No receipts or save fields are introduced. */
export function applyAuthorizedCampaignEntityOperation(carry,effect,{initializeMissing}={}){
 const out=clone(carry),p=out.persistentState,o=out.campaignEntityOverrides;
 let e=p.party.find(e=>e.definitionIndex===effect.definitionIndex)??o.entries.find(e=>e.definitionIndex===effect.definitionIndex);
 if(!e){
  if(!initializeMissing)throw new TypeError('Unknown prior story entity history');
  e=persistentEntityFields(initializeMissing());
  if(e.definitionIndex!==effect.definitionIndex)throw new TypeError('Reviewed initializer identity mismatch');
  o.entries.push(e);o.origins[e.definitionIndex]='source-initial-supported-prefix';
 }
 if(effect.levelDelta!==undefined)e.level=Math.min(99,e.level+effect.levelDelta);
 else if(effect.control!==undefined)e.entityControlClass=effect.control;
 else if(effect.classIndex!==undefined)e.classIndex=effect.classIndex;
 else throw new TypeError('Missing source entity operation');
 Object.assign(out,partitionKnownCampaignEntities(p,o));return out;
}
export function applyReviewedStoryEntityMutation(carry,effect,{sourceInitialEntityTemplates}={}){
 const keys=Object.keys(effect??{}).sort().join(','),{definitionIndex:d,levelDelta,control}=effect??{};
 if(!['control,definitionIndex','definitionIndex,levelDelta'].includes(keys)||!(control===6&&[5,7,47].includes(d)||Number.isInteger(levelDelta)&&levelDelta==={5:5,7:1,47:4}[d]))throw new TypeError('Unreviewed source entity mutation');
 if(!carry.persistentState||carry.campaignEntityOverrides?.version!==2)throw new TypeError('Known persistent entity partition required');
 return applyAuthorizedCampaignEntityOperation(carry,effect,{initializeMissing:()=>{
  if(d!==5)throw new TypeError('Missing observed recruited entity history');
  const t=sourceInitialEntityTemplates?.find(t=>t.definitionIndex===5);
  if(!t)throw new TypeError('Reviewed initial Ma Su template required');return t;
 }});
}
