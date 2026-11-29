/** Keep the picture at the player's chosen screen position through a dialogue turn.
 * Room/actor updates may temporarily collapse the dialogue before the next speaker.
 */
export function preserveDialoguePosition(document, window, {chapter, isStoryTurn}){
  const visual=window.visualViewport;
  const nextOf=e=>e.target?.closest?.('#entry-next,#scene-next');
  const visible=e=>e&&!e.closest('[hidden],[inert]');
  let pressed=null,active=null;
  const end=()=>{
    pressed=null;
    if(!active)return;
    const old=active;active=null;
    clearTimeout(old.timer);
    old.resize?.disconnect();
    old.mutations?.disconnect();
    old.shell.style.minHeight=old.minimum;
  };
  const sample=button=>{
    const shell=button.closest('#entry-content,#battle-view');
    const picture=button.id==='entry-next'?shell?.querySelector('.entry-viewport'):null;
    if(!shell)return null;
    return {shell,picture,chapter:chapter(),y:window.scrollY,
      top:picture?.getBoundingClientRect().top-(visual?.offsetTop??0),
      scale:visual?.scale??1,height:shell.getBoundingClientRect().height};
  };
  for(const type of ['pointerdown','touchstart','mousedown']) document.addEventListener(type,event=>{
    const button=nextOf(event);
    if(button&&pressed?.button===button&&performance.now()-pressed.time<500)return;
    // A subsequent Next tap inherits the existing floor until its new turn
    // has been captured, so two fast taps cannot collapse the scroll range.
    if(!button){end();return;}
    const anchor=sample(button);
    if(anchor)pressed={button,anchor,time:performance.now()};
  },{capture:true,passive:true});
  for(const type of ['wheel','touchmove','keydown'])document.addEventListener(type, end,{capture:true,passive:true});
  let width=window.innerWidth;
  window.addEventListener('resize',()=>{if(width!==window.innerWidth){width=window.innerWidth;end();}},{passive:true});
  document.addEventListener('click',event=>{
    const button=nextOf(event);
    if(!button||button.disabled||!visible(button)||!isStoryTurn(button)){end();return;}
    const anchor=pressed?.button===button&&performance.now()-pressed.time<700?pressed.anchor:sample(button);
    pressed=null;
    if(!anchor||anchor.y===0){end();return;}
    const {shell,picture}=anchor;
    const previous=active?.shell===shell?active:null;
    if(previous){clearTimeout(previous.timer);previous.resize?.disconnect();previous.mutations?.disconnect();}
    else end();
    const state={shell,scale:anchor.scale,minimum:previous?.minimum??shell.style.minHeight,timer:null,resize:null,mutations:null};
    active=state;
    // Reserve the *current* geometry before the handler can hide the dialogue.
    // Otherwise Safari may clamp its scroll range before the observer can run.
    shell.style.minHeight=Math.ceil(anchor.height)+'px';
    const keep=()=>{
      if(active!==state)return;
      if(!visible(shell)||chapter()!==anchor.chapter||visual&&Math.abs(visual.scale-anchor.scale)>.001){end();return;}
      const root=document.scrollingElement;
      const current=window.scrollY;
      const goal=picture&&Number.isFinite(anchor.top)?
        current+picture.getBoundingClientRect().top-(visual?.offsetTop??0)-anchor.top:anchor.y;
      const max=Math.max(0,root.scrollHeight-root.clientHeight);
      const value=Math.max(0,Math.min(max,goal));
      if(Math.abs(current-value)>1)window.scrollTo({top:value,left:window.scrollX,behavior:'instant'});
    };
    requestAnimationFrame(()=>{keep();requestAnimationFrame(keep);});
    if(typeof ResizeObserver==='function'){
      state.resize=new ResizeObserver(keep);
      state.resize.observe(shell);
      if(picture)state.resize.observe(picture);
    }
    if(typeof MutationObserver==='function'){
      state.mutations=new MutationObserver(keep);
      state.mutations.observe(shell,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','src','inert']});
    }
    // Once painting settles, keep just the height floor until the next player
    // gesture/turn. Releasing a needed floor here would itself clamp the page.
    state.timer=setTimeout(()=>{
      if(active!==state)return;
      keep();
      state.resize?.disconnect();
      state.mutations?.disconnect();
    },2500);
  },true);
  visual?.addEventListener('resize',()=>{if(active&&Math.abs(visual.scale-active.scale)>.001)end();},{passive:true});
}
