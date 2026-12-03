// Translated from source bank 0x127794, stage 6:0:2.
const local = {
  929: [[0,'諸葛亮','吳國應該唔會再攻過來。咁就先抵禦魏軍同羌族吧。'],[99,'曹真','把蜀軍擊潰！進攻！']],
  1006: [[null,null,'一、全滅敵軍部隊']],
  1021: [[99,'曹真','冇辦法，撤退！'],[0,'諸葛亮','咁一來，魏軍同羌族暫時都唔會再攻過來。']],
  1079: [[null,null,'獲得 1,400 金！']],
  1099: [[99,'曹真','孔明，你輸了！'],[0,'諸葛亮','怎、怎麼可能……我竟然輸了……']],
  1152: [[74,'張遼','孔明，你大意了！此地就係你嘅葬身之地！'],[483,'孟獲','不好了！敵軍援兵到了！'],[0,'諸葛亮','各部隊保持鎮定！別中了敵軍嘅計。']],
};
for (const k of Object.keys(local)) local[k]=Object.freeze(local[k].map(([speakerDefinition,nameJa,text])=>Object.freeze({speakerDefinition,nameJa,text})));
Object.freeze(local);
export const yangpingText = reference => local[reference] ?? null;
