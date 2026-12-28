import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {createCampaignStorage} from '../../campaign-storage.mjs?v=0.73.298';
import {createPreviousRecordArchive} from '../../entry/previous-record-backup.mjs?v=0.73.298';
import {recordTextChecksum,decompressRecordText} from '../../entry/local-record-codec.mjs';
import {createFreeRewardWriter} from '../../free-mode/reward-write.mjs?v=0.73.298';
const root=new URL('../../',import.meta.url),temp=new URL('.regression-backup-'+randomUUID()+'.mjs',root);
let native;
try{
 await fs.writeFile(temp,await fs.readFile(new URL('site.bundle.mjs',root),'utf8')+'\nexport function __kmBackupRegression(){YR();YVe();F$();return {wrap:UVe,compress:x=>oB(x).wire,validate:QVe,plan:$Ve,commit:KVe}};\n');
 native=(await import(temp.href)).__kmBackupRegression();
}finally{await fs.rm(temp,{force:true})}
const key=slot=>'kongming-first-battle.slot.v1.'+slot,suspend='kongming-first-battle.suspend.v1';
const frame=(value,{channel='manual',large=false}={})=>native.wrap({innerText:JSON.stringify({kind:'synthetic',value,...large?{padding:'A'.repeat(300000)}:{}}),channel,total:10,runCycle:2,freeWins:3}).text;
const codecs={compress:native.compress,expand:w=>decompressRecordText(w).text,checksum:recordTextChecksum};
function fixture(){
 const data=new Map(),backups=new Map(),notices=[];
 let failWrite=false,unconfirmed=false,failBackup=false,tick=1;
 const raw={getItem:k=>data.get(k)??null,setItem(k,v){if(failWrite)throw new DOMException('quota','QuotaExceededError');if(!unconfirmed)data.set(k,v)},removeItem:k=>data.delete(k)};
 const backend={async list(){return [...backups.values()]},async get(slot){return backups.get(slot)??null},async putIfNewer(record){if(failBackup)throw Error('quota');if(backups.get(record.slot)?.capturedAt>=record.capturedAt)return 'superseded';backups.set(record.slot,structuredClone(record));return 'written'}};
 const archive=createPreviousRecordArchive(backend,{now:()=>tick++,report:m=>notices.push(m)});
 const storage=createCampaignStorage(raw,{...codecs,onManualRecordReplaced:r=>archive.capture(r)});
 return {data,raw,storage,archive,backups,notices,setFailWrite:x=>failWrite=x,setUnconfirmed:x=>unconfirmed=x,setFailBackup:x=>failBackup=x};
}
test('Verified successful overwrite retains exact previous raw and logical manual record per slot, including compressed/NG+/Free flags',async()=>{
 const f=fixture(),a=frame('first',{large:true}),b=frame('second'),c=frame('third');
 f.data.set(suspend,'suspend');
 f.storage.setItem(key(1),a);const physical=f.data.get(key(1));assert.ok(physical.startsWith('KONGMING-LOCAL-COMPACT/1\n'));
 assert.equal((await f.archive.list()).length,0); // first save does not archive an empty slot
 f.storage.setItem(key(1),b);const backup=await f.archive.read(1);
 assert.equal(backup.text,a);assert.equal(backup.physical,physical);assert.equal(backup.runCycle,2);
 assert.equal(backup.crc32,recordTextChecksum(a));assert.equal(f.storage.getItem(key(1)),b);
 f.storage.setItem(key(2),frame('slot2'));f.storage.setItem(key(2),frame('slot2-new'));
 f.storage.setItem(key(1),c);assert.equal((await f.archive.read(1)).text,b);
 assert.equal((await f.archive.read(2)).text,frame('slot2'));
 assert.equal(f.data.get(suspend),'suspend');
 const existing=await f.archive.read(1);f.storage.setItem(key(1),c);
 assert.equal(await f.archive.matches(existing),true); // same logical no-op
 f.storage.setItem(suspend,frame('suspend',{channel:'suspend'}));assert.equal((await f.archive.list()).length,2);
 f.storage.removeItem(key(1));assert.equal((await f.archive.read(1)).text,b); // deleting a main slot does not delete backup
});
test('Failed, uncertain, changed, malformed or quota-limited saves never replace good backup or damage main bank',async()=>{
 const f=fixture();const a=frame('a'),b=frame('b'),c=frame('c');
 f.storage.setItem(key(1),a);f.storage.setItem(key(1),b);const first=await f.archive.read(1);
 f.setFailWrite(true);assert.throws(()=>f.storage.setItem(key(1),c),/quota/);f.setFailWrite(false);
 assert.equal(f.storage.getItem(key(1)),b);assert.equal(await f.archive.matches(first),true);
 f.setUnconfirmed(true);f.storage.setItem(key(1),c);f.setUnconfirmed(false);
 assert.equal(await f.archive.matches(first),true);
 f.setFailBackup(true);f.storage.setItem(key(1),c);await f.archive.list();
 assert.equal(f.storage.getItem(key(1)),c);assert.equal(await f.archive.matches(first),true);
 assert.equal(f.notices.at(-1).status,'unavailable');f.setFailBackup(false);
 f.data.set(key(1),'not a valid record');f.storage.setItem(key(1),frame('d'));
 assert.equal(await f.archive.matches(first),true);assert.equal(f.notices.at(-1).status,'unverified');
 const cancelled=await f.archive.capture({key:key(1),previousPhysical:a,nextLogical:b,isCurrent:()=>false});assert.equal(cancelled.status,'changed');
 assert.equal(await f.archive.matches(first),true);
 f.backups.get(1).physical+='bad';assert.equal(await f.archive.read(1),null);
});
test('Free Mode CAS archives only successful exact replacements, not suspend, stale, no-op or invalid reward',async()=>{
 const f=fixture(),a=frame('free source'),b=frame('free result');
 f.data.set(key(3),a);f.data.set(suspend,'original suspend');f.data.set(key(2),'other slot');
 const writer=(expect,validate=true)=>createFreeRewardWriter({storage:f.raw,slot:3,expectedRaw:expect,codec:codecs,validateSuccessor:()=>validate,onRecordReplaced:r=>f.archive.capture(r)});
 assert.equal(writer('stale').write(b),'changed');assert.equal(writer(a,false).write(b),'invalid');
 assert.equal(writer(a).write(a),'unchanged');assert.equal(await f.archive.read(3),null);
 f.setUnconfirmed(true);assert.equal(writer(a).write(b),'unconfirmed');f.setUnconfirmed(false);
 assert.equal(await f.archive.read(3),null);
 assert.equal(writer(a).write(b),'written');assert.equal((await f.archive.read(3)).text,a);
 assert.equal(f.data.get(key(3)),b);assert.equal(f.data.get(key(2)),'other slot');assert.equal(f.data.get(suspend),'original suspend');
});
test('Actual native import validation, empty-slot copy, stale and quota checks preserve all source and backup bytes',async()=>{
 const f=fixture(),a=frame('native copy'),b=frame('latest');
 f.storage.setItem(key(1),a);f.storage.setItem(key(1),b);
 const record=await f.archive.read(1),input={key:key(1),channel:'manual',text:record.text,codeUnits:record.codeUnits,crc32:record.crc32};
 assert.throws(()=>native.validate(input,()=>({valid:true,displayOnly:true,fullLoadValidated:false})));
 const validated=native.validate(input,()=>({valid:true,fullLoadValidated:true,displayOnly:false,labelJa:'合成測試記錄'}));
 const copy=native.plan(f.storage,validated,key(2));assert.equal(copy.occupied,false);
 const result=native.commit(copy,{confirmed:true,overwrite:false});assert.equal(result.saved,true);
 assert.equal(f.storage.getItem(key(2)),a);assert.equal(f.storage.getItem(key(1)),b);assert.equal(await f.archive.matches(record),true);
 assert.throws(()=>native.commit(native.plan(f.storage,validated,key(1)),{confirmed:true,overwrite:false}));
 const stale=native.plan(f.storage,validated,key(3));f.data.set(key(3),'other writer');assert.throws(()=>native.commit(stale,{confirmed:true,overwrite:false}));
 assert.equal(f.data.get(key(3)),'other writer');
 f.setFailWrite(true);assert.throws(()=>native.commit(native.plan(f.storage,validated,key(4)),{confirmed:true,overwrite:false}));
 assert.equal(f.data.get(key(4)),undefined);assert.equal(await f.archive.matches(record),true);
});
test('Production ordinary and Free save paths opt into backup only on verified main write; native backup restoration cannot overwrite',async()=>{
 const s=await fs.readFile(new URL('site.bundle.mjs',root),'utf8');
 assert.match(s,/onManualRecordReplaced:kmQueuePreviousSaveBackup/);
 assert.match(s,/campaign-storage\.mjs\?v=0\.73\.298/);
 assert.match(s,/if\(ticket.occupied\)throw new RangeError\("Target slot occupied"\);return KVe\(ticket,\{confirmed:true,overwrite:false\}\)/);
 const index=await fs.readFile(new URL('index.html',root),'utf8');
 assert.match(index,/reward-write.mjs\?v=0.73.171-max":"\.\/free-mode\/reward-write.mjs\?v=0.73.298"/);
});
