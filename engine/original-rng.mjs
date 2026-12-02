// Unchecked internal step; each ABI wrapper retains its existing guards.
export function advanceOriginalLcg(seed,bound){
  const state=(Math.imul(seed,0x41c64e6d)+0x3039)>>>0;
  return Object.freeze({value:((state>>>16)&0x7fff)%bound,state});
}

/** The native HP-display path advances the stream even with animation OFF. */
export function advanceOffPhysicalHpDisplay(state) {
  for(let i=0;i<30;i++) state=advanceOriginalLcg(state,2).state;
  return state;
}

// Call only after the existing exact record and its old replay have passed validation.
export function seedFromVerifiedRecord(archivedText) {
  const bytes = new TextEncoder().encode(archivedText);
  let crc=0xffffffff;
  for (const b of bytes) {
    crc ^= b;
    for (let i=0;i<8;i++) crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return (~crc)&0xffff;
}
