import {biographyLedger,canonicalBiographyId} from './officer-biography-ledger.mjs?v=0.73.255';
let resource;
async function catalog(){
 return resource??=fetch(new URL('./officer-biographies.json?v=0.73.255',import.meta.url)).then(r=>{
  if(!r.ok)throw new Error('武將列傳載入失敗');return r.json();
 }).then(v=>{if(v.version!==1||v.records.length!==231)throw new Error('武將列傳資料不完整');return v.records;}).catch(e=>{resource=null;throw e;});
}
const sessions=new WeakMap();
const create=(doc,tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const style=(node,css)=>Object.assign(node.style,css);
function btn(doc,text,fn){const b=create(doc,'button',text);b.type='button';b.style.minHeight='44px';b.addEventListener('click',fn);return b;}
export async function openOfficerBiographies({document:input=globalThis.document,initialId=null}={}){
 const doc=input?.documentElement?.ownerDocument??input;
 const old=sessions.get(doc);if(old){old.dialog.focus({preventScroll:true});return;}
 const origin=doc.activeElement,dialog=create(doc,'dialog');dialog.className='officer-biography-dialog';
 style(dialog,{width:'min(92vw,520px)',maxWidth:'92vw',maxHeight:'86dvh',overflow:'auto',padding:'14px',boxSizing:'border-box',background:'#202820',color:'#f4ebd4',border:'1px solid #8b7954',borderRadius:'8px'});
 dialog.setAttribute('aria-label','武將列傳');
 const controls=create(doc,'div');style(controls,{display:'flex',gap:'8px',alignItems:'center',flexWrap:'wrap'});
 const header=create(doc,'h3','武將列傳'),body=create(doc,'div','正在載入武將列傳…'),footer=create(doc,'div');
 let selected=canonicalBiographyId(initialId),rows=null,mode='newest',query='',closed=false;
 const close=()=>{if(closed)return;closed=true;sessions.delete(doc);try{dialog.close()}catch{}dialog.remove();if(origin?.isConnected&&!origin.disabled&&origin.matches(':focus-visible'))origin.focus({preventScroll:true});};
 const back=btn(doc,'返回',()=>{if(selected!==null){selected=null;render();}else close();});
 footer.append(back);dialog.append(header,controls,body,footer);doc.body.append(dialog);sessions.set(doc,{dialog});
 dialog.addEventListener('cancel',e=>{e.preventDefault();if(selected!==null&&rows){selected=null;render();}else close();});
 dialog.showModal();
 let info,status,list,search,sort;
 const ledger=biographyLedger();
 function setupList(){
  controls.replaceChildren();search=create(doc,'input');search.type='search';search.placeholder='搜尋武將';search.value=query;search.setAttribute('aria-label','搜尋武將');style(search,{minHeight:'44px',fontSize:'16px',minWidth:'0',flex:'1 1 120px'});
  sort=create(doc,'select');sort.setAttribute('aria-label','排列方式');style(sort,{minHeight:'44px',fontSize:'16px'});
  for(const [v,label] of [['newest','登場順（新）'],['oldest','登場順（舊）'],['readingAsc','讀音升序'],['readingDesc','讀音降序']]){const op=create(doc,'option',label);op.value=v;sort.append(op);}
  sort.value=mode;search.oninput=()=>{query=search.value;paintList()};sort.onchange=()=>{mode=sort.value;paintList()};
  controls.append(search,sort);
  info=create(doc,'p');status=create(doc,'p');status.setAttribute('role','status');list=create(doc,'div');style(list,{display:'grid',gap:'8px'});
  body.replaceChildren(info,status,list);paintList();
 }
 function paintList(){
  const state=ledger.snapshot(),order=new Map(state.seen.map((id,i)=>[id,i])),read=new Set(state.read);
  const known=rows.filter(row=>order.has(row.id));
  const needle=query.trim().normalize('NFKC').toLocaleLowerCase('zh-Hant');
  const filtered=known.filter(r=>r.name.normalize('NFKC').toLocaleLowerCase('zh-Hant').includes(needle));
  filtered.sort((a,b)=>mode==='newest'?order.get(b.id)-order.get(a.id):mode==='oldest'?order.get(a.id)-order.get(b.id):
    (mode==='readingAsc'?1:-1)*(a.reading.normalize('NFKC').localeCompare(b.reading.normalize('NFKC'),'ja')||a.id-b.id));
  info.textContent='已登場 '+known.length+' / '+rows.length;
  status.textContent=filtered.length?'':'沒有符合條件的武將。';
  list.replaceChildren();
  for(const r of filtered){const b=btn(doc,r.name+(read.has(r.id)?'':'　新'),()=>{selected=r.id;render();});b.dataset.biographyId=String(r.id);list.append(b);}
 }
 function render(){
  if(closed)return;
  if(selected===null){header.textContent='武將列傳';setupList();back.textContent='返回';return;}
  controls.replaceChildren();body.replaceChildren();const r=rows.find(x=>x.id===selected);
  const seen=ledger.snapshot().seen.includes(selected);
  header.textContent=seen?r?.name??'武將列傳':'？？？';back.textContent='返回列傳';
  if(!r||!seen){body.append(create(doc,'p','此武將尚未登場。'));return;}
  ledger.markRead(selected);
  const portrait=create(doc,'img');portrait.alt=r.name;portrait.src=new URL('../'+r.portrait,import.meta.url).href;portrait.width=96;portrait.height=96;style(portrait,{objectFit:'contain',imageRendering:'pixelated',float:'left',margin:'0 12px 8px 0'});
  portrait.onerror=()=>{portrait.hidden=true;};const p=create(doc,'p',r.text);style(p,{lineHeight:'1.8',minHeight:'100px'});
  body.append(portrait,p);if(r.sourceMismatch)body.append(create(doc,'small','原作人名與列傳內容不一致，此處保留原文意思。'));
  body.append(create(doc,'div'));body.lastChild.style.clear='both';
 }
 try{rows=await catalog();if(!closed){if(initialId!==null&&selected===null)selected=null;render();}}catch(error){if(!closed){body.replaceChildren(create(doc,'p','未能載入武將列傳。'),btn(doc,'重試',()=>{close();void openOfficerBiographies({document:doc,initialId})}));} }
}
