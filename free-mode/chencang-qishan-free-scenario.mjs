// Original GBA Root 6 / Block 6. Run the pinned extractor to rebuild source.
import source from './chencang-qishan-free-source.mjs';
export const contextId = '6:0:6';
const specs = {
  0x00:['dialogue', a=>({value_u16:word(a)})],
  0x06:['scene_presentation_cleanup',()=>({})],
  0x0b:['message_panel',a=>({value_u16:word(a)})],
  0x11:['scene_mode_present',a=>({value_u16:word(a),battle_byte_02_if_gate_passes:2,required_scene_kind:3})],
  0x13:['advance_group',()=>({}),'internal'],
  0x14:['set_flag',a=>({flag:a[0],value:a[1]===0}),'internal'],
  0x1a:['deploy_unit',a=>({value_u16:word(a)})],
  0x1b:['inventory_object_operation',a=>({value_u8:a[0]})],
  0x1c:['unit_control_order',a=>({definition:word(a),mode:a[2],target_definition:word(a,3)})],
  0x21:['conditional_skip',a=>({skip_commands:a[0],all_set:a.slice(2,2+a[1]),all_clear:a.slice(3+a[1])}),'internal'],
  0x29:['free_mode_return',()=>({})],
  0x2b:['subcommand',a=>({subcommand:a[0],value_u16:word(a,1)})],
  0x30:['victory_text_reference',a=>({value_u16:word(a)})],
  0x36:['presentation_transition',()=>({})],
  0x38:['bgm_select',a=>({value_u8:a[0]})],
  0xff:['end_event',()=>({}),'internal']
};
const word=(a,i=0)=>a[i]|(a[i+1]<<8);
const groups = [
  {start_record:1,record_count:1,group:1,repeat_on_end:false,next_group_start:2},
  {start_record:2,record_count:8,group:2,repeat_on_end:true,next_group_start:10},
  {start_record:10,record_count:1,group:3,repeat_on_end:false,next_group_start:11},
  {start_record:11,record_count:1,group:4,repeat_on_end:false,next_group_start:null}
];
export function createChencangQishanFreeScenarioInventory() {
  const records=[{index:0,type_raw:0,selector:0,argument_b:0,argument_c:0,script_id:'chencang-qishan-free-0'}];
  const scripts=[{id:'chencang-qishan-free-0',commands:[{
    id:'chencang-qishan-free-0-end',opcode:255,decoded:{},operation:'constructor_outside_vm',support:'blocked'
  }]}];
  for(const r of source.records){
    const id='chencang-qishan-free-'+r.record;
    records.push({index:r.record,type_raw:r.typeRaw,selector:r.selector,argument_b:r.argB,argument_c:r.argC,script_id:id});
    scripts.push({id,commands:r.commands.map(({opcode,args},i)=>{
      const [operation,decode,support='host_effect_required']=specs[opcode] ?? [];
      if(!decode)throw new RangeError('Unreviewed 陳倉・祁山 opcode '+opcode);
      return {id:id+'-'+i,opcode,decoded:decode(args),operation,support};
    })});
  }
  return {schema_version:'1.0.0',purpose:'normalized_campaign_battle_scenario',contextId,block_index:6,
    source_rom:{sha256:source.source.romSha256},block_sha256:source.source.blockSha256,
    records,scripts,groups:structuredClone(groups),opening_context:{group_start:1,record_index:1},
    canonical_context:{group_start:2,scene_mode:source.map.scene,resume_state:0,flags:Array(256).fill(false)}};
}
