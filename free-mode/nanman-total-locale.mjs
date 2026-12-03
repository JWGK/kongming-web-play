// Traditional Chinese presentation for the original Root 6 Map18 text bank.
// Reference and speaker order checked against the individual pinned text slices.
const local={
  0x714:[
    [0,'諸葛亮','孟獲！終於把精銳都召集起來了嗎？'],
    [234,'孟獲','身為南蠻王，我也有我的骨氣，當然要召集精兵。'],
    [234,'孟獲','孔明！打倒你，正是身為王的責任。'],
    [0,'諸葛亮','……！好大的口氣！'],
    [234,'孟獲','木鹿王，拜託你了！'],
    [190,'木鹿王','呵呵呵！交給我吧。'],
    [190,'木鹿王','就讓蜀軍見識一下我猛獸部隊的厲害！'],
  ],
  0x7fc:[[null,null,'一、全滅敵軍部隊']],
  0x80b:[[191,'兀突骨','好！就讓我陪蜀軍稍微玩一玩吧！']],
  0x82c:[[234,'孟獲','甚麼！朵思王竟然死了……！'],[234,'孟獲','可恨……朵思王！']],
  0x864:[[234,'孟獲','甚麼！連木鹿王也被打敗了！'],[234,'孟獲','孔明……！']],
  0x898:[
    [191,'兀突骨','怎、怎會……我的藤甲軍……竟然輸了……'],
    [191,'兀突骨','可惡！！'],
    [234,'孟獲','甚、甚麼！藤甲軍……兀突骨也……！'],
    [234,'孟獲','這一仗是為了替兀突骨報仇！大家拼死一戰吧！'],
  ],
  0x91e:[
    [483,'蜀軍士兵','丞相！捉住孟獲了！'],
    [234,'孟獲','孔明……！我不會忘記這筆帳！'],
    [0,'諸葛亮','是嗎？捉住孟獲了嗎？'],
    [0,'諸葛亮','好！我軍勝利了。'],
  ],
  0x999:[[0,'諸葛亮','怎、怎麼可能……我竟然輸了……']],
};
for(const key of Object.keys(local))
  local[key]=Object.freeze(local[key].map(([speakerDefinition,nameJa,text])=>Object.freeze({speakerDefinition,nameJa,text})));
Object.freeze(local);
export const nanmanTotalText=reference=>local[reference]??null;
