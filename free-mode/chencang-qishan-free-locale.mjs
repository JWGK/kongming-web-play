// Original Japanese root 6 references, translated in their native speaker order.
const ambush=[[0,'諸葛亮','甚麼？有伏兵！'],[109,'司馬師','從側面突擊蜀軍！上！']];
const rows={
 0xb07:[[0,'諸葛亮','那就是曹真的軍隊嗎？看來人數不少。']],
 0xb3a:[[99,'曹真','部署得如何？'],[112,'王雙','是，已經準備妥當。'],[99,'曹真','好！迎擊孔明！']],
 0xb7f:[[null,null,'一、全滅敵軍部隊']],
 0xb8e:ambush,
 0xbc2:[[99,'曹真','敵、敵不過了……']],
 0xbd3:[[109,'司馬師','還是撤退吧……']],
 0xbeb:[[0,'諸葛亮','看來敵軍撤退了……我軍勝利！']],
 0xc15:[[0,'諸葛亮','怎、怎麼可能……我竟然會輸……']],
 0xc36:ambush,
};
for(const id in rows)rows[id]=Object.freeze(rows[id].map(([speakerDefinition,nameJa,text])=>Object.freeze({speakerDefinition,nameJa,text})));
Object.freeze(rows);
export const chencangQishanFreeText=reference=>rows[reference]??null;
