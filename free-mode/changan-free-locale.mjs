// Original root 6 dialogue references, in original speaker/page order.
const ambush=[[99,'曹真','好，開始進攻。伏兵出擊！']];
const concealed=[0,'諸葛亮','甚、甚麼！原來你們把兵藏在樹林裏！'];
const rows={
  0xddf:[[0,'諸葛亮','終於到長安了。這一路真漫長。'],[96,'司馬懿','孔明，你竟然一路打到這裏……真是個可怕的人。'],[110,'司馬昭','事到如今，我們只有抱着必死的決心一戰。']],
  0xe69:[[null,null,'一、擊退司馬懿。二、消滅敵軍部隊。']],
  0xe8c:[[96,'司馬懿','糟了，太大意了……就是現在！'],[0,'諸葛亮','司馬懿逃了嗎……好，就這樣繼續進軍！']],
  0xedb:[[0,'諸葛亮','先撤退吧。得重新整頓軍隊才行……']],
  0xf08:[[91,'張郃','就是現在！'],[483,'孟獲','嘖，被夾擊了嗎！？'],concealed],
  0xf49:[[91,'張郃','呵呵呵！孔明，你中計了！'],concealed],
  0xf8b:[[65,'曹操','可惡，孔明！你不過是南陽一介農夫，竟把我堂堂魏王逼到這個地步！'],[0,'諸葛亮','住口！你蔑視漢室，還逼天子封你為魏王。我定要親手懲治你這奸臣！']],
  0x104f:[[null,null,'一、消滅所有敵軍部隊。']],
  0x105e:[[65,'曹操','甚麼……怎、怎會有這種荒唐事……'],[0,'諸葛亮','曹操，你輸了。'],[65,'曹操','我、我輸了嗎……我可是魏王啊……']],
  0x10c9:[[0,'諸葛亮','劉備大人，臣未能復興漢室……實在有負所託……']],
  0x110e:ambush,0x1130:ambush,
};
for(const id in rows)rows[id]=Object.freeze(rows[id].map(([speakerDefinition,nameJa,text])=>Object.freeze({speakerDefinition,nameJa,text})));
Object.freeze(rows);
export const changanFreeText=reference=>rows[reference]??null;
