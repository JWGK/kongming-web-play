// Original root 6 dialogue bank, in its speaker and page order.
const reinforcement=[[116,'張虎','哦，看來趕上了！'],[116,'張虎','目標是孔明的首級！']];
const rows={
  0xc6a:[[0,'諸葛亮','哈哈哈……你中計了，司馬懿。'],
    [96,'司馬懿','怎麼可能……！？這、不可能……'],
    [96,'司馬懿','怎、怎會這樣！'],
    [96,'司馬懿','他、他竟然……還活着……']],
  0xce5:[[null,null,'一、全滅敵軍部隊']],
  0xcf4:reinforcement,
  0xd27:reinforcement,
  0xd5a:[[96,'司馬懿','呼、呼……我的腦袋……'],
    [96,'司馬懿','還在呢……總算逃過一劫了嗎？'],
    [96,'司馬懿','怎會這樣……他竟然還活着……']],
  0xdb8:[[96,'司馬懿','上！捉住孔明！'],[0,'諸葛亮','唔……']],
};
for(const id in rows)rows[id]=Object.freeze(rows[id].map(([speakerDefinition,nameJa,text])=>Object.freeze({speakerDefinition,nameJa,text})));
Object.freeze(rows);
export const wuzhangFreeText=reference=>rows[reference]??null;
