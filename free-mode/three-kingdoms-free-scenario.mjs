import {threeKingdomsFreeEvents as source} from './three-kingdoms-free-events.mjs';
const contextId='6:0:9';
const word=(a,i=0)=>a[i]|a[i+1]<<8;
const u16=a=>({value_u16:word(a)}), u8=a=>({value_u8:a[0]});
const noArgs=()=>({});
const specs={
  0x00:['dialogue',u16],
  0x06:['scene_presentation_cleanup',noArgs],
  0x11:['scene_mode_present',a=>({...u16(a),battle_byte_02_if_gate_passes:2,required_scene_kind:3})],
  0x13:['advance_group',noArgs,'internal'],
  0x14:['set_flag',a=>({flag:a[0],value:a[1]===0}),'internal'],
  0x1a:['deploy_unit',u16],
  0x1b:['inventory_object_operation',u8],
  0x1c:['unit_control_order',a=>({definition:word(a),mode:a[2],target_definition:word(a,3)})],
  0x21:['conditional_skip',a=>({skip_commands:a[0],all_set:a.slice(2,2+a[1]),all_clear:a.slice(3+a[1])}),'internal'],
  0x29:['free_mode_return',noArgs],
  0x2b:['subcommand',a=>({subcommand:a[0],value_u16:word(a,1)})],
  0x30:['victory_text_reference',u16],
  0x36:['presentation_transition',noArgs],
  0x38:['bgm_select',u8],
  0xff:['end_event',noArgs,'internal'],
};
// Both constructors terminate with the Map38 board yield. No injected dialogue.
const groupSizes=[1,1,15,1,1,1,13,1],groupStarts=[0,1,2,17,18,19,20,33];
const groups=groupStarts.map((start_record,group)=>({group,start_record,record_count:groupSizes[group],
  repeat_on_end:group===2||group===6,next_group_start:groupStarts[group+1]??null}));

export function createThreeKingdomsFreeScenarioInventory(){
  const records=[], scripts=[];
  for(const r of source.records){
    const id='three-kingdoms-free-'+r.record,d=r.descriptor;
    records.push({index:r.record,type_raw:d[0],selector:word(d,2),argument_b:word(d,4),argument_c:word(d,6),script_id:id});
    // Constructors have distinct ally/enemy creation rules and are deliberately not executable in this VM.
    const commands=r.commands.length?r.commands.map(({opcode,args},i)=>{
      const [operation,decode,support='host_effect_required']=specs[opcode]??[];
      if(!decode)throw new RangeError('Unreviewed Free 三國決戰 opcode '+opcode);
      return {id:id+'-'+i,opcode,decoded:decode(args),operation,support};
    }):[{id:id+'-constructor',opcode:3,operation:'constructor_outside_vm',decoded:{},support:'blocked'},
      {id:id+'-guard-end',opcode:255,operation:'end_event',decoded:{},support:'internal'}];
    scripts.push({id,commands});
  }
  return {schema_version:'1.0.0',purpose:'normalized_campaign_battle_scenario',contextId,block_index:9,
    source_rom:{sha256:'acf307942c7dc645cbf66ae13127437de146a2c3ce89d68a55003509f2e97511'},block_sha256:source.blockSha256,records,scripts,groups:structuredClone(groups),
    opening_context:{group_start:1,record_index:1},canonical_context:{group_start:2,scene_mode:0x3026,resume_state:0,flags:Array(256).fill(false)}};
}
