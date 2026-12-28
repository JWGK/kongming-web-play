import test from 'node:test';
import assert from 'node:assert/strict';
import {createRuntimeLoader,isStockTitleMenu,watchBattleTitleOwnership,keepResumeMenuInView} from '../../entry/title-handoff.mjs';

test('Title runtime stays lazy, retries once and asks for a fresh document after repeated failures', async()=>{
  const calls=[], url = new URL('https://example.invalid/game/site.bundle.mjs?v=291');
  const one = new Error('first'), two = new Error('second');
  const load = createRuntimeLoader(url, async href => {
    calls.push(href);
    if(calls.length===1)throw one;
    if(calls.length===2)throw two;
    return {ready:true};
  });
  assert.deepEqual(calls,[]);
  await assert.rejects(load(), e=>e===one);
  await assert.rejects(load(), e=>e.reloadTitle===true && e.cause===two);
  assert.deepEqual(calls,[url.href,url.href+'&retry=1']);
  assert.equal(url.searchParams.has('retry'),false);
  const fresh=createRuntimeLoader(url, async href=>({href}));
  assert.deepEqual(await fresh(),{href:url.href});
});

function fixture(){
  const observers=[], classes=new Set(), attributes=new Set();
  let buttons=['從頭開始','讀取記錄','刪除記錄','通關特典 Max'];
  const entry={hidden:false,toggleAttribute:(n,v)=>v?attributes.add(n):attributes.delete(n),before(host){host.inserted=true}};
  const options={querySelectorAll:()=>buttons.map(textContent=>({textContent}))};
  const panel={hidden:true,scrolls:0,scrollIntoView(){this.scrolls++}};
  const cancel={hidden:true}, battlefield={hidden:true};
  const ids={'entry-shell':entry,'entry-options':options,'presentation-loading':panel,'presentation-loading-cancel':cancel,'battle-workspace':battlefield};
  const document={
    getElementById:n=>ids[n],styleSheets:[{cssRules:[{cssText:'#entry-shell{}'}]},{get cssRules(){throw Error('cross-origin')}}],
    body:{classList:{add:n=>classes.add(n),remove:n=>classes.delete(n)}},
    createElement:tag=>{
      if(tag==='style')return {};
      const shadow={children:[],append(...args){this.children.push(...args)}};
      return document.host={shadow,attachShadow:()=>shadow,attributes:{},setAttribute(k,v){this.attributes[k]=v},remove(){this.removed=true}};
    },
  };
  class Observer{
    constructor(sync){this.sync=sync;this.targets=[];observers.push(this)}
    observe(target,config){this.targets.push({target,config})}
    disconnect(){this.disconnected=true}
  }
  return {document,Observer,entry,options,panel,cancel,battlefield,observers,classes,attributes,setButtons:v=>buttons=v,
    flush(){for(const o of observers)if(!o.disconnected)o.sync()}};
}
test('Tactical ownership hides only the stale title, not story, aftermath or preparation',()=>{
  const f=fixture();watchBattleTitleOwnership(f.document,f.Observer);
  assert.equal(isStockTitleMenu(f.options),true);assert.equal(isStockTitleMenu(null),false);
  assert.equal(f.attributes.size,0);
  f.battlefield.hidden=false;f.flush();
  assert.equal(f.attributes.has('data-stale-tactical-title'),true);
  for(const labels of [['下一步'],['出陣','返回'],['道具','儲存','出口']]){
    f.setButtons(labels);f.flush();assert.equal(f.attributes.size,0);
  }
  f.setButtons(['從頭開始','讀取記錄','刪除記錄']);f.flush();assert.equal(f.attributes.size,1);
  f.battlefield.hidden=true;f.flush();assert.equal(f.attributes.size,0);
});
test('Resume clone remains during cancellable loading, then relinquishes ownership',()=>{
  const f=fixture(), menu={fixture:true};
  const end=keepResumeMenuInView(f.document,menu,f.Observer);
  const h=f.document.host;
  assert.equal(h.inert,true); assert.equal(h.attributes['aria-hidden'],'true');
  assert.equal(h.shadow.children[1],menu);
  assert.equal(h.shadow.children[0].textContent,'#entry-shell{}');
  assert.equal(f.classes.has('title-resume-loading'),true);
  f.panel.hidden=false;f.cancel.hidden=false;f.flush();f.flush();
  assert.equal(f.panel.scrolls,1);
  f.battlefield.hidden=false;f.flush();
  assert.equal(h.removed,true);assert.equal(f.classes.size,0);
  end();assert.equal(f.observers[0].disconnected,true);
});
test('Resume cancellation and non-loading fallback remove the isolated clone',()=>{
  for(const show of [false,true]){
    const f=fixture();const finish=keepResumeMenuInView(f.document,{},f.Observer);
    if(show){f.panel.hidden=false;f.cancel.hidden=false;f.flush();f.cancel.hidden=true;f.flush()}
    finish();assert.equal(f.document.host.removed,true);assert.equal(f.classes.size,0);
  }
});
