import {previousRecordArchive} from './previous-record-backup.mjs?v=0.73.298';
const slotKey=slot=>'kongming-first-battle.slot.v1.'+slot;
const element=(doc,tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const button=(doc,text)=>{const b=element(doc,'button',text);b.type='button';return b;};
// Recovery is deliberately separate from ordinary import (which permits an
// explicit overwrite). Only a verified previous record and EMPTY destination
// can enter this UI's commit path. No automatic write or deletion.
export function mountPreviousRecordBackup({document:doc,parent,storage,validate,restore,exportRecord,archive=previousRecordArchive}){
 if(!doc||!parent||!storage||![validate,restore,exportRecord].every(f=>typeof f==='function'))return null;
 if(parent.querySelector('[data-previous-record-backup]'))return null;
 const region=element(doc,'section');region.dataset.previousRecordBackup='1';
 region.append(element(doc,'h3','上一份本機記錄備份'),element(doc,'p','每格只保留最近一次成功覆寫前、通過檢查的舊記錄。備份與主要存檔分開儲存；恢復只能複製至空白格，原有記錄及備份不會被覆蓋。'));
 const source=element(doc,'select'),sourceLabel=element(doc,'label','備份來源：');source.setAttribute('aria-label','備份來源');sourceLabel.append(source);
 const check=button(doc,'驗證備份'),download=button(doc,'下載備份'),status=element(doc,'p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const targets=element(doc,'select'),targetLabel=element(doc,'label','恢復至空白記錄：');targets.setAttribute('aria-label','恢復至空白記錄');targetLabel.append(targets);
 const commit=button(doc,'確認恢復至空白記錄');
 region.append(sourceLabel,check,download,status,targetLabel,commit);parent.append(region);
 let generation=0,verified=null,busy=false,writeUnknown=false;
 function option(select,value,label){const x=element(doc,'option',label);x.value=String(value);select.append(x)}
 function clear(){verified=null;targets.replaceChildren();targetLabel.hidden=commit.hidden=true;commit.disabled=true;}
 function active(ticket){return generation===ticket&&region.isConnected&&parent.open!==false&&!doc.hidden}
 function setBusy(value){busy=value;source.disabled=value;check.disabled=value||!source.value;download.disabled=value||!source.value;commit.disabled=value||writeUnknown||!verified||!targets.value;}
 function emptySlots(){
  const out=[];for(let slot=1;slot<=5;slot++)if(storage.getItem(slotKey(slot))===null)out.push(slot);return out;
 }
 async function refresh(){
  const ticket=++generation,prior=source.value;clear();source.replaceChildren();option(source,'','請選擇備份');setBusy(true);status.textContent='正在讀取本機備份…';
  try{
   const rows=await archive.list();if(!active(ticket))return;
   for(const r of rows)option(source,r.slot,'第 '+r.slot+' 格（'+new Date(r.capturedAt).toLocaleString('zh-Hant-HK')+'）');
   if(rows.some(r=>String(r.slot)===prior))source.value=prior;
   status.textContent=rows.length?'請選擇備份，完整驗證後才可恢復。':'尚未有可用的上一份備份。成功覆寫既有記錄後才會建立。';
  }catch{if(active(ticket))status.textContent='暫未能讀取本機備份；主要存檔不受影響。'}
  finally{if(active(ticket))setBusy(false)}
 }
 source.addEventListener('change',()=>{generation++;clear();setBusy(false);status.textContent='請先驗證備份，或下載備份檔。'});
 check.addEventListener('click',async()=>{
  if(busy||!source.value)return;const ticket=++generation,slot=Number(source.value);clear();setBusy(true);
  status.textContent='正在完整驗證備份…';
  try{
   const record=await archive.read(slot);if(!active(ticket))return;
   if(!record)throw Error('未能核對備份內容。');
   const token=await validate({key:slotKey(slot),channel:'manual',text:record.text,codeUnits:record.codeUnits,crc32:record.crc32});
   if(!active(ticket))return;
   if(!token||!await archive.matches(record))throw Error('備份已變更或未通過完整驗證。');
   if(!active(ticket))return;
   verified={record,token};
   option(targets,'','請選擇空白格');
   const empty=emptySlots();for(const slot of empty)option(targets,slot,'第 '+slot+' 格（空白）');
   targetLabel.hidden=commit.hidden=empty.length===0;
   status.textContent=empty.length?'完整驗證通過：'+(token.label??'手動記錄')+'。請選擇空白格，再確認複製。':'完整驗證通過，但五格均有記錄。可以下載備份；不會覆蓋現有記錄。';
  }catch(error){if(active(ticket)){clear();status.textContent='未能完整驗證備份，原有記錄未有更改。'}}
  finally{if(active(ticket))setBusy(false)}
 });
 download.addEventListener('click',async()=>{
  if(busy||!source.value)return;const ticket=++generation,slot=Number(source.value);clear();setBusy(true);
  try{
   const record=await archive.read(slot);if(!active(ticket))return;
   if(!record)throw Error('Unverified backup');
   exportRecord({key:slotKey(slot),text:record.text},slot);
   status.textContent='已交給瀏覽器下載備份檔，主要存檔及本機備份未有更改。';
  }catch{if(active(ticket))status.textContent='未能下載備份，原有資料未有更改。'}
  finally{if(active(ticket))setBusy(false)}
 });
 targets.addEventListener('change',()=>setBusy(false));
 commit.addEventListener('click',async()=>{
  if(busy||writeUnknown||!verified||!targets.value)return;const ticket=++generation,chosen=Number(targets.value),candidate=verified;
  setBusy(true);
  try{
   if(!await archive.matches(candidate.record)||!active(ticket))throw Error('備份已變更');
   // No await between the empty-slot check and native import's exact CAS.
   if(!Number.isInteger(chosen)||chosen<1||chosen>5||storage.getItem(slotKey(chosen))!==null)throw Error('目標已有記錄');
   const result=restore(candidate.token,slotKey(chosen));
   if(result?.saved!==true)throw Error('未確認恢復');
   clear();status.textContent='已複製至第 '+chosen+' 格；原記錄及備份保持不變。返回標題即可讀取。';
   doc.defaultView?.dispatchEvent(new Event('km-title-record-change'));
  }catch(error){if(active(ticket)){clear();if(error?.code==='transfer-outcome-unknown'){writeUnknown=true;status.textContent='寫入結果未能確認。請勿再次恢復，請重新開啟遊戲核對目標格。備份仍可下載。';}else status.textContent='未能恢復備份或目標已變更，請重新驗證及選擇。'}}
  finally{if(active(ticket))setBusy(false)}
 });
 parent.addEventListener('toggle',()=>{if(parent.open)void refresh();else{generation++;clear();setBusy(false)}});
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden){generation++;clear();setBusy(false)}else if(parent.open&&region.isConnected)void refresh()});
 if(parent.open)void refresh();
 return region;
}
const statusInstalled=new WeakSet();
export function installPreviousRecordBackupStatus(doc){
 const status=doc.getElementById('previous-record-backup-status');
 if(!status||statusInstalled.has(doc))return;
 statusInstalled.add(doc);
 doc.defaultView.addEventListener('km-previous-record-status',event=>{
  const {slot,status:state}=event.detail??{};
  if(state==='unavailable'||state==='unverified'){
   status.hidden=false;status.textContent='第 '+slot+' 格已完成主要存檔寫入，但未能更新上一份備份；請使用本機存檔備份匯出。';
  }else if(state==='written'){status.hidden=true;status.textContent='';}
 });
}
