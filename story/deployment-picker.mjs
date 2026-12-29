import {officerDisplayName} from "./officer-display-name.mjs?v=0.73.183-officer-names";

// Complete original definition-ID name index from locales/terms.zh-Hant.json.
// Keep display identity independent of a controller's decoded Japanese name,
// localized document proxy, or the status/level text around the name. The
// permanent regression compares every entry to the authoritative catalog.
const deploymentNames=Object.freeze([
  "諸葛亮", "劉備", "關羽", "張飛", "姜維", "馬謖", "趙雲", "魏延", "關興", "張苞", "馬岱", "王平",
  "徐庶", "龐統", "馬超", "蔣琬", "費禕", "諸葛瞻", "楊儀", "鄧芝", "廖化", "關索", "諸葛均", "劉禪",
  "吳懿", "吳班", "張翼", "張嶷", "馬忠", "高翔", "李嚴", "諸葛亮", "李恢", "文官", "陳式", "董允",
  "郭攸之", "馬良", "楊蘭", "糜夫人", "孟達", "桌子斷端", "王伉", "呂凱", "趙統", "趙廣", "星", "黃忠",
  "法正", "張松", "流星", "孫乾", "糜竺", "糜芳", "司馬懿", "劉封", "關平", "周倉", "嚴顏", "王甫",
  "沙摩柯", "吳蘭", "雷銅", "傅士仁", "張南", "曹操", "夏侯惇", "夏侯淵", "曹仁", "曹洪", "荀彧", "荀攸",
  "郭嘉", "程昱", "張遼", "許褚", "徐晃", "于禁", "樂進", "李典", "賈詡", "文官", "龐德", "毛玠",
  "陳矯", "武官", "韓浩", "夏侯德", "曹彰", "夏侯恩", "夏侯傑", "張郃", "曹植", "曹休", "滿寵", "劉曄",
  "司馬懿", "曹丕", "曹叡", "曹真", "鍾繇", "華歆", "王朗", "陳群", "夏侯楙", "崔諒", "馬遵", "曹遵",
  "朱讚", "司馬師", "司馬昭", "郝昭", "王雙", "費燿", "郭淮", "孫禮", "張虎", "樂綝", "陳到", "秦朗",
  "秦明", "韓德", "陳造", "萬政", "夏侯霸", "夏侯威", "夏侯惠", "夏侯和", "賈逵", "辛毗", "徐商", "鄧艾",
  "曹芳", "曹爽", "曹羲", "曹訓", "曹彥", "徹里吉", "鍾會", "張球", "韓瑛", "楊陵", "梁緒", "梁虔",
  "尹賞", "申耽", "申儀", "戴陵", "秦良", "孫權", "周瑜", "魯肅", "諸葛瑾", "諸葛恪", "呂蒙", "陸遜",
  "潘璋", "徐盛", "甘寧", "凌統", "周泰", "蔣欽", "呂範", "張昭", "陳武", "虞翻", "步騭", "薛綜",
  "陸績", "孫瑜", "黃蓋", "孫皓", "朱然", "朱桓", "孫韶", "董襲", "宋謙", "全琮", "張達", "范疆",
  "顧雍", "嚴畯", "孟獲", "金環結", "董荼那", "阿會喃", "忙牙長", "孟優", "祝融", "朵思王", "木鹿王", "兀突骨",
  "楊鋒", "帶來", "孟節", "劉表", "蒯越", "蔡瑁", "劉琦", "劉琮", "劉度", "劉賢", "邢道榮", "趙範",
  "陳應", "金旋", "鞏志", "韓玄", "楊齡", "劉璋", "劉循", "劉璝", "張任", "關閉的門（上）", "關閉的門（下）", "雍闓",
  "高定", "朱褒", "鄂煥", "張魯", "張衛", "閻圃", "打開的門（上）", "雅丹", "越吉", "軻比能", "文聘", "楊修",
  "張紹", "黃權", "孫登", "闞澤", "武官", "丁奉", "孟獲", "石廣元", "步兵隊", "步兵隊", "步兵隊", "步兵隊",
  "步兵隊", "步兵隊", "步兵隊", "步兵隊", "步兵隊", "步兵隊", "步兵隊", "步兵隊", "弓兵隊", "弓兵隊", "弓兵隊", "弓兵隊",
  "弓兵隊", "弓兵隊", "弓兵隊", "弓兵隊", "弓兵隊", "弓兵隊", "弓兵隊", "弓兵隊", "騎兵隊", "騎兵隊", "騎兵隊", "騎兵隊",
  "騎兵隊", "騎兵隊", "騎兵隊", "騎兵隊", "騎兵隊", "騎兵隊", "騎兵隊", "騎兵隊", "戰車隊", "戰車隊", "戰車隊", "戰車隊",
  "戰車隊", "戰車隊", "戰車隊", "戰車隊", "戰車隊", "戰車隊", "戰車隊", "戰車隊", "弓騎兵", "弓騎兵", "弓騎兵", "弓騎兵",
  "弓騎兵", "弓騎兵", "弓騎兵", "弓騎兵", "弓騎兵", "弓騎兵", "弓騎兵", "弓騎兵", "賊兵", "賊兵", "賊兵", "賊兵",
  "賊兵", "賊兵", "賊兵", "賊兵", "賊兵", "賊兵", "賊兵", "賊兵", "武道家", "武道家", "武道家", "武道家",
  "武道家", "武道家", "武道家", "武道家", "武道家", "武道家", "武道家", "武道家", "虎使", "虎使", "虎使", "虎使",
  "虎使", "虎使", "虎使", "虎使", "虎使", "虎使", "虎使", "虎使", "軍樂隊", "軍樂隊", "軍樂隊", "軍樂隊",
  "軍樂隊", "軍樂隊", "軍樂隊", "首級", "物資隊", "物資隊", "物資隊", "物資隊", "物資隊", "物資隊", "物資隊", "物資隊",
  "食糧隊", "食糧隊", "食糧隊", "食糧隊", "食糧隊", "食糧隊", "食糧隊", "食糧隊", "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵",
  "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵",
  "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵", "南蠻兵", "藤甲兵", "藤甲兵", "藤甲兵", "藤甲兵",
  "藤甲兵", "藤甲兵", "藤甲兵", "藤甲兵", "藤甲兵", "藤甲兵", "藤甲兵", "藤甲兵", "羌族兵", "羌族兵", "羌族兵", "羌族兵",
  "羌族兵", "羌族兵", "羌族兵", "羌族兵", "羌族兵", "羌族兵", "羌族兵", "羌族兵", "象使", "象使", "象使", "象使",
  "象使", "象使", "象使", "象使", "象使", "象使", "象使", "象使", "蛇使", "蛇使", "蛇使", "蛇使",
  "蛇使", "蛇使", "蛇使", "蛇使", "蛇使", "蛇使", "蛇使", "蛇使", "幻術師", "幻術師", "幻術師", "幻術師",
  "藤甲兵", "藤甲兵", "藤甲兵", "藤甲兵", "藤甲兵", "藤甲兵", "藤甲兵", "藤甲兵", "張皇后", "祝融", "夏侯霸", "孟公威",
  "龐山民", "龐德公", "諸葛明", "諸葛母", "諸葛玄", "劉諶", "士兵", "士兵", "砲車隊", "砲車隊", "砲車隊", "砲車隊",
  "砲車隊", "砲車隊", "砲車隊", "砲車隊", "砲車隊", "砲車隊", "砲車隊", "砲車隊", "宮中侍從", "宮中侍從", "百姓", "百姓",
  "老人", "老婦", "男孩", "女孩", "美人", "美人", "士兵", "士兵", "商人", "商人", "仙人", "司馬徽",
  "旅人", "旅人", "文官", "孟獲", "使者", "使者", "文官", "細作", "武官", "武官", "黃月英", "百姓",
  "百姓", "百姓", "黃承彥", "崔州平", "童子", "獻帝", "諸葛亮", "諸葛亮", "諸葛瑾", "諸葛均", "諸葛均", "諸葛瞻",
  "諸葛瞻", "諸葛瞻", "徐庶", "黃月英", "黃月英", "武器店", "道具店", "黃月英",
]);
export function deploymentOfficerName(definitionIndex,name,level) {
  let display=Number.isInteger(definitionIndex)?deploymentNames[definitionIndex]:null;
  if(!display) {
    const source=typeof name==="string"?name.trim():"";
    const alias=officerDisplayName(source);
    display=alias&&!/[\u3040-\u30ff\ue000-\uf8ff\uff66-\uff9f\ufffd]/u.test(alias)?alias:"未辨識武將";
  }
  return Number.isInteger(level)&&level>=0?display+" Lv."+level:display;
}
export function renderDeploymentCard(document, button, {name, definitionIndex, level, required=false, selected=false, portraitUrl=null, paintPortrait=null, writeLabel}) {
  const row=document.createElement("div"),portrait=document.createElement("img");
  row.className="preparation-unit";
  portrait.width=64;portrait.height=64;portrait.alt="";
  if(paintPortrait)paintPortrait(portrait);else if(portraitUrl)portrait.src=portraitUrl;
  updateDeploymentCardButton(button,{name,definitionIndex,level,required,selected,writeLabel});
  row.append(portrait,button);
  return row;
}
export function updateDeploymentCardButton(button,{name,definitionIndex,level,required=false,selected=false,atCapacity=false,writeLabel=(node,text)=>{node.textContent=text;}}) {
  button.type="button";
  button.setAttribute("aria-pressed",String(required||selected));
  writeLabel(button,`${deploymentOfficerName(definitionIndex,name,level)}　${required?"必須":selected?"已選擇":"未選擇"}`);
  if(required||atCapacity)button.disabled=true;
}

// Story controllers keep their original option IDs and persisted selection
// arrays. Adapt only the presentation contract, including the early Xinye
// briefing and the later native-source controllers.
export function storyDeploymentView(view) {
  const preparation = view?.preparation;
  if (!preparation || preparation.confirmed === true || !Array.isArray(view.menuOptions)) return view;
  const requiredDefinitions = preparation.requiredDefinitions ?? preparation.fixedDefinitions;
  const selectedSlots = preparation.selectedSlots ?? preparation.selectionSlots;
  if (!Array.isArray(requiredDefinitions) || !Array.isArray(selectedSlots)) return view;
  const confirm = view.menuOptions.find(option => option.id === "confirm" || option.id === "deploy:confirm");
  if (!confirm) return view;
  const options = view.menuOptions.map(option => {
    if (option === confirm) return option;
    const match = /^(?:deploy|member|unit):([0-9]+)$/.exec(option.id);
    const definitionIndex = option.definitionIndex ?? (match ? Number(match[1]) : null);
    if (!Number.isInteger(definitionIndex) || requiredDefinitions.includes(definitionIndex)) return option;
    const selected = selectedSlots.includes(definitionIndex);
    return {...option, definitionIndex, selected, labelJa:deploymentOfficerName(definitionIndex,option.labelJa?.replace(/^[✓○] /,""))};
  });
  if (!options.every(option => option.id === confirm.id ||
      Number.isInteger(option.definitionIndex) && typeof option.selected === "boolean")) return view;
  return {...view,preparation:{...preparation,requiredDefinitions,selectedSlots,
    maxParticipants:preparation.maxParticipants ?? requiredDefinitions.length+selectedSlots.length,
    confirmOptionId:confirm.id},menuOptions:options};
}
