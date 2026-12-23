// Native strategy 6/8 scheduler (ROM 1e36c,3712c,371f4; constructors 3ad5c,3b074).
const rockY=[-141,-135,-127,-118,-107,-95,-83,-70,-58,-46,-34,-23,-14,-6,0,0,-5,-12,-19,-26,-32,-37,-40,-41,-40,-37,-32,-26,-19,-12,-5,0,0,-4,-8,-13,-17,-20,-21,-20,-17,-12,-7,-2,0,513];
const rockShoots=[[152,-8],[104,0],[152,16],[104,8],[96,32],[168,8],[128,-16],[110,24]];
const rockSizes=[0,1,0,1,1,2,0,2];
const signed16=n=>(n<<16)>>16;
export function nativeStrategyParticles(sid,seed,template,orientation=1,targets=null) {
 let state=seed>>>0, draws=0, out=[], pool=[], objIndex=0, pending=null, pendN=0, recent=[], groupPhase=0, phaseTick=0, phaseGroup=-1,tailAmp=32, shift=0,shake=[0,0],redrawOrdinal=0;
 const raw=()=>{state=(Math.imul(state,0x41c64e6d)+0x3039)>>>0;draws++;return(state>>>16)&0x7fff;};
 const emit=(tick,slot,x,y,typ,code,flags,order,pal)=>out.push([tick,'sprite',slot,signed16(x),signed16(y),typ,code,flags,order,pal]);
 function birth(tick) {
  if(sid===6){pending={kind:6,active:true,index:objIndex++,age:0,phase:0};}
  else {pending={kind:8,active:true,index:objIndex++,age:0};}
  pendN=0;pool.push(pending);
 }
 function init(v) {
  const p=pending;
  if(!p)return;
  if(sid===6){if(pendN===0)p.baseY=32+32*v;if(pendN===1){p.x=(orientation?76:100)+16*v;p.dx=orientation?4:-4;pending=null;}}
  else {
   const group=p.index>>3,i=p.index&7,orig=rockShoots[group];
   if(pendN===0)p.life=8+v;
   if(pendN===2){const bx=orientation?orig[0]-8:176-(orig[0]-8);p.x=bx+32+32*v;}
   if(pendN===3)p.y=orig[1]+48-32*v;
   if(pendN===4)p.dx=(orientation?1:-1)*(3+v);
   if(pendN===5){p.dy=3-v;p.type=rockSizes[i];p.slot=189+(group&3)*8+i;pending=null;}
  }
  pendN++;
 }
 function update(tick) {
  for(let i=0;i<pool.length;i++){
   if(!pool[i].active){const last=pool.pop();if(i>=pool.length)break;pool[i]=last;}
   const p=pool[i];
   if(sid===6){
    let y,code;
    if(p.phase===0){
     p.age++;p.x=signed16(p.x+p.dx);y=p.baseY+rockY[p.age];code=9904+4*((p.age>>2)&3);
     if(p.age>44){p.age=0;p.phase=1;}
    } else {y=p.baseY+rockY[44];code=9920+4*((p.age>>2)&3);if(++p.age===8){p.active=false;out.push([tick,'hideSprite',189+p.index]);continue;}}
    emit(tick,189+p.index,p.x,y,32,code,46,0,4702664);
   }else{
    if(p.x<-64||p.x>239||p.y<-64||p.y>159||p.age===p.life){p.active=false;out.push([tick,'hideSprite',p.slot]);continue;}
    p.x+=p.dx;p.y+=p.dy;
    const f=(p.age>>2)&3;
    const type=p.type===0?32:p.type===1?16:0,code=p.type===0?9980+4*f:p.type===1?740+4*f:19+f;
    emit(tick,p.slot,p.x,p.y,type,code,46,250,6633504);p.age++;
   }
  }
 }
 // Native field renderer's explicit RNG calls must be retained, even for non-particle effects.
 const events=template.events||template;
 for(const orig of events){
  const e=orig.map(v=>Array.isArray(v)?v.slice():v), t=e[0]+shift;
  e[0]=t;
  if(e[1]==='wait'){for(let i=0;i<e[2];i++)raw();out.push(e);continue;}
  if(e[1]==='rng'){const v=raw()%e[2];e[3]=v;recent.push([e[4],v]);if(recent.length>2)recent.shift();
   if(sid===6&&['0x3adc2','0x3adce'].includes(e[4]))init(v);
   if(sid===8&&['0x3b23c','0x3b250','0x3b258','0x3b266','0x3b274','0x3b27e'].includes(e[4]))init(v);
   if(sid===8&&e[4]==='0x3b188'){groupPhase=2*v;phaseTick=0;phaseGroup++;}
   out.push(e);continue;
  }
  if(sid===6||sid===8){
   if(e[1]==='object'){birth(t);out.push(e);continue;}
   if(e[1]==='scheduler'){
    if(sid===8 && orig[0]>=274){if(pool.length)update(t);else shift--;}
    else update(t);
    continue;
   }
   if(e[1]==='sprite')continue;
   if(e[1]==='hideSprite'&&e[2]>=189&&e[2]<=220&&orig[0]>106&&((sid===6&&orig[0]<280)||(sid===8&&orig[0]<291)))continue;
   if(sid===8&&orig[0]===291&&pool.length){let extra=0;while(pool.length&&extra<64){update(t+extra);extra++;}shift+=extra;e[0]+=extra;}
   if(sid===8&&e[1]==='effect'&&parseInt(e[2],16)>=0x7eb54&&parseInt(e[2],16)<0x7ebcc){
    e[2]='0x'+(0x7eb54+20*((groupPhase>>1))).toString(16);groupPhase=(groupPhase+1)%12;phaseTick++;
    if(!orientation)e[3]=e[3].map(([x,y])=>[(phaseGroup===7?21:22)-x,y]);
   }
  }
  if((sid===6||sid===8)&&!orientation&&e[1]==='effect'&&parseInt(e[2],16)<0x7eb54)e[3]=e[3].map(([x,y])=>[24-x,y]);
  if(e[1]==='control'&&e[2]==='0x8448'&&recent.length===2){
   const [a,b]=recent;
   if(a[0]==='0x3adea'&&b[0]==='0x3adf8'||a[0]==='0x3ae3a'&&b[0]==='0x3ae48'||a[0]==='0x3b2da'&&b[0]==='0x3b2e8') {e[3][0]=8-a[1];e[3][1]=8-b[1];recent=[];}
   if(a[0]==='0x39b14'&&b[0]==='0x39b22'){e[3][0]=(a[1]*tailAmp)>>7;e[3][1]=(b[1]*tailAmp)>>7;tailAmp--;recent=[];}
   if(sid===19&&a[0]==='0x3d278'&&b[0]==='0x3d284'){e[3][1]=a[1];e[3][2]=b[1];}
  }
  if(e[1]==='backgroundControl'&&e[2]==='0x8400'){
   const [a,b]=recent;
   const starts={'11':'0x3cfc4','17':'0x3cac0','19':'0x3d228'};
   if(a&&a[0]===starts[sid]){shake=[32*a[1],32*b[1]];e[3][0]=shake[0];e[3][1]=shake[1];recent=[];}
   else if([11,17,19].includes(sid)){e[3][0]=-shake[0]>>>0;e[3][1]=-shake[1]>>>0;}
  }
  if(e[1]==='backgroundControl'&&e[2]==='0xa38c'&&sid===11&&e[3][0]===1) e[3][2]=recent[recent.length-1][1];
  if(e[1]==='control'&&e[2]==='0xced4'&&sid===19&&recent.length===2&&recent[0][0]==='0x3d278'){e[3][1]=recent[0][1];e[3][2]=recent[1][1];recent=[];}
  if(e[1]==='backgroundControl'&&e[2]==='0x406d4')e.push(++redrawOrdinal);
  if(sid===19&&e[1]==='fieldEffect'&&targets?.length)e[3]=[[(targets[0][0]-8)>>3,(targets[0][1]-40)>>3]];
  out.push(e);
 }
 return{events:out,seed:state,draws,remainingParticles:pool.length};
}
// Direct map HP/SP particle effect (does not include 0x203b8's caster-intro wait30).
export function nativeMapSupportParticles(seed,template,target=[80,96]){
 let state=seed>>>0,draws=0,pending=null;
 const active=new Map(),events=[];
 for(const orig of (template.events||template)){
  const e=orig.map(v=>Array.isArray(v)?v.slice():v);
  if(e[1]==='rng'){
   state=(Math.imul(state,0x41c64e6d)+0x3039)>>>0;draws++;e[3]=((state>>>16)&0x7fff)%e[2];
   if(e[4]==='0x1eb1e')pending=[4*(2-e[3]),0];
   if(e[4]==='0x1eb2c')pending[1]=2*(2-e[3]);
  } else if(e[1]==='sprite'){
   if(e[8]===550){
    if(pending){active.set(e[2],pending);pending=null;}
    else active.get(e[2])[1]--;
    const p=active.get(e[2]);e[3]=target[0]+p[0];e[4]=target[1]+p[1];
   }else{e[3]+=target[0]-80;e[4]+=target[1]-96;}
  }
  events.push(e);
 }
 return{events,seed:state,draws};
}
// 3/4/9/10/15/16 native field target geometry. Ordered pixel centers, preserved
// directly (except 3 creates midpoint strikes, then sorts for original overlap order).
export function nativeAreaElements(sid,seed,templates,targets){
 if(![3,4,9,10,15,16].includes(sid))throw new Error('unsupported area strategy');
 if(!Array.isArray(targets)||targets.length<1||targets.length>5)throw new Error('native area target count 1–5');
 const template=templates.events?templates:templates[targets.length];
 const data=nativeStrategyParticles(sid,seed,template,1,targets);
 const e0=data.events;
 if(sid===3){
  const points=[targets[0]];
  for(let i=1;i<targets.length;i++){
   points.push(targets[0].map((v,j)=>v+Math.trunc((targets[i][j]-v)/2)));
   points.push(targets[i]);
  }
  const ordered=points.map((p,i)=>({p,i})).sort((a,b)=>b.p[1]-a.p[1]||b.i-a.i);
  const events=[];
  let lastTick=-1;
  for(const e of e0){
   if(e[1]==='sfx'||e[1]==='fieldEffect'){
    if(e[0]===lastTick)continue;
    lastTick=e[0];
    if(lastTick===2)events.push([2,'sfx',8]);
    for(const {p,i} of ordered){
     const age=lastTick-1-4*i;
     if(age<0)continue;
     if(age===0)events.push([lastTick,'sfx',8]);
     events.push([lastTick,'fieldEffect','0x'+(0x7f39c+20*((age>>2)&7)).toString(16),[[p[0]>>3,p[1]>>3]]]);
    }
   }else events.push(e);
  }
  return{...data,events};
 }
 const frames={4:8,9:7,10:8,15:16,16:8}[sid],dx=([4,15,16].includes(sid)?-1:0),dy=({4:-5,9:0,10:0,15:-1,16:-5})[sid];
 let frame=0,recent=[],shake=[0,0],tintUsed=false,positiveShake=false;
 for(const e of e0){
  if(e[1]==='fieldEffect'){
   const p=targets[Math.floor(frame++/frames)];
   e[3]=[[(p[0]>>3)+dx,(p[1]>>3)+dy]];
  }else if(e[1]==='rng'){
   recent.push([e[4],e[3]]);if(recent.length>2)recent.shift();
   if(recent.length===2){
    const [a,b]=recent;
    if((sid===9&&a[0]==='0x3cc72'&&b[0]==='0x3cc7c')||(sid===10&&a[0]==='0x3ce0c'&&b[0]==='0x3ce16')||(sid===16&&a[0]==='0x3c986'&&b[0]==='0x3c992')){
     shake=[a[1]*32,b[1]*32];positiveShake=true;
    }
    tintUsed=false;
   }
  }else if(e[1]==='backgroundControl'&&e[2]==='0x8400'){
   e[3][0]=(positiveShake?shake[0]:-shake[0])>>>0;
   e[3][1]=(positiveShake?shake[1]:-shake[1])>>>0;
   positiveShake=false;
  }else if(e[1]==='control'&&e[2]==='0xced4'&&recent.length===2&&!tintUsed){
   const [a,b]=recent;
   const offset={9:['0x3cc72','0x3cc7c',8,8,2],10:['0x3ce0c','0x3ce16',8,4,2],15:['0x3c83a','0x3c846',0,0,1],16:['0x3c9ba','0x3c9c6',0,0,1]}[sid];
   if(offset&&a[0]===offset[0]&&b[0]===offset[1]){
    e[3][1]=offset[2]+offset[4]*a[1];
    e[3][2]=offset[3]+offset[4]*b[1];
    tintUsed=true;
   }
  }
 }
 // The template carries source instruction timestamps. The field renderer's
 // redraw ordinal distinguishes calls with no direct explicit VBlank wait.
 return data;
}
// Full-screen native support handlers have fixed-schedule particle births; random
// x/y translation only (0x370ec and 0x370fc). Template variant carries exact
// formation count-specific sprite schedule and caster/target orientation.
export function nativeFullSupportParticles(sid,seed,templateBank,orientation,attackerCount,defenderCount){
 if(![23,24,25,26,32,33,34,35,36,43,44,45,46,48,50].includes(sid))throw new Error('unsupported support strategy');
 const key=[sid,orientation,attackerCount,defenderCount].join(':');
 const template=templateBank.templates[templateBank.variants[key]];
 if(!template)throw new Error('native support orientation/formation not available');
 const data=nativeStrategyParticles(sid,seed,template,orientation);
 if(![34,35,36,43,44,45,50].includes(sid))return data;
 const active=new Map();
 let current=null;
 for(const [i,e] of data.events.entries()){
  if(e[1]==='rng'){
   const old=template.events[i];
   // native constructor shifts random coordinates by (r-2)*16 and (r-2)*8.
   if(e[4]==='0x370ec')current=[(e[3]-old[3])*16,0];
   if(e[4]==='0x370fc'){current[1]=(e[3]-old[3])*8;active.set(e[5],current);current=null;}
  }
  if(e[1]==='hideSprite')active.delete(e[2]);
  if(e[1]==='sprite'&&e[8]===500){
   if(!active.has(e[2])){
    throw new Error('untracked native particle birth');
   }
   const delta=active.get(e[2]); e[3]+=delta[0];e[4]+=delta[1];
  }
 }

 return data;
}
// Native actor palette transition helpers. 0x81a4 ascends, 0x8218 descends;
// each of 32 steps uses original (not previous blended) palette and one BIOS
// VBlankIntrWait at 0x9378 -> 0x535d8. Input/output GBA BGR555 words.
const nativePromotionCycle=[0x83ff,0x7fe0,0xfe80,0xd823,0x7180,0xe3e0,0xc7a0,0x2781,0x93ca,0x6012,0x6819,0x741f,0x809f,0x021f,0x8bf5,0x033f];
export function nativePaletteTransition(palette,callback,phase,descending=false,steps=32){
 const i=descending?steps-1-phase:phase;
 if(callback===0x08001e11||callback===0x1e11)return new Uint16Array(palette.length).fill(nativePromotionCycle[(i>>1)&15]);
 if(callback!==0x08001d09&&callback!==0x1d09)throw new Error('unknown native palette transform');
 const c=Math.min(31,i);
 return Uint16Array.from(palette,v=>(v&0x8000)|Math.min(31,(v&31)+c)|(Math.min(31,((v>>5)&31)+c)<<5)|(Math.min(31,((v>>10)&31)+c)<<10));
}
