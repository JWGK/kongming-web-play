// One rolling previous record per manual slot, stored separately in IndexedDB.
// Never writes the main save bank, never touches suspend, and never uploads data.
import {createCampaignStorage} from '../campaign-storage.mjs?v=0.73.298';
import {decompressRecordText,recordTextChecksum} from './local-record-codec.mjs';
import {readFrame} from './display-frame-preview.mjs?v=0.73.298';
const LIMIT=2000550,dbName='kongming-previous-manual-records-v1',storeName='previous';
const keyOf=slot=>'kongming-first-battle.slot.v1.'+slot;
const validSlot=slot=>Number.isInteger(slot)&&slot>=1&&slot<=5;
const slotOf=key=>Number(/^kongming-first-battle\.slot\.v1\.([1-5])$/.exec(key??'')?.[1]);
const codec={expand:wire=>decompressRecordText(wire).text,checksum:recordTextChecksum};
function decodePhysical(physical,slot){
 if(typeof physical!=='string'||!physical.length||physical.length>LIMIT||!validSlot(slot))return null;
 try{
  const text=createCampaignStorage({getItem:()=>physical},codec).getItem(keyOf(slot));
  if(typeof text!=='string'||!text.startsWith('KONGMING-DISPLAY-STATS/1'))return null;
  const frame=readFrame(text,'manual');
  return frame?.body&&frame.body!==text&&frame.body.length<=2e6?{text,frame}:null;
 }catch{return null;}
}
function verifyRecord(record,slot){
 if(record?.version!==1||record.slot!==slot||!validSlot(slot)||!Number.isSafeInteger(record.capturedAt)||record.capturedAt<0||
    typeof record.physical!=='string'||record.physical.length>LIMIT||record.physical.length!==record.physicalLength||
    recordTextChecksum(record.physical)!==record.physicalCrc)return null;
 const decoded=decodePhysical(record.physical,slot);
 if(!decoded||decoded.text.length!==record.codeUnits||recordTextChecksum(decoded.text)!==record.crc32)return null;
 return {...record,text:decoded.text,turns:decoded.frame.turns,runCycle:decoded.frame.runCycle};
}
export function createIndexedRecordBackupBackend(indexedDBProvider=()=>globalThis.indexedDB){
 async function open(){
  const indexedDB=indexedDBProvider();
  if(!indexedDB)throw new Error('Backup storage unavailable');
  return new Promise((resolve,reject)=>{
   const r=indexedDB.open(dbName,1);let refused=false;
   r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(storeName))r.result.createObjectStore(storeName,{keyPath:'slot'});};
   r.onerror=()=>{refused=true;reject(r.error??new Error('Backup storage error'))};
   r.onblocked=()=>{refused=true;reject(new Error('Backup storage busy'))};
   r.onsuccess=()=>{if(refused)r.result.close();else resolve(r.result)};
  });
 }
 async function transaction(mode,work){
  const db=await open();
  try{
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction(storeName,mode),store=tx.objectStore(storeName);
    let result;
    tx.oncomplete=()=>resolve(result);
    tx.onabort=tx.onerror=()=>reject(tx.error??new Error('Backup transaction failed'));
    try{work(store,value=>{result=value})}catch(error){try{tx.abort()}catch{}reject(error)}
   });
  }finally{db.close()}
 }
 return Object.freeze({
  putIfNewer(record){return transaction('readwrite',(store,finish)=>{
   const r=store.get(record.slot);
   r.onsuccess=()=>{
    if(r.result?.capturedAt>=record.capturedAt){finish('superseded');return;}
    store.put(record);finish('written');
   };
  })},
  get(slot){return transaction('readonly',(store,finish)=>{const r=store.get(slot);r.onsuccess=()=>finish(r.result??null)})},
  list(){return transaction('readonly',(store,finish)=>{const r=store.getAll();r.onsuccess=()=>finish(r.result)})}
 });
}
export function createPreviousRecordArchive(backend,{now=()=>Date.now(),report=()=>{}}={}){
 let queue=Promise.resolve(),lastTime=0;
 const note=(slot,status)=>{try{report({slot,status})}catch{}return {slot,status}};
 function capture({key,previousPhysical,previousUnreadable=false,nextLogical,isCurrent=()=>true}={}){
  const slot=slotOf(key);
  if(validSlot(slot)&&previousUnreadable)return Promise.resolve(note(slot,'unavailable'));
  if(!validSlot(slot)||typeof previousPhysical!=='string'||!previousPhysical.length)return Promise.resolve({slot,status:'skipped'});
  const capturedAt=lastTime=Math.max(now(),lastTime+1);
  // Decompression/checksum and IndexedDB work occur after the native writer
  // returned, not while comparing or committing the real record.
  const work=queue.then(async()=>{
   try{
    if(!isCurrent())return note(slot,'changed');
    const decoded=decodePhysical(previousPhysical,slot);
    if(!decoded)return note(slot,'unverified');
    if(nextLogical===decoded.text)return note(slot,'unchanged');
    const row={version:1,slot,capturedAt,physical:previousPhysical,physicalLength:previousPhysical.length,physicalCrc:recordTextChecksum(previousPhysical),codeUnits:decoded.text.length,crc32:recordTextChecksum(decoded.text)};
    if(!isCurrent())return note(slot,'changed');
    return note(slot,await backend.putIfNewer(row));
   }catch{return note(slot,'unavailable')}
  });
  queue=work.catch(()=>{});
  return work;
 }
 return Object.freeze({
  capture,
  async list(){await queue;return (await backend.list()).filter(r=>validSlot(r?.slot)).map(({slot,capturedAt,codeUnits,crc32,physicalCrc})=>({slot,capturedAt,codeUnits,crc32,physicalCrc})).sort((a,b)=>a.slot-b.slot)},
  async read(slot){if(!validSlot(slot))return null;await queue;return verifyRecord(await backend.get(slot),slot)},
  async matches(record){const live=await this.read(record.slot);return !!live&&live.capturedAt===record.capturedAt&&live.physical===record.physical&&live.text===record.text;}
 });
}
function notifyBrowser(detail){
 if(typeof globalThis.dispatchEvent!=='function'||typeof globalThis.CustomEvent!=='function')return;
 globalThis.dispatchEvent(new CustomEvent('km-previous-record-status',{detail}));
}
export const previousRecordArchive=createPreviousRecordArchive(createIndexedRecordBackupBackend(),{report:notifyBrowser});
export function queuePreviousSaveBackup(replacement){return previousRecordArchive.capture(replacement)}
