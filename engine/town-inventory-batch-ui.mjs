import {officerDisplayName} from "../story/officer-display-name.mjs?v=0.73.183-officer-names";
// Shared transient UI; owns no campaign state or save file. All user inputs
// are re-planned by the authenticated current host when submitted.
const messages=Object.freeze({warehouse_item_capacity:'倉庫該物品已接近99件，無法整批卸下。沒有變動。',bag_full:'武將攜帶欄空位不足，沒有變動。',item_not_owned:'倉庫數量不足，沒有變動。',no_available_owner:'沒有可用武將。',not_non_equipment:'只能批量分配非裝備道具。',invalid_selection:'請檢查道具及數量。',stale:'畫面已更新，請重新選擇。',prepare_failed:'未能核對整批交易，沒有變動。',inventory_journal_capacity:'現有記錄容量不足，請先存檔或推進劇情；沒有變動。',empty_inventory_slot:'沒有可卸下裝備。',save_capacity:'現有記錄容量不足，沒有變動。'});
const errorText=reason=>messages[reason]??'未能完成整批操作，原有道具保持不變。';
function node(doc,tag,text){const el=doc.createElement(tag);if(text!==undefined)el.textContent=text;return el;}
const button=(doc,text,run)=>{const b=node(doc,'button',text);b.type='button';b.addEventListener('click',run);return b;};
const active=new WeakMap();
function closeDialog(doc){const prior=active.get(doc);if(!prior)return;active.delete(doc);try{prior.close()}catch{}prior.remove();}
function makeDialog(doc,title,current){
 closeDialog(doc);
 const dialog=node(doc,'dialog');dialog.className='inventory-batch-dialog';
 Object.assign(dialog.style,{maxWidth:'min(92vw,420px)',width:'min(92vw,420px)',maxHeight:'82dvh',overflow:'auto',background:'#202820',color:'#f4ebd4',border:'1px solid #8b7954',borderRadius:'8px',padding:'14px',boxSizing:'border-box'});
 dialog.append(node(doc,'h3',title));
 const content=node(doc,'div'),status=node(doc,'p');status.setAttribute('role','status');dialog.append(content,status);
 const buttons=node(doc,'div');Object.assign(buttons.style,{display:'flex',gap:'8px',flexWrap:'wrap'});
 dialog.append(buttons);doc.body.append(dialog);active.set(doc,dialog);
 let busy=false;
 const cancel=button(doc,'取消',()=>{if(!busy)closeDialog(doc)});cancel.style.minHeight='44px';
 const confirm=button(doc,'確認',()=>{});confirm.style.minHeight='44px';
 buttons.append(confirm,cancel);
 dialog.addEventListener('cancel',e=>{e.preventDefault();if(!busy)closeDialog(doc)});
 dialog.showModal();
 return {dialog,content,status,confirm,cancel,async submit(intent,perform){if(busy)return;if(!current()){status.textContent=errorText('stale');return;}busy=true;confirm.disabled=cancel.disabled=true;status.textContent='正在核對交易…';try{const result=await perform(intent);if(result===false||result?.applied===false||result?.ok===false){status.textContent=errorText(result?.reason);return;}closeDialog(doc)}catch(error){console.warn('Inventory transaction refused',error);status.textContent=errorText(error?.reason??error?.message)}finally{busy=false;confirm.disabled=cancel.disabled=false;}}};
}
export function appendInventoryBatchControls(doc,parent,view,{current,submit,local=x=>x,disabled=false}){
 if(!view||!['owners','inventoryView'].includes(view.stage)||!Array.isArray(view.owners)||!Array.isArray(view.warehouse)||typeof current!=='function'||typeof submit!=='function')return false;
 if(parent.querySelector('[data-inventory-batch-controls]'))return true;
 const stripAll=view.stage==='owners', individual=view.owners.find(a=>a.definitionIndex===view.owner);
 const section=node(doc,'div');section.dataset.inventoryBatchControls='1';Object.assign(section.style,{display:'grid',gap:'8px',gridColumn:'1/-1'});
 const name=a=>local(officerDisplayName(a.nameJa??'武將 '+a.definitionIndex));
 const strip=(actor)=>{if(!current())return;const roster=actor?[actor]:view.owners;
   const count=roster.reduce((sum,a)=>sum+a.equipmentCount,0);
   const d=makeDialog(doc,actor?'卸下 '+name(actor)+' 全部裝備':'卸下全軍裝備',current);
   d.content.append(node(doc,'p','將 '+count+' 件已裝備武器、防具及輔助裝備移回倉庫。攜帶道具不變。'));
   d.content.append(node(doc,'p','只有整批符合倉庫容量先會完成。'));
   d.confirm.disabled=!count;
   d.confirm.onclick=()=>d.submit({type:'strip',definitionIndex:actor?.definitionIndex??null},submit);
 };
 if(stripAll){const b=button(doc,'一鍵卸下全軍裝備',()=>strip(null));b.disabled=disabled||!view.owners.some(a=>a.equipmentCount);section.append(b);}
 if(individual){const b=button(doc,'一鍵卸下此武將裝備',()=>strip(individual));b.disabled=disabled||!individual.equipmentCount;section.append(b);}
 const batch=button(doc,'批量分配道具',()=>{
   if(!current())return;
   const d=makeDialog(doc,'批量分配非裝備道具',current);
   const label=node(doc,'label','分配至：');const select=node(doc,'select');select.style.minHeight='44px';
   for(const actor of view.owners){const option=node(doc,'option',name(actor)+'（空位 '+actor.bagFree+'）');option.value=String(actor.definitionIndex);if(individual?.definitionIndex===actor.definitionIndex)option.selected=true;select.append(option)}
   label.append(select);d.content.append(label);
   const summary=node(doc,'p');d.content.append(summary);
   const choices=node(doc,'div');Object.assign(choices.style,{maxHeight:'40dvh',overflow:'auto',display:'grid',gap:'8px'});
   const counts=new Map;
   const update=()=>{
     const target=view.owners.find(a=>a.definitionIndex===Number(select.value));
     const total=[...counts.values()].reduce((a,b)=>a+b,0);
     summary.textContent='已選 '+total+' 件／可用 '+(target?.bagFree??0)+' 格';
     d.confirm.disabled=!target||total<1||total>target.bagFree;
   };
   for(const item of view.warehouse){
     const row=node(doc,'label',local(item.nameJa)+'　倉庫 '+item.count);Object.assign(row.style,{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'10px'});
     const q=node(doc,'input');q.type='number';q.inputMode='numeric';q.min='0';q.max=String(Math.min(10,item.count));q.value='0';q.style.width='64px';q.style.minHeight='44px';
     q.setAttribute('aria-label',local(item.nameJa)+' 數量');
     q.addEventListener('input',()=>{const val=Math.max(0,Math.min(Number(q.max),Math.trunc(Number(q.value)||0)));counts.set(item.itemSlotId,val);update()});
     q.addEventListener('change',()=>q.value=String(counts.get(item.itemSlotId)??0));
     row.append(q);choices.append(row);
   }
   d.content.append(choices);select.addEventListener('change',update);update();
   d.confirm.onclick=()=>{const items=[...counts].filter(([,quantity])=>quantity>0).map(([itemSlotId,quantity])=>({itemSlotId,quantity}));d.submit({type:'allocate',definitionIndex:Number(select.value),items},submit)};
 });
 batch.disabled=disabled||!view.warehouse.length||!view.owners.some(a=>a.bagFree>0);
 section.append(batch);
 parent.prepend(section);return true;
}
