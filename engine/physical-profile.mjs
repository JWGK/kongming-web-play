// Native physical/cast facing admission. Runtime keeps the verified Jiangling
// profile mapping; the older strict standalone adapter retains its own scope.
const standard=Object.freeze([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,35,39]);
export function nativePhysicalProfile(physicalProfile,runtime=false){
 return runtime&&physicalProfile==='chapter5-jiangling'?'second-chencang':physicalProfile;
}
export function physicalClassAllowed(unit,physicalProfile,runtime=false){
 const c=unit.classIndex,p=nativePhysicalProfile(physicalProfile,runtime);
 return standard.includes(c)||(unit.definitionIndex===0&&c===32)||
 (runtime?(physicalProfile==='chapter5-jiangling'&&c===32):(p==='second-chencang'&&unit.slotIndex>=15&&unit.definitionIndex===149&&c===32))||
 (['fengming','nanan-tianshui','jicheng','jieting','hanzhong-retreat','chencang','second-chencang'].includes(p)&&[34,36,37,38].includes(c))||
 (['qishan','jieting','hanzhong-retreat','chencang','second-chencang'].includes(p)&&[33,38].includes(c))||
 (p==='mandu'&&[36,37].includes(c))||
 (['taohuashui','panshegu'].includes(p)&&[34,36,37].includes(c));
}
