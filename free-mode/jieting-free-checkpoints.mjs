// Called only after Cpe has restored an owned record in its original
// "manual" role. These are eligibility checks, never an envelope validator.
import {jietingUnlockStatus} from './jieting-free.mjs?v=0.73.257-native-animation';

export const jietingManualFrontiers=Object.freeze({
  'node-ff5e2352d58c60b3f6db':Object.freeze({
    route:'normal',prompts:Object.freeze(['node-f82f0aa2eea4c70f1d3b']),required:Object.freeze([]),clear:Object.freeze([]),
  }),
  'node-ad35bf63aaaf8d65dc42':Object.freeze({
    route:'normal',prompts:Object.freeze(['node-f82f0aa2eea4c70f1d3b','node-79e49601dafb0bc26000']),required:Object.freeze([]),clear:Object.freeze([]),
  }),
  'node-a77600f3932b201e90ac':Object.freeze({
    route:'high',prompts:Object.freeze(['node-03454dcc875d17976c75']),required:Object.freeze([197]),clear:Object.freeze([110]),
  }),
  'node-926e4d4fec235e6faf0e':Object.freeze({
    route:'high',prompts:Object.freeze(['node-caeb745d10c763653b18']),required:Object.freeze([197,110]),clear:Object.freeze([]),
  }),
});

export function jietingManualEligibility(source,carry) {
  const f=Object.hasOwn(jietingManualFrontiers,source?.node)?jietingManualFrontiers[source.node]:null;
  if(!f||source.route!==f.route||source.index!==0||source.saveUi!==null||
    !f.prompts.includes(source.projection?.node))return 'unsupported';
  if(carry?.provenance?.battleSave!=='jieting-owned-native-reference/1'||
    carry.provenance.sourceAnchorRef!=='jieting-owned/1')return 'unsupported';
  const flags=carry.sceneFlagBytes;
  if(!Array.isArray(flags)||flags.length!==32)return 'invalid';
  const isSet=id=>Boolean(flags[id>>3] & (128>>(id&7)));
  if(!f.required.every(isSet)||f.clear.some(isSet))return 'invalid';
  return jietingUnlockStatus(carry.nativeRecordState);
}
