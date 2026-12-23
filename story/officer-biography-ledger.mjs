import {canonicalIds,biographyIds} from './officer-biography-ids.mjs?v=0.73.255';
// Original owns flags independently of manual slots (system sector 15).
export const biographyLedgerKey='kongming-officer-biographies.v1';
const valid=new Set(biographyIds);
export function canonicalBiographyId(id){
 if(!Number.isInteger(id)||id<0||id>=canonicalIds.length)return null;
 const target=canonicalIds[id]??id;
 return valid.has(target)?target:null;
}
function normalize(data){
 const seen=[],unique=new Set(),read=new Set(Array.isArray(data?.read)?data.read.filter(id=>valid.has(id)):[]);
 for(const id of [0,1,2,3,...(Array.isArray(data?.seen)?data.seen:[])])if(valid.has(id)&&!unique.has(id)){unique.add(id);seen.push(id);}
 return {version:1,seen,read:seen.filter(id=>read.has(id))};
}
export function createBiographyLedger(storage){
 let memory=normalize(null);
 function refresh(){
  try{const src=normalize(JSON.parse(storage.getItem(biographyLedgerKey)??'null'));
   memory=normalize({seen:[...src.seen,...memory.seen],read:[...src.read,...memory.read]});
  }catch{}
  return memory;
 }
 function write(next){memory=normalize(next);try{storage.setItem(biographyLedgerKey,JSON.stringify(memory));}catch{}return memory;}
 return Object.freeze({
  snapshot(){return structuredClone(refresh());},
  encounter(ids){const old=refresh(),seen=new Set(old.seen);for(const raw of ids??[]){const id=canonicalBiographyId(raw);if(id!==null)seen.add(id);}
   if(seen.size!==old.seen.length)write({...old,seen:[...seen]});
   return [...seen];},
  markRead(raw){const id=canonicalBiographyId(raw),old=refresh();if(id===null||!old.seen.includes(id))return false;
   if(!old.read.includes(id))write({...old,read:[...old.read,id]});return true;}
 });
}
let singleton;
const published=new Set();
export function biographyLedger(){
 if(!singleton){let storage;try{storage=globalThis.localStorage;}catch{}singleton=createBiographyLedger(storage??{getItem:()=>null,setItem:()=>{}});}
 return singleton;
}
export function recordBiographyEncounters(ids,doc=globalThis.document){
 // The Free Mode original does not alter the encounter flags.
 if(doc?.body?.classList.contains('free-xinye-active')||doc?.body?.classList.contains('title-only'))return;
 const unseen=[];for(const raw of ids??[]){const id=canonicalBiographyId(raw);if(id!==null&&!published.has(id)){published.add(id);unseen.push(id);}}
 if(unseen.length)biographyLedger().encounter(unseen);
}
export function recordBiographyView(view,doc){
 // Observe only currently published source actor IDs, never generated test/replay models.
 const ids=[];
 for(const row of view?.menuOptions??[]){if(row.enabled===false)continue;
  if(Number.isInteger(row.definitionIndex))ids.push(row.definitionIndex);
  if(Number.isInteger(row.npcDefinition))ids.push(row.npcDefinition);
  if(typeof row.greeted==="boolean"&&/^talk:\d+$/.test(row.id??""))ids.push(Number(row.id.slice(5)));
 }
 for(const row of view?.party??[])if(Number.isInteger(row.definitionIndex))ids.push(row.definitionIndex);
 if(Number.isInteger(view?.dialogue?.speakerDefinition))ids.push(view.dialogue.speakerDefinition);
 recordBiographyEncounters(ids,doc);
}
