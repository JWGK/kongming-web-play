import {allCarriedItemIds} from "./item-stacks.mjs?v=0.73.249";
// Native town abilities. Browser verification of held items is separate from
// stock declarations; this module never adds an item to a shop or save.
const sourceRom='acf307942c7dc645cbf66ae13127437de146a2c3ce89d68a55003509f2e97511';
const abilities=[
  {field:'統率力',label:'統率力',seed:176,fruit:177,secondary:6},
  {field:'武力',label:'武力',seed:178,fruit:179,secondary:1},
  {field:'知力',label:'智力',seed:180,fruit:181,secondary:2},
].map(Object.freeze);
const byId=new Map(abilities.flatMap(row=>[[row.seed,{row,amount:3}],[row.fruit,{row,amount:8}]]));
export const isTownAbilityId=id=>byId.has(id);
function authentic(item){
 const match=byId.get(item?.definitionId);
 return match&&item.family===24&&item.primaryEffectType===12&&item.primaryMagnitude===match.amount&&
   item.secondaryEffectType===match.row.secondary&&item.secondaryMagnitude===0?match:null;
}
export function hasNativeTownAbility(rules,id){
 return rules?.source_rom?.sha256===sourceRom&&!!authentic(rules.itemDefinitions?.find(item=>item.definitionId===id));
}
export function townAbilityText(event){
 const type=byId.get(event?.definitionId);
 if(!type||event.ability!==type.row.field||!Number.isInteger(event.increase)||event.increase<1||event.increase>type.amount)
   throw new RangeError('Invalid official town ability result');
 return `${type.row.label}提升了 ${event.increase} 點！`;
}
export function validTownAbilityChange(event,before,after){
 const type=byId.get(event?.definitionId);
 return !!type&&event.ability===type.row.field&&Number.isInteger(event.before)&&event.before>=0&&
   Number.isInteger(event.after)&&event.after<=255&&event.after===Math.min(255,event.before+type.amount)&&
   event.after-event.before===event.increase&&event.increase>0&&
   (before===undefined||before===event.before)&&(after===undefined||after===event.after);
}
function counts(p){
 const totals=Array(255).fill(0);
 for(let slot=0;slot<255;slot++)totals[slot]=p.warehouseCounts[slot];
 for(const actor of p.party)for(const slot of allCarriedItemIds(actor))totals[slot]++;
 return totals;
}
// Legacy independent maps must justify unsold items via consumed inventory;
// newer road owners already re-run each individual action and compare its carry.
export function validateTownAbilities({baseline,current,rules,sold,exactJournal=false}){
 const prev=new Map(baseline.party.map(u=>[u.definitionIndex,u]));
 let a,b;
 function allowance(id){
   if(!hasNativeTownAbility(rules,id))return 0;
   if(exactJournal||sold.has(id))return Infinity;
   a??=counts(baseline);b??=counts(current);
   return Math.max(0,baseline.itemInstances.reduce((n,row,slot)=>n+(row.definitionId===id?a[slot]-b[slot]:0),0));
 }
 for(const {field,seed,fruit} of abilities){
   const changes=[];
   for(const row of current.party){
     const before=prev.get(row.definitionIndex)?.baseFields?.[field],after=row.baseFields?.[field];
     if(!Number.isInteger(before)||!Number.isInteger(after)||before<0||after<before||after>255)return false;
     if(before!==after)changes.push([255-before,after-before]);
   }
   if(!changes.length)continue;
   const seedLimit=allowance(seed),fruitLimit=allowance(fruit);
   // Keep a Pareto frontier: for equal or greater cost in both items a path
   // can never prove an additional actor's change. Per-actor search bounded by 255.
   let frontier=[[0,0]];
   for(const [head,gain] of changes){
     const options=[];
     for(let m=0;m<=Math.min(seedLimit,Math.ceil(head/3));m++){
       const q=gain-3*m;
       const u=gain===head?Math.max(0,Math.ceil(q/8)):q/8;
       if(Number.isInteger(u)&&u>=0&&u<=fruitLimit)options.push([m,u]);
     }
     if(!options.length)return false;
     const best=new Map();
     for(const [pm,pu] of frontier)for(const [m,u] of options){
       const sm=pm+m,su=pu+u;
       if(sm<=seedLimit&&su<=fruitLimit&&su<(best.get(sm)??Infinity))best.set(sm,su);
     }
     let minFruit=Infinity;
     frontier=[...best].sort((x,y)=>x[0]-y[0]).filter(([,u])=>u<minFruit?(minFruit=u,true):false);
     if(!frontier.length)return false;
   }
 }
 return true;
}
