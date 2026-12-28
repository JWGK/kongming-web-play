import {validEquipmentBatchIntent} from "../engine/town-inventory-batch.mjs?v=0.73.297";
// An exterior action is evaluated on a detached copy. The story owner can
// reject a stale action or a failed native handoff without changing the
// existing view, source room, or carried inventory.
const savedVisits=Object.freeze(['town','world']);
const batchPrefix='inventory-batch:';
export function decodeDetachedTownBatchChoice(key){
  if(typeof key!=='string'||!key.startsWith(batchPrefix))return null;
  const text=key.slice(batchPrefix.length);
  if(text.length>32768)throw new RangeError('Invalid town batch input');
  const intent=JSON.parse(text), own=(o,fields)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).sort().join(',')===fields,
    int=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
  if(JSON.stringify(intent)!==text)throw new RangeError('Noncanonical town batch input');
  if(intent?.type==='strip'||intent?.type==='stripAllCarried'){
    if(!own(intent,'definitionIndex,type')||!(intent.definitionIndex===null||int(intent.definitionIndex,511)))throw new RangeError('Invalid strip batch input');
  }else if(intent?.type==='equipBatch'){
    if(!validEquipmentBatchIntent(intent))throw new RangeError('Invalid equipment batch input');
  }else if(intent?.type==='allocate'){
    if(!own(intent,'definitionIndex,items,type')||!int(intent.definitionIndex,511)||!Array.isArray(intent.items)||intent.items.length>255||
      !intent.items.every(row=>own(row,'itemSlotId,quantity')&&int(row.itemSlotId,254)&&int(row.quantity,99)&&row.quantity>0)||
      intent.items.reduce((n,row)=>n+row.quantity,0)>990)throw new RangeError('Invalid allocate batch input');
   }else if(intent?.type==='organize'){
    if(!own(intent,'definitionIndex,type')||!int(intent.definitionIndex,511))throw new RangeError('Invalid organize input');
  }else if(['use','return','transfer'].includes(intent?.type)){
    const want=intent.type==='transfer'?'definitionIndex,inventoryIndex,quantity,targetDefinitionIndex,type':'definitionIndex,inventoryIndex,quantity,type';
    if(!own(intent,want)||!int(intent.definitionIndex,511)||!int(intent.inventoryIndex,12)||intent.inventoryIndex<3||!int(intent.quantity,99)||intent.quantity<1||intent.type==='transfer'&&!int(intent.targetDefinitionIndex,511))throw new RangeError('Invalid stack batch input');
  }else throw new RangeError('Unknown town batch input');
  return {type:'inventory-batch',intent};
}
export function createDetachedTownSession(open, options, city) {
  const multi=Array.isArray(city),cities=multi?[...city]:[city];
  if(typeof open!=='function'||!cities.length||new Set(cities).size!==cities.length||
     cities.some(id=>!Number.isSafeInteger(id)||Object.is(id,-0)||id<0||id>63))
    throw new TypeError('Owned town factory and native cities required');
  const parse=visit=>{
    if(!multi)return savedVisits.includes(visit)?{stage:visit,city:cities[0]}:null;
    const match=typeof visit==='string'&&/^(town|world):(0|[1-9][0-9]?)$/.exec(visit);
    return match&&cities.includes(Number(match[2]))?{stage:match[1],city:Number(match[2])}:null;
  };
  const issued=new WeakMap();
  const publish=(serialized, view, carry)=>{
    const token=Object.freeze({});
    issued.set(token,serialized);
    return Object.freeze({token,view,carry});
  };
  function fork(serialized=null) {
    const operations=[], requests=[], routes=[];
    let live=false;
    const engine=open({...options,
      itemServicesFactory:value=>{
        const adapter=options.itemServicesFactory(value);
        if(typeof adapter.operateBatch!=='function')return adapter;
        return Object.freeze({...adapter,operateBatch(input){
          const actions=structuredClone(input.actions);
          if(!Array.isArray(actions)||actions.length>512||actions.some(a=>!['unequip','exchange','use','stackGroup','stackMove'].includes(a?.type)))throw new RangeError('Exact bounded native inventory operations required');
          const result=adapter.operateBatch(input);
          // Existing per-action observation remains untouched; the batch is
          // observed only after all detached native steps have succeeded.
          if(result.applied===true&&live)operations.push(...actions);
          return result;
        }});
      },
      observeOperation:action=>{if(live)operations.push(action);},
      request:request=>{if(live)requests.push(structuredClone(request));},
      route:(event,carry)=>{if(live)routes.push({event,carry:structuredClone(carry)});return true;},
    });
    if(serialized!==null)engine.restore(serialized);
    live=true;
    return {engine,operations,requests,routes};
  }
  function finish(engine) {
    const current=engine.view, carry=engine.carry;
    const view=current.inventoryBatch?Object.freeze({...current,inventoryBatch:Object.freeze({...current.inventoryBatch,transport:'dispute-city'})}):current;
    // Preserve only the item context that the existing UI uses, never insert
    // the controller's serialized checkpoint into a physical save.
    const checkpoint=publish(engine.serialize(),view,carry);
    return Object.freeze({...checkpoint,inventory:view.transaction?
      {transaction:view.transaction,persistentState:carry.persistentState}:null});

  }
  function read(token) {
    if(!issued.has(token))throw new RangeError('Town checkpoint does not belong to this origin');
    return issued.get(token);
  }
  const start=finish(fork().engine);
  return Object.freeze({
    start,
    saveLocation(token) {
      const {engine}=fork(read(token)), state=engine.getTownState();
      if(state.stage!=='saveSlots'||!cities.includes(state.city)||state.facility!==null||
         state.transaction!==null||!savedVisits.includes(state.returnStage))
        throw new RangeError('Exact settled native town save bank required');
      return multi?`${state.returnStage}:${state.city}`:state.returnStage;
    },
    restoreLocation(visit) {
      const target=parse(visit);
      if(!target)throw new RangeError('Invalid native town visit');
      const {engine}=fork();
      if(engine.getTownState().city!==target.city){
        engine.choose('world');
        engine.choose('city:'+target.city);
      }
      if(target.stage==='world')engine.choose('world');
      if(engine.view.stage!==target.stage||engine.getTownState().city!==target.city)
        throw new RangeError('Missing original town travel route');
      return finish(engine);
    },
    apply(token, action) {
      const {engine,operations,requests,routes}=fork(read(token));
      if(!action || typeof action!=='object')throw new TypeError('Town action required');
      const fields=Object.keys(action).sort().join(',');
      const batch=action.type==='inventory-batch'&&fields==='intent,type';
      if(batch){
        if(!engine.view.inventoryBatch)throw new RangeError('Current inventory batch context required');
        engine.choose(action);
      }else if(action.type==='choose'&&fields==='id,type'&&typeof action.id==='string')engine.choose(action.id);
      else if(fields==='type'&&['advance','back','openMenu','completeSave'].includes(action.type))engine[action.type]();
      else throw new RangeError('Unknown town action');
      if(batch?routes.length!==0||requests.length!==0||operations.length>512:routes.length+requests.length>1||operations.length>1)
        throw new RangeError('Town action produced multiple outcomes');
      return Object.freeze({checkpoint:finish(engine),operations,request:requests[0]??null,route:routes[0]??null});
    },
  });
}
