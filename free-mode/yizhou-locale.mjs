// Hong Kong Traditional Chinese, original source bank 0x127794.
// Offsets and speaker order are checked by test-yizhou.mjs.
const local = {
  558: [
    [65,'曹操','你竟敢對抗朝廷，逆賊！我以魏王之名，代天子誅討你！'],
    [0,'諸葛亮','你在說甚麼夢話！我是奉漢天子詔命而戰，為的是討伐大漢的逆賊。'],
    [65,'曹操','可……可惡！不必再多說了，給我上！'],
  ],
  740: [[null,null,'一、擊敗曹操']],
  757: [
    [66,'夏侯惇','騎兵隊，跟我來！用孔明的血祭旗！'],
    [0,'諸葛亮','甚麼？是敵軍援兵！'],
  ],
  829: [[65,'曹操','可惡的孔明……'],[0,'諸葛亮','我軍勝利了！']],
  876: [[null,null,'獲得 1,200 金！']],
  896: [[0,'諸葛亮','怎、怎麼可能……我竟然輸了……']],
};
for(const k of Object.keys(local))local[k]=Object.freeze(local[k].map(([speakerDefinition,nameJa,text])=>
  Object.freeze({speakerDefinition,nameJa,text})));
Object.freeze(local);
export const yizhouText=reference=>local[reference]??null;
