// Completely synthetic roster, board and item mappings. Never use a player save or ROM.
import fs from 'node:fs';
import {replayItemDefinition} from '../../ng-plus/item-catalog.mjs';
export const strategyRules=JSON.parse(fs.readFileSync(new URL('../../variant-strategy-rules.json',import.meta.url)));
export const statsRules=JSON.parse(fs.readFileSync(new URL('../../variant-base-rules.json',import.meta.url)));
statsRules.itemDefinitions=Array.from({length:255},(_,id)=>replayItemDefinition(id)).filter(Boolean);
export function unit(cl,slot,x,y,seed=0){
 return {classIndex:cl,slotIndex:slot,definitionIndex:slot,nameJa:'Synthetic '+slot,level:seed===1?1:45,experience:90,state15:2,position:{x,y},stats:{知力:seed===4?255:130,武力:100,統率力:100,攻撃力:160,防御力:140,最大兵数:700,最大策略値:500,auxiliary:8,攻撃速度:8,firstWeapon:{definitionId:255,primaryEffectType:0,primaryMagnitude:0}},troops:seed===1?700:300,strategyPoints:100,status24:2,status25:2,status26:seed===2?16:0,followSlot:255,itemSlots:Array(13).fill(255),lastLearnedStrategyMarker:0,flags16:128,facing18:0,control17:3,priority20:255,entityControlClass:6,statsSource:{baseFields:{知力:80,武力:80,統率力:80},itemInstances:[]}};
}
export const board={width:10,height:10,terrain:Array(100).fill(7),weatherProfile:0,terrainDefense:Array(30).fill(10)};
export const itemPool=id=>Array.from({length:255},(_,slotId)=>({slotId,definitionId:slotId===id?id:255}));
export const emptyWarehouse=()=>Array(255).fill(0);
export const summarize=fn=>{try{return {value:fn()}}catch(e){return {error:e.name,message:e.message,rule:e.rule??null}}};
