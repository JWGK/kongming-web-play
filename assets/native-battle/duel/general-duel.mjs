import data from './general-duel-data-enhanced.mjs?v=0.73.257-native-animation';
const integer=(v,a,b,name)=>{if(!Number.isInteger(v)||v<a||v>b)throw new RangeError(name);return v};
export function nativeDuelDrawPlan(cue,{enabled=true,resultLineAHeld=false}={}){
 integer(cue,0,64,'unsupported duel cue');
 const resultByte=data.cueResults[cue], resultKind=resultByte&15;
 if(typeof enabled!=='boolean'||typeof resultLineAHeld!=='boolean')throw new TypeError('explicit boolean mode and result-line input');
 const steps=[];
 if(enabled){
  if(cue===63)steps.push({id:'arrow_pose_wait_3x3',advance:9,source:'0x30498'});
  else steps.push({id:'slash_backdrop_wait_6x1',advance:6,source:'0x2FEAA/0x2FEDE'},{id:'post_slash_pose_wait',advance:30,source:'0x2FF10'});
  if(resultKind!==0&&resultKind!==4&&!resultLineAHeld)steps.push({id:'native_result_line_shake',advance:16,source:'0x30162'});
 }
 return Object.freeze({cue,enabled,resultByte,resultLineAHeld,steps:Object.freeze(steps.map(Object.freeze)),advance:steps.reduce((a,b)=>a+b.advance,0)});
}

export function nativeDuelAppearance({definitionIndex,classIndex,slotIndex,entityControlClass}){
 for(const [n,v,a,b] of [['definitionIndex',definitionIndex,0,255],['classIndex',classIndex,0,42],['slotIndex',slotIndex,0,44],['entityControlClass',entityControlClass,0,31]])integer(v,a,b,n);
 const special={0:[41,11],2:[48,8],3:[49,8],4:[42,8],6:[43,9],65:[44,9],96:[45,10],155:[46,8],182:[47,10]}[definitionIndex];
 const friendly=entityControlClass===0||(entityControlClass>=6&&entityControlClass<=8)||slotIndex<15;
 const [group,palette]=special??[[6,7,8].includes(classIndex)?classIndex:[30,31,36,37].includes(classIndex)?31:6,friendly?9:8];
 return {group,palette,friendly,sourcePoseFrames:group>40?[0,1,2,3,4]:[0,1,3,4,5]};
}
export function nativeDuelOrder(a,b){
 return nativeDuelAppearance(a).friendly?[a,b]:[b,a];
}
export function nativeDuelParticipants(a,b){
 const pair=nativeDuelOrder(a,b).map(p=>({...p,...nativeDuelAppearance(p)}));
 // Explicit native override at 0x2F8E8 when exact ordered pair is 47,67.
 if(pair[0].definitionIndex===47&&pair[1].definitionIndex===67){pair[0].palette=9;pair[0].friendly=true;pair[1].palette=8;pair[1].friendly=false;}
 return pair;
}
// Native scanline scroll calculation at 0xA7C0. Hardware buffer stores low byte.
export function nativeDuelScanlineOffset(scroll,y){
 const speed=Math.trunc((((scroll&65535)<<16)>>16)/8);
 return ((y<=32?Math.trunc(speed/4):(y-32)*speed)&255);
}

const key=(ids,params,rev)=>[...ids,...params,+rev].join(':');
function validateParticipant(p){
 if(!p||typeof p!=='object')throw new TypeError('duel participant');
 for(const [k,lo,hi] of [['definitionIndex',0,255],['classIndex',0,42],['slotIndex',0,44],['entityControlClass',0,31]])integer(p[k],lo,hi,k);
 return p;
}
export function prepareDuelScene({cue,participants,sourceParams,resultLineAHeld=false,enabled=true,dynamic=false,previousBgm=null}={}){
 integer(cue,0,64,'cue');if(!Array.isArray(participants)||participants.length!==2)throw new RangeError('two actual participants required');
 const [a,b]=participants.map(validateParticipant);
 const params=Array.isArray(sourceParams)?[...sourceParams]:sourceParams?[sourceParams.argument_0,sourceParams.argument_1,sourceParams.argument_2_plus_2]:dynamic?[9,10,cue]:null;
 if(!params||params.length!==3||params[2]!==cue)throw new RangeError('exact source cue arguments required');
 for(const n of params)integer(n,0,79,'source cue arg');
 if(dynamic&&(!(cue===56||cue===57)||params[0]!==9||params[1]!==10))throw new RangeError('unsupported dynamic duel source');
 const ordered=nativeDuelParticipants(a,b);if(cue===63)ordered[1]={...ordered[1],group:15,sourcePoseFrames:[0,1,3,4,5]};const rev=ordered[0].definitionIndex!==a.definitionIndex;
 const sourceIds=[a.definitionIndex,b.definitionIndex];
 const binding=data.bindings[key(dynamic?[198,197]:sourceIds,params,rev)];
 if(!binding)throw new RangeError('source pair/cue is not present in executed catalog');
 const t=data.templates[binding.template],rng=nativeDuelDrawPlan(cue,{enabled,resultLineAHeld});
 const cut=resultLineAHeld&&t.shakeTick!==null?t.shakeTick:t.frames;
 const remap=dynamic?new Map([[198,a.definitionIndex],[197,b.definitionIndex]]):null;
 const dialogues=binding.dialogues.map(x=>({...x,speakerDefinitionId:remap?.get(x.speakerDefinitionId)??x.speakerDefinitionId}));
 const scene={sourceIds,sourceParams:params,sourceReversed:rev,ordered,sourceCue:cue,dynamic,enabled,resultLineAHeld,previousBgm,frameCount:enabled?cut:0,drawPlan:rng,dialogues:enabled?dialogues:[],templateId:binding.template,timeline:enabled?t.timeline:[],shakeTick:t.shakeTick};
 return scene;
}
export function frameDuelScene(scene,tick){
 integer(tick,0,scene.frameCount,'native tick');
 if(!scene.enabled)return {tick,sprites:[],background:null,scroll:0,bgm:scene.previousBgm,flash:0,soundEvents:[]};
 const t=scene.timeline;let lo=0,hi=t.length;
 while(lo<hi){const m=(lo+hi)>>1;if(t[m][0]<=tick)lo=m+1;else hi=m}
 const row=t[lo-1]??[0,14,0,null,0,[],[]];
 const [frame,background,scroll,bgm,flash,sounds,objects,overlayState=[0,0,false,3,14]]=row;
 const [overlayX,overlayY,overlayEnabled,blendA,blendB]=overlayState;
 // Native HBlank base layer is double-buffered: use the latest scroll before this rendered tick.
 let baseScroll=scroll;if(frame===tick)for(let j=lo-2;j>=0;j--){if(t[j][0]<tick){baseScroll=t[j][2];break}}
 const sprites=objects.map(([id,x,y,shape,kind,pose])=>{
  if(kind==='vs')return{id,x,y,shape,kind,width:64,height:64,path:'general-art/vs.png',sourceX:0,flip:Boolean(shape&4)};
  if(kind==='arrow')return{id,x,y,shape,kind,width:32,height:16,path:`general-art/arrow-pal${scene.ordered[1].palette}.png`,sourceX:0,flip:Boolean(shape&4)};
  const actor=scene.ordered[id-226],index=actor.sourcePoseFrames[pose],asset=data.assets[`${actor.group}:${actor.palette}`];
  if(!asset||!asset.frameCodes[index])throw new RangeError('missing exact native atlas/frame');
  return{id,x,y,shape,kind,pose,width:64,height:64,path:asset.path,sourceX:index*64,frameCode:asset.frameCodes[index],palette:actor.palette,group:actor.group,flip:Boolean(shape&4),definitionIndex:actor.definitionIndex};
 }).sort((a,b)=>b.id-a.id);
 const done=tick===scene.frameCount;
 return {tick,background,backgroundPath:`general-art/duel-background-${background}.png`,scroll,baseScroll,overlayX,overlayY,overlayEnabled,blendA,blendB,basePath:'general-art/duel-base.png',overlayPath:'general-art/duel-overlay-'+background+'.png',bgm:done||bgm==='restore'?scene.previousBgm:bgm,flash:frame===tick?flash:0,soundEvents:frame===tick?sounds:[],dialogues:scene.dialogues.filter(d=>d.tick===tick),sprites};
}
export const nativeDuelCatalog=Object.freeze(Object.values(data.bindings).map(b=>({sourcePair:b.sourcePair,sourceParams:b.sourceArgs,sourceReversed:b.sourceReversed,sourceContexts:b.sourceContexts,sourceClasses:b.sourceClasses,templateId:b.template,draws:b.draws})));
export const nativeDuelMetrics=Object.freeze({bindingCount:nativeDuelCatalog.length,templateCount:Object.keys(data.templates).length,atlasCount:Object.keys(data.assets).length});
