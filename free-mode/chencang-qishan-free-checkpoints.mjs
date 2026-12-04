// Eligibility and reward baseline after the exact original source owner has
// decoded and admitted the manual checkpoint. Never pass in parsed raw saves.
import {readCampaignRecordBits} from '../engine/campaign-records.mjs';
const exactCursor=(c,block,record,commandIndex)=>
  c?.root===3&&c.section===3&&c.block===block&&c.record===record&&c.commandIndex===commandIndex;

export function chencangQishanManualEligibility(snapshot,route) {
  if(route!=='high'&&route!=='normal')return 'unsupported';
  const block=route==='high'?8:7;
  const {projection:p,graph:g,origin}=snapshot??{};
  const m=/^f110-([01])-f111-([01])-f112-([01])-(initial|return)-manual$/.exec(p?.node??'');
  if(!m||snapshot.currentOnly!==true||p.kind!=='postmanual-settled-web'||
     p.sourceGroupBefore!==2||p.sourceGroupAfter!==15||p.marker!=='consumed'||p.nativeColdEquivalent!==false||
     !exactCursor(p.rawCursor,block,14,3)||!exactCursor(p.settledCursor,block,15,0)||
     g?.host!==null||g?.state?.mode!=='flow'||g.state.saveUi!==null||g.state.receipt!==null||
     g.state.node!==p.node.replace(/-manual$/,'-settled-r15'))return 'unsupported';

  const flags=origin?.sceneFlagBytes;
  const isSet=id=>Boolean(flags[id>>3]&(128>>(id&7)));
  if(!Array.isArray(flags)||flags.length!==32||isSet(0)||isSet(197)!==(route==='high')||
     [110,111,112].some((id,i)=>isSet(id)!==(m[i+1]==='1')))return 'invalid';
  try {
    return readCampaignRecordBits(origin.nativeRecordState,'unlockSlots',48,1)?'unlocked':'locked';
  } catch(error) {
    return error instanceof RangeError&&error.message==='Source record condition is unknown'?'unconfirmed':'invalid';
  }
}
