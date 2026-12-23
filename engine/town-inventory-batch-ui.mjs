import {officerDisplayName} from "../story/officer-display-name.mjs?v=0.73.183-officer-names";
// Shared transient UI; owns no campaign state or save file. All user inputs
// are re-planned by the authenticated current host when submitted.
const messages=Object.freeze({warehouse_item_capacity:'倉庫該物品將超過99件，無法整批回倉。裝備及道具保持不變。',bag_full:'武將攜帶欄空位不足，沒有變動。',item_not_owned:'倉庫數量不足，沒有變動。',no_available_owner:'沒有可用武將。',not_non_equipment:'只能批量分配非裝備道具。',invalid_selection:'請檢查道具及數量。',stale:'畫面已更新，請重新選擇。',prepare_failed:'未能核對整批交易，沒有變動。',inventory_journal_capacity:'現有記錄容量不足，請先存檔或推進劇情；沒有變動。',empty_inventory_slot:'沒有可卸下裝備。',base_ability_at_cap:'已達能力上限，整批操作取消，沒有扣除道具。',base_intelligence_at_cap:'已達智力上限，整批操作取消，沒有扣除道具。',bag_slot_incompatible:'攜帶格容量不足或道具不同。',not_usable_in_town:'這個道具不能在城中使用。',save_capacity:'現有記錄容量不足，沒有變動。'});
const errorText=reason=>messages[reason]??'未能完成整批操作，原有道具保持不變。';
function node(doc,tag,text){const el=doc.createElement(tag);if(text!==undefined)el.textContent=text;return el;}
const button=(doc,text,run)=>{const b=node(doc,'button',text);b.type='button';b.addEventListener('click',run);return b;};
const active=new WeakMap();
function closeDialog(doc,{restore=true}={}){
 const prior=active.get(doc);if(!prior)return;
 active.delete(doc);try{prior.dialog.close()}catch{}prior.dialog.remove();
 if(!restore)return;
 // The confirmed transaction can replace the whole options subtree. Native
 // dialog focus restoration may then fall back to the tabindex=-1 battle view
 // (visible blue WebKit outline and an unwanted jump).
 const available=el=>!!el?.isConnected&&!el.disabled&&!el.closest('[hidden]')&&el.getClientRects().length>0;
 if(prior.keyboard){
   const controls=prior.host?.isConnected?prior.host:doc.querySelector('#entry-options');
   const candidates=Array.from(controls?.querySelectorAll('button')??[]).filter(available);
   const next=available(prior.origin)?prior.origin:candidates.find(el=>el.textContent===prior.label)??candidates[0];
   if(next){next.focus({preventScroll:true});return;}
 }
 // Touch users have no keyboard focus to restore. Keep their scroll position
 // and suppress only the non-interactive container's native focus fallback.
 if(doc.activeElement?.id==='battle-view')doc.activeElement.blur();
}
function makeDialog(doc,title,current,event){
 closeDialog(doc,{restore:false});
 const origin=event?.currentTarget??doc.activeElement;
 const keyboard=event?.detail===0;
 const host=origin?.closest('[data-inventory-batch-controls]')?.parentElement;
 const dialog=node(doc,'dialog');dialog.className='inventory-batch-dialog';
 Object.assign(dialog.style,{maxWidth:'min(92vw,420px)',width:'min(92vw,420px)',maxHeight:'82dvh',overflow:'auto',background:'#202820',color:'#f4ebd4',border:'1px solid #8b7954',borderRadius:'8px',padding:'14px',boxSizing:'border-box'});
 dialog.append(node(doc,'h3',title));
 const content=node(doc,'div'),status=node(doc,'p');status.setAttribute('role','status');dialog.append(content,status);
 const buttons=node(doc,'div');Object.assign(buttons.style,{display:'flex',gap:'8px',flexWrap:'wrap'});
 dialog.append(buttons);doc.body.append(dialog);active.set(doc,{dialog,origin,keyboard,host,label:origin?.textContent});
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
 const bagQuantity=a=>(a.bag??[]).reduce((sum,item)=>sum+item.quantity,0);
 const itemQuantity=a=>a.equipmentCount+bagQuantity(a);
 const strip=(actor,event)=>{if(!current())return;const roster=actor?[actor]:view.owners;
   const gear=roster.reduce((sum,a)=>sum+a.equipmentCount,0),tools=roster.reduce((sum,a)=>sum+bagQuantity(a),0);
   const d=makeDialog(doc,actor?'將 '+name(actor)+' 的裝備及道具回倉':'全軍裝備及道具回倉',current,event);
   d.content.append(node(doc,'p','將 '+gear+' 件已裝備武器、防具及輔助裝備，以及 '+tools+' 件攜帶道具（包含堆疊中的每一件）移回倉庫。'));
   d.content.append(node(doc,'p','只有整批符合倉庫每款最多 99 件的容量才會完成；不會丟棄物品。'));
   d.confirm.disabled=gear+tools===0;
   d.confirm.onclick=()=>d.submit({type:'stripAllCarried',definitionIndex:actor?.definitionIndex??null},submit);
 };
 if(stripAll){const b=button(doc,'一鍵全軍裝備及道具回倉',event=>strip(null,event));b.disabled=disabled||!view.owners.some(a=>itemQuantity(a));section.append(b);}
 if(individual){const b=button(doc,'一鍵此武將裝備及道具回倉',event=>strip(individual,event));b.disabled=disabled||!itemQuantity(individual);section.append(b);}
 if(individual){
   const organize=button(doc,'整理及堆疊攜帶道具',async(event)=>{
     if(!current())return;const d=makeDialog(doc,'整理及堆疊攜帶道具',current,event);
     d.content.append(node(doc,'p','相同道具合併，每格最多 99 件；裝備保持不變。'));
     d.confirm.onclick=()=>d.submit({type:'organize',definitionIndex:individual.definitionIndex},submit);
   });
   organize.disabled=disabled||!individual.bag?.length;section.append(organize);
   const bag=view.bag??[];
   for(const [kind,label] of [['use','批量使用道具'],['return','批量放回倉庫'],['transfer','批量交給武將']]){
     const eligible=bag.filter(item=>kind!=='use'||(item.townUsable&&item.townUseEligible));
     const control=button(doc,label,event=>{
       if(!current())return;
       const d=makeDialog(doc,label,current,event);
       const select=node(doc,'select'),quantity=node(doc,'input'),target=node(doc,'select');
       quantity.type='number';quantity.min='1';quantity.inputMode='numeric';quantity.value='1';
       for(const [field,caption] of [[select,'道具'],[quantity,'數量']]){field.style.minHeight='44px';const line=node(doc,'label',caption+'：');line.append(field);d.content.append(line);}
       for(const item of eligible){const op=node(doc,'option',local(item.nameJa)+' ×'+item.count);op.value=String(item.inventoryIndex);select.append(op)}
       if(kind==='transfer'){
         for(const actor of view.owners.filter(a=>a.definitionIndex!==individual.definitionIndex)){const op=node(doc,'option',name(actor));op.value=String(actor.definitionIndex);target.append(op)}
         const line=node(doc,'label','交給：');line.append(target);d.content.append(line);
       }
       const update=()=>{const item=eligible.find(a=>a.inventoryIndex===Number(select.value));quantity.max=String(item?.count??1);quantity.value=String(Math.min(Number(quantity.max),Math.max(1,Math.trunc(Number(quantity.value)||1))));d.confirm.disabled=!item||(kind==='transfer'&&!target.options.length)};
       select.onchange=update;quantity.onchange=update;update();
       d.confirm.onclick=()=>{update();d.submit({type:kind,definitionIndex:individual.definitionIndex,inventoryIndex:Number(select.value),quantity:Number(quantity.value),...(kind==='transfer'?{targetDefinitionIndex:Number(target.value)}:{})},submit)};
     });
     control.disabled=disabled||!eligible.length||(kind==='transfer'&&view.owners.length<2);section.append(control);
   }
 }
 const batch=button(doc,'批量分配道具',event=>{
   if(!current())return;
   const d=makeDialog(doc,'批量分配非裝備道具',current,event);
   const label=node(doc,'label','分配至：');const select=node(doc,'select');select.style.minHeight='44px';
   for(const actor of view.owners){const option=node(doc,'option',name(actor)+'（空位 '+actor.bagFree+'）');option.value=String(actor.definitionIndex);if(individual?.definitionIndex===actor.definitionIndex)option.selected=true;select.append(option)}
   label.append(select);d.content.append(label);
   const summary=node(doc,'p');d.content.append(summary);
   const choices=node(doc,'div');Object.assign(choices.style,{maxHeight:'40dvh',overflow:'auto',display:'grid',gap:'8px'});
   const counts=new Map;
   const update=()=>{
     const target=view.owners.find(a=>a.definitionIndex===Number(select.value));
     const total=[...counts.values()].reduce((a,b)=>a+b,0);
     const slots=new Map();
     for(const entry of target?.bag??[])slots.set(entry.itemSlotId,(slots.get(entry.itemSlotId)??0)+entry.quantity);
     const used=[...slots.values()].reduce((sum,n)=>sum+Math.ceil(n/99),0);
     for(const [id,n] of counts)slots.set(id,(slots.get(id)??0)+n);
     const needed=[...slots.values()].reduce((sum,n)=>sum+Math.ceil(n/99),0)-used;
     const free=10-used;
     summary.textContent='已選 '+total+' 件／需新增 '+needed+' 格（可用 '+free+' 格）';
     d.confirm.disabled=!target||total<1||needed>free;
   };
   for(const item of view.warehouse){
     const row=node(doc,'label',local(item.nameJa)+'　倉庫 '+item.count);Object.assign(row.style,{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'10px'});
     const q=node(doc,'input');q.type='number';q.inputMode='numeric';q.min='0';q.max=String(Math.min(99,item.count));q.value='0';q.style.width='64px';q.style.minHeight='44px';
     q.setAttribute('aria-label',local(item.nameJa)+' 數量');
     q.addEventListener('input',()=>{const val=Math.max(0,Math.min(Number(q.max),Math.trunc(Number(q.value)||0)));counts.set(item.itemSlotId,val);update()});
     q.addEventListener('change',()=>q.value=String(counts.get(item.itemSlotId)??0));
     row.append(q);choices.append(row);
   }
   d.content.append(choices);select.addEventListener('change',update);update();
   d.confirm.onclick=()=>{const items=[...counts].filter(([,quantity])=>quantity>0).map(([itemSlotId,quantity])=>({itemSlotId,quantity}));d.submit({type:'allocate',definitionIndex:Number(select.value),items},submit)};
 });
 batch.disabled=disabled||!view.warehouse.length||!view.owners.length;
 section.append(batch);
 parent.prepend(section);return true;
}
