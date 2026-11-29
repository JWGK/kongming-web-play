import {storyManualBankAction, storyManualBankOptions} from "./story-manual-bank.mjs";

function isOpeningPrompt(view) {
  return view?.chapterId === "chapter4-imperial-chengdu-opening-post" &&
    view.stage === "manual-prompt" && view.nativeManualMarker === 1 &&
    view.sourceCursor?.join(":") === "4:2:4:0:16" && !view.presentation;
}

const continuationStops = new Set(["4:2:4:4:14","4:2:4:4:29","4:2:4:16:31"]);
export function isImperialPalaceSave(view) {
  return view?.chapterId === "chapter4-imperial-chengdu-continuation" &&
    view.stage === "manual-prompt" && view.nativeManualMarker === 1 &&
    Array.isArray(view.sourceCursor) && view.sourceCursor.length === 5 &&
    continuationStops.has(view.sourceCursor.join(":")) && !view.presentation;
}
export function isImperialYangpingTrialSave(view) {
  return view?.chapterId === "chapter4-imperial-yangping-wu-trial" &&
    view.stage === "manual-prompt" && view.nativeManualMarker === 1 &&
    Array.isArray(view.sourceCursor) && view.sourceCursor.length === 5 &&
    view.sourceCursor.join(":") === "4:2:7:0:28" && !view.presentation;
}
export function isImperialBaidiTrialSave(view) {
  return view?.chapterId === "chapter4-imperial-baidi-wei-trial" &&
    view.stage === "manual-prompt" && view.nativeManualMarker === 1 &&
    Array.isArray(view.sourceCursor) && view.sourceCursor.length === 5 &&
    view.sourceCursor.join(":") === "4:2:7:0:28" && !view.presentation;
}
const isScopedPrompt = view => isOpeningPrompt(view) || isImperialPalaceSave(view) || isImperialYangpingTrialSave(view) || isImperialBaidiTrialSave(view);

export function projectImperialOpeningBank(view, phase, readAll, readRaw) {
  if (!isScopedPrompt(view)) return view;
  const rows = phase === "slots" ? readAll() : null;
  const read = slot => readRaw(slot) === null ? null : rows?.find(row => row.slot === slot)?.meta ?? {labelJa:slot + "：已有記錄"};
  return Object.freeze({...view,canBack: phase !== "prompt",
    systemText:phase === "slots" ? null : {textJa:phase === "cancel" ? "確定不儲存嗎？" : "要在這裏儲存嗎？"},
    menuOptions:storyManualBankOptions(phase,read).map(option=>{
      const {slot,labelJa}=option;
      let label=labelJa;
      if (label==="はい") label="是";
      else if (label==="いいえ") label="否";
      else if (label===slot+": データがありません") label=slot+"：空白";
      else if (option.occupied&&!label.startsWith(slot+"：")&&!label.startsWith(slot+":")) label=slot+"："+label;
      return {...option,labelJa:label};
    }),
  });
}

export function imperialOpeningBankAction({view,row,key,render,continueStory,chooseSlot}) {
  if (!isScopedPrompt(view)) return false;
  const previous = row.picker;
  const phase = previous?.phase ?? "prompt";
  const next = storyManualBankAction(phase,key);
  if (next === phase) return false;
  if (next === "write") return chooseSlot(Number(key.slice(5)));
  row.picker = next === "continue" ? null : Object.freeze({phase:next});
  try {
    if (next === "continue") continueStory(); else render();
    return true;
  } catch (error) {
    row.picker = previous;
    throw error;
  }
}
