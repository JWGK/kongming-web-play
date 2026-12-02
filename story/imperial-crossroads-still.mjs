// Native settled endpoint: prechoice save and the following decision.
const file="assets/imperial-crossroads-still/city17-council.png";
const actorPin=[[0,0,55,53,3,0],[1,5,47,47,2,0],[2,4,42,53,1,0],[3,15,42,57,1,0],[4,18,42,49,1,0]];
const cursors=new Map([["4:2:1:0:73","manual-prompt"],["4:2:1:1:0","choice"]]);
export function imperialCrossroadsPicture(view){
  if(view?.chapterId!=="chapter4-post-qishan-source"||!Array.isArray(view.sourceCursor))return null;
  const room=view.room,key=view.sourceCursor.join(":");
  if(!cursors.has(key)||
    view.coreStage!==cursors.get(key)||view.presentation||!room||room.currentCity!==17||
    room.sceneMode!==8193||room.inputEnabled!==false||room.caption!=null||room.march!=null||
    (room.darkenLevel??0)!==0||!Array.isArray(room.actors))return null;
  if(JSON.stringify(room.actors.map(a=>[a.slotIndex,a.definitionIndex,a.x,a.y,a.facing,a.poseSelector]))!==JSON.stringify(actorPin))return null;
  return {asset:file,sceneAsset:file,cleanScene:true,nativeWidth:240,nativeHeight:160};
}
