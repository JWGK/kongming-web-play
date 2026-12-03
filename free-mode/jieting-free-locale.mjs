// Root 6 text bank: reviewed JP speaker sequence and corresponding zh-Hant.
const rows={
  0x9c2:[[0,'諸葛亮','司馬懿不在前線，正是我軍進兵的大好機會。'],[109,'司馬師','孔明，你來了！這回定要打垮你！']],
  0xa1f:[[null,null,'一、全滅敵軍部隊']],
  0xa2e:[[99,'曹真','孔明，你太大意了。這裡就是你的葬身之地！'],[483,'蜀軍士兵','甚麼？是伏兵！'],[0,'諸葛亮','不要慌。慌亂只會中了敵人的計。']],
  0xa96:[[109,'司馬師','竟然栽在孔明手上……全軍撤退！'],[0,'諸葛亮','呼……']],
  0xaca:[[109,'司馬師','哈哈哈哈！孔明敗了！'],[0,'諸葛亮','怎、怎麼可能……我竟然會輸……']],
};
for(const id in rows) rows[id]=Object.freeze(rows[id].map(([speakerDefinition,nameJa,text])=>Object.freeze({speakerDefinition,nameJa,text})));
Object.freeze(rows);
export const jietingFreeText=reference=>rows[reference]??null;
