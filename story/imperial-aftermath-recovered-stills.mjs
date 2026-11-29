import {prepareNativeStillFiles} from "./native-still-surface.mjs?v=0.73.80";
const frames=Object.freeze({
  "[[4,2,4,0,3],\"presentation\",1794824,7,7,0,[]]": "assets/imperial-aftermath-recovered-stills/8fc7b44be63991766eaa912d.png",
  "[[4,2,4,0,4],\"presentation\",1794827,7,7,0,[]]": "assets/imperial-aftermath-recovered-stills/8fc7b44be63991766eaa912d.png",
  "[[4,2,4,0,5],\"presentation\",1794830,7,7,0,[]]": "assets/imperial-aftermath-recovered-stills/8fc7b44be63991766eaa912d.png",
  "[[4,2,4,0,6],\"presentation\",1794832,7,8197,0,[]]": "assets/imperial-aftermath-recovered-stills/d852508687217742ad314ad3.png",
  "[[4,2,4,0,7],\"presentation\",1794835,7,8197,0,[[0,0,78,53,0,0,3]]]": "assets/imperial-aftermath-recovered-stills/09e4a1a0b135ecaafa1085aa.png",
  "[[4,2,4,0,8],\"presentation\",1794842,7,8197,0,[[0,0,78,53,0,0,3],[1,23,54,53,0,8,1]]]": "assets/imperial-aftermath-recovered-stills/4badb68b2ee7ff43ae0536e8.png",
  "[[4,2,4,0,9],\"presentation\",1794849,7,8197,0,[[0,0,78,53,0,0,3],[1,23,54,53,0,8,1],[2,35,58,46,0,0,2]]]": "assets/imperial-aftermath-recovered-stills/0b92fc00c8aa6e64919175c8.png",
  "[[4,2,4,0,10],\"presentation\",1794856,7,8197,0,[[0,0,78,53,0,0,3],[1,23,54,53,0,8,1],[2,35,58,46,0,0,2],[3,33,54,46,0,0,2]]]": "assets/imperial-aftermath-recovered-stills/9625d46562aa8e6b5e5fd494.png",
  "[[4,2,4,0,11],\"presentation\",1794863,7,8197,0,[[0,0,78,53,0,0,3],[1,23,54,53,0,8,1],[2,35,58,46,0,0,2],[3,33,54,46,0,0,2],[4,464,50,46,0,0,2]]]": "assets/imperial-aftermath-recovered-stills/1eb0b6510d1f74b3372f3780.png",
  "[[4,2,4,0,12],\"presentation\",1794870,7,8197,0,[[0,0,78,53,0,0,3],[1,23,54,53,0,8,1],[2,35,58,46,0,0,2],[3,33,54,46,0,0,2],[4,464,50,46,0,0,2],[5,36,58,60,0,0,0]]]": "assets/imperial-aftermath-recovered-stills/3f469778eabe535183e5c1bb.png",
  "[[4,2,4,0,13],\"presentation\",1794877,7,8197,0,[[0,0,78,53,0,0,3],[1,23,54,53,0,8,1],[2,35,58,46,0,0,2],[3,33,54,46,0,0,2],[4,464,50,46,0,0,2],[5,36,58,60,0,0,0],[6,486,54,60,0,0,0]]]": "assets/imperial-aftermath-recovered-stills/eec79772516ef02bef37906d.png",
  "[[4,2,4,0,14],\"presentation\",1794884,7,8197,0,[[0,0,78,53,0,0,3],[1,23,54,53,0,8,1],[2,35,58,46,0,0,2],[3,33,54,46,0,0,2],[4,464,50,46,0,0,2],[5,36,58,60,0,0,0],[6,486,54,60,0,0,0],[7,465,50,60,0,0,0]]]": "assets/imperial-aftermath-recovered-stills/878d9b3c8cfbc1d66827e72d.png",
  "[[4,2,4,0,15],\"presentation\",1794891,7,8197,0,[[0,0,78,53,0,0,3],[1,23,54,53,0,8,1],[2,35,58,46,0,0,2],[3,33,54,46,0,0,2],[4,464,50,46,0,0,2],[5,36,58,60,0,0,0],[6,486,54,60,0,0,0],[7,465,50,60,0,0,0]]]": "assets/imperial-aftermath-recovered-stills/878d9b3c8cfbc1d66827e72d.png",
  "[[4,2,4,0,16],\"manual-prompt\",null,7,8197,0,[[0,0,78,53,0,0,3],[1,23,54,53,0,8,1],[2,35,58,46,0,0,2],[3,33,54,46,0,0,2],[4,464,50,46,0,0,2],[5,36,58,60,0,0,0],[6,486,54,60,0,0,0],[7,465,50,60,0,0,0]]]": "assets/imperial-aftermath-recovered-stills/878d9b3c8cfbc1d66827e72d.png",
  "[[4,2,4,0,17],\"caption\",1794894,7,8197,0,[[0,0,78,53,0,0,3],[1,23,54,53,0,8,1],[2,35,58,46,0,0,2],[3,33,54,46,0,0,2],[4,464,50,46,0,0,2],[5,36,58,60,0,0,0],[6,486,54,60,0,0,0],[7,465,50,60,0,0,0]]]": "assets/imperial-aftermath-recovered-stills/878d9b3c8cfbc1d66827e72d.png",
  "[[4,2,4,0,18],\"dialogue\",null,7,8197,0,[[0,0,78,53,0,0,3],[1,23,54,53,0,8,1],[2,35,58,46,0,0,2],[3,33,54,46,0,0,2],[4,464,50,46,0,0,2],[5,36,58,60,0,0,0],[6,486,54,60,0,0,0],[7,465,50,60,0,0,0]]]": "assets/imperial-aftermath-recovered-stills/878d9b3c8cfbc1d66827e72d.png"
});
const locations=new Map([[0x1b630b,[11344,"成都"]],[0x1b634e,[11349,"成都　宮殿"]]]);
function roomOf(view){return view.stage==="presentation"?view.presentation?.afterRoom:view.room;}
export function imperialAftermathStill(view){
  if(view?.chapterId!=="chapter4-imperial-chengdu-opening-post")return null;
  const p=view.presentation,room=roomOf(view);
  if(!room||room.inputEnabled!==false||!Array.isArray(room.actors))return null;
  const key=JSON.stringify([view.sourceCursor,view.stage,p?.sourceOffset??null,room.currentCity,room.sceneMode,room.darkenLevel??0,room.actors.map(a=>[a.slotIndex,a.definitionIndex,a.x,a.y,a.z??0,a.poseSelector,a.facing])]);
  return frames[key]??null;
}
export function imperialAftermathLocation(view){
  if(!imperialAftermathStill(view)||view.dialogue)return null;
  const p=view.presentation, loc=locations.get(p?.sourceOffset), cap=roomOf(view)?.caption;
  return loc&&p.opcode===11&&p.kind==="caption"&&cap?.reference===loc[0]&&cap.textJa===loc[1]?
    {textJa:loc[1],speakerDefinition:null}:null;
}
export function createImperialAftermathStills(){
  let ready=false,preparing=null;
  return Object.freeze({
    prepare:()=>ready?Promise.resolve(true):preparing??=prepareNativeStillFiles(Object.values(frames)).then(()=>ready=true).finally(()=>preparing=null),
    isReady:()=>ready,find:imperialAftermathStill,
  });
}
