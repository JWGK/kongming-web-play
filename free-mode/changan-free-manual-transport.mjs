// Operates only on the validated, exact Map45 ordinary post-battle contract.
// The stock owner provides its canonical codec; this never probes localStorage.
import {changanUnlockStatus} from './changan-unlock.mjs';
import {projectChanganVictory} from './changan-free-result-projection.mjs';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const frontier=[5,2,2,1,20];
export const changanManualMagic='KONGMING-SECOND-CHANGAN-RETURN-MANUAL/1\n';

export function readChanganFreeDonor(frame,codec){
 if(frame?.wrapped!==true||frame.channel!=='manual'||typeof frame.innerText!=='string'||
    !frame.innerText.startsWith(changanManualMagic))return Object.freeze({status:'checkpoint'});
 if(typeof codec?.decode!=='function'||typeof codec?.encode!=='function')
   throw new TypeError('Exact stock Map45 manual codec required');
 const options={expectedChannel:'manual',expectedTurns:frame.turns};
 const decoded=codec.decode(frame.innerText,options);
 const source=decoded.source;
 if(source?.contextId!=='5:2:1'||source.profileId!=='second-changan'||
    !same(source.cursor,frontier)||!same(decoded.saveCursor,frontier)||
    source.stage!=='manual-prompt'||source.manualMarker!==1)
   throw new RangeError('Exact authenticated 長安 post-battle frontier required');
 const campaign=source.campaign;
 const status=changanUnlockStatus(campaign.nativeRecordState);
 if(status!=='unlocked')return Object.freeze({status});
 function makeReward(receipt,selection){
   const next=structuredClone(decoded);
   next.source.campaign.persistentState=projectChanganVictory(campaign.persistentState,receipt,selection).persistentState;
   const packed=codec.encode(next), admitted=codec.decode(packed,options);
   if(!same(admitted,next))throw new RangeError('Stock Map45 reward roundtrip changed save contents');
   return packed;
 }
 return Object.freeze({status:'unlocked',campaign,makeReward});
}
