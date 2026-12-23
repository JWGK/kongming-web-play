// UI-only Traditional Chinese descriptions, keyed by native strategy index.
// The six unlearnable native entries deliberately have no invented description.
// Indexed names follow locales/terms.zh-Hant; effects follow ordinary strategy
// actions in the shared battle resolver, not the similarly named item books.
export const strategyHelp = Object.freeze([
 ['焦熱','低階火系傷害，單一敵軍。'],
 ['火龍','中階火系傷害，單一敵軍。'],
 ['業火','高階火系傷害，單一敵軍。'],
 ['大焦熱','低階火系傷害，波及主目標及上下左右敵軍。'],
 ['大火龍','中階火系傷害，波及主目標及上下左右敵軍。'],
 ['大業火','高階火系傷害，波及主目標及上下左右敵軍。'],
 ['落石','低階山系傷害，單一敵軍。'],
 ['山崩','中階山系傷害，單一敵軍。'],
 ['山嵐','高階山系傷害，單一敵軍。'],
 ['大落石','低階山系傷害，波及主目標及上下左右敵軍。'],
 ['大山崩','中階山系傷害，波及主目標及上下左右敵軍。'],
 ['大山嵐','高階山系傷害，波及主目標及上下左右敵軍。'],
 ['濁流','低階水系傷害，單一敵軍。'],
 ['漩渦','中階水系傷害，單一敵軍。'],
 ['洪水','高階水系傷害，單一敵軍。'],
 ['大濁流','低階水系傷害，波及主目標及上下左右敵軍。'],
 ['大漩渦','中階水系傷害，波及主目標及上下左右敵軍。'],
 ['大洪水','高階水系傷害，波及主目標及上下左右敵軍。'],
 ['旋風','風系傷害，單一敵軍。'],
 ['大旋風','對主目標造成風系傷害。'],
 null,null,null,
 ['偵察','扣減敵軍最大策略值的1/4。'],
 ['密偵','扣減敵軍最大策略值的1/2。'],
 ['諜報','扣減敵軍最大策略值的3/4。'],
 ['壓迫','使單一敵軍攻擊狀態暫時下降一階。'],
 ['威壓','使主目標及四鄰敵軍攻擊狀態暫時下降一階。'],
 ['罵聲','使單一敵軍防禦狀態暫時下降一階。'],
 ['挑釁','使主目標及四鄰敵軍防禦狀態暫時下降一階。'],
 ['假情報','使單一敵軍混亂。'],
 ['偽兵','使主目標及四鄰敵軍混亂。'],
 ['牽制','使敵軍攻擊速度降至1。'],
 ['阻行','降低敵軍移動力。'],
 ['補給','回復單一友軍部分兵力。'],
 ['大補給','回復單一友軍大量兵力。'],
 ['全補給','完全回復單一友軍兵力。'],
 ['援軍','回復自身及周圍八格友軍部分兵力。'],
 ['大援軍','完全回復自身及周圍八格友軍兵力。'],
 ['輸送','回復全戰場任一合資格友軍部分兵力。'],
 ['大輸送','回復全戰場任一合資格友軍大量兵力。'],
 ['施療','清除友軍異常、策略保護及攻防增減益。'],
 null,
 ['進言','回復友軍20點策略值；不可選自身或物資隊。'],
 ['獻策','回復友軍40點策略值；不可選自身或物資隊。'],
 ['施策','回復友軍80點策略值；不可選自身或物資隊。'],
 ['奮起','使單一友軍攻擊狀態暫時提升一階。'],
 ['鼓舞','使主目標及四鄰友軍攻擊狀態暫時提升一階。'],
 ['堅固','使單一友軍防禦狀態暫時提升一階。'],
 ['強陣','使主目標及四鄰友軍防禦狀態暫時提升一階。'],
 ['回歸','使已移動或行動的友軍再次行動，不可選自己。'],
 ['對策','令主目標及合資格四鄰友軍獲策略保護，減輕策略傷害及策略值扣減，提升抗性。'],
 ['封策','使敵軍暫時無法使用策略。'],
 ['晉升','符合原作兵種及等級條件的友軍可晉升。'],
 null,null
].map(row=>row&&Object.freeze(row)));
export function describeStrategy(index,rangeCode){
 const row=strategyHelp[index];
 if(!row)return null;
 let description=row[1];
 if(index<=5)description+=' 雨天威力大減。';
 else if(index<=11)description+=' 晴天較弱，雨天增強。';
 else if(index<=19)description+=' 雨天增強。';
 if(index>=23&&index<=25)description+=' 保護狀態可減半。';
 if(index>=43&&index<=45)description+=' 不超過上限。';
 // Native cast geometry, distinct from the number of affected targets.
 const range = [37,38].includes(index)?'自身':
   [39,40].includes(index)?null:
   ['周圍8格','周圍8格＋四方距2格','5×5（不含四角）','上下左右1格','全戰場'][rangeCode];
 const self=[34,35,36,41,46,47,48,49,51,53].includes(index);
 if(range)description+=' 施放：'+range+(self?'或自身':'')+'。';
 return description;
}
