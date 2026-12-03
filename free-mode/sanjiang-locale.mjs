// Traditional Chinese translation from the GBA text bank 0x127794.
// The command records' speaker IDs are retained, including soldier placeholder 483.
const local = {
  1265: [[234,'孟獲','朵思王！拜託你了！'],[189,'朵思王','知道了，這裏交給我吧。']],
  1316: [[null,null,'一、全滅敵軍部隊']],
  1331: [[0,'諸葛亮','嗯！？那名武將……是女子！？'],[441,'祝融','我叫祝融，是南蠻王孟獲的妻子！不怕死的就放馬過來！'],[483,'蜀軍士兵','沒想到敵軍的援兵竟然到了！'],[0,'諸葛亮','不要慌亂，否則就會中了敵軍的計。']],
  1520: [[189,'朵思王','竟、竟然會在這裏……敗下陣來……呃！']],
  1568: [[234,'孟獲','甚麼！朵思王死了……！對不起，朵思王！']],
  1630: [[483,'蜀軍士兵','丞相！捉住孟獲了！'],[234,'孟獲','孔明……！我不會忘記這筆帳！'],[0,'諸葛亮','好，我軍勝利了。']],
  1725: [[null,null,'獲得 1,600 金！']],
  1745: [[234,'孟獲','哈哈哈！孔明！就到此為止了嗎！'],[0,'諸葛亮','怎、怎麼可能……我竟然輸了……']],
};
for (const key of Object.keys(local)) local[key]=Object.freeze(local[key].map(([speakerDefinition,nameJa,text])=>Object.freeze({speakerDefinition,nameJa,text})));
Object.freeze(local);
export const sanjiangText = reference => local[reference] ?? null;
