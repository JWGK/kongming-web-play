import {createCampaignStorage} from '../campaign-storage.mjs';
import {createFreeRewardWriter} from './reward-write.mjs?v=0.73.171-max';

const prefix = 'KONGMING-DISPLAY-STATS/1\n';
const limit = 2000550;
const frameFields = ['channel','turns','runCycle','totalTurns'];
const sameHeader = (a,b) => frameFields.every(field => Object.hasOwn(a,field)===Object.hasOwn(b,field) && a[field]===b[field]);
const families = Object.freeze(['KONGMING-POST-CHENCANG-STATE/1\n','KONGMING-HIGH-POST-CHENCANG-STATE/1\n']);
const family = s => typeof s==='string' && families.find(prefix=>s.startsWith(prefix));
const eligibleFrame = f => f?.wrapped===true && f.channel==='manual' && Boolean(family(f.innerText));
const validSlot = i => Number.isInteger(i) && i>=1 && i<=5;
const slotKey = i => 'kongming-first-battle.slot.v1.'+i;
const validWire = s => typeof s==='string' && s.length<=limit && s.startsWith(prefix);

// Production dependencies must be the stock display framing and local-save
// codec. This layer doesn't authenticate or decode a post-Chencang source descriptor.
export function createChencangQishanManualTransport({codec,readFrame,wrapFrame,finish}={}) {
  if(!['compress','expand','checksum'].every(k=>typeof codec?.[k]==='function') ||
    typeof readFrame!=='function'||typeof wrapFrame!=='function')throw new TypeError('Exact original frame codec required');
  function unpack(raw,slot) {
    if(!validSlot(slot)||typeof raw!=='string'||!raw.length||raw.length>limit)return null;
    const storage=createCampaignStorage({getItem:key=>key===slotKey(slot)?raw:null},codec);
    const wire=storage.getItem(slotKey(slot));
    if(!validWire(wire))return null;
    const frame=readFrame(wire);
    return eligibleFrame(frame)&&frame.outerText===wire?{wire,frame}:null;
  }
  // produce must authenticate original source, construct exact successor and
  // consume a scoped battle result. admitSuccessor must use a fresh original
  // story owner, not the same intermediate object that made the result.
  function write({storage,slot,expectedRaw,produce,admitSuccessor}={}) {
    if(!validSlot(slot)||typeof expectedRaw!=='string'||typeof storage?.getItem!=='function'||
      typeof storage?.setItem!=='function'||typeof produce!=='function'||typeof admitSuccessor!=='function')return 'invalid';
    const key=slotKey(slot);
    if(storage.getItem(key)!==expectedRaw)return 'changed';
    let current,successor,wire;
    try {
      current=unpack(expectedRaw,slot);
      if(!current)return 'invalid';
      successor=produce(current.frame.innerText);
      if(typeof successor!=='string'||(successor===current.frame.innerText&&typeof finish!=='function')||family(successor)!==family(current.frame.innerText))return 'invalid';
      wire=wrapFrame(current.frame,successor);
      if(!validWire(wire))return 'invalid';
    }catch{return 'invalid';}
    const writer=createFreeRewardWriter({storage,slot,expectedRaw,codec,finish,
      validateSuccessor(previous,next){
        if(previous!==current.wire||next!==wire)return false;
        const frame=readFrame(next);
        if(!eligibleFrame(frame)||!sameHeader(current.frame,frame)||frame.innerText!==successor)return false;
        return admitSuccessor(frame.innerText,current.frame.innerText)===true;
      }});
    // Quota and physical write outcome are reported by the caller.
    return writer.write(wire);
  }
  return Object.freeze({unpack,write});
}
