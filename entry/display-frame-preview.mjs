import {recordTextChecksum} from './local-record-codec.mjs';
const framePrefix='KONGMING-DISPLAY-STATS/1\n';
export function readFrame(text, channel) {
  const huaNativeLabels = ['KONGMING-HUASHAN-PRELUDE-MANUAL/1\n','KONGMING-HUASHAN-POST-MANUAL/1\n','KONGMING-HUASHAN-PRE-COUNCIL-MANUAL/1\n','KONGMING-HUASHAN-POST-COUNCIL-MANUAL/1\n'];
  const scopedHuaPrelude = channel === 'manual' &&
    text.startsWith('KONGMING-DISPLAY-STATS/1 ') &&
    huaNativeLabels.some(label=>text.slice(0, 320).includes(label));
  const prefix = scopedHuaPrelude ? 'KONGMING-DISPLAY-STATS/1 ' : framePrefix;
  if (!text.startsWith(prefix)) return {body: text, turns: null};
  const lengthTag = /^[1-9][0-9]{0,2}\n/.exec(text.slice(prefix.length, prefix.length + 4));
  if (!lengthTag) return null;
  const length = Number(lengthTag[0].trim());
  const start = prefix.length + lengthTag[0].length;
  if (length > 512 || start + length > text.length) return null;
  const headerText = text.slice(start, start + length);
  const header = JSON.parse(headerText);
  if (!header || header.channel !== channel || ![1, 2].includes(header.version) ||
      typeof header.checksum !== 'string' || !/^[0-9a-f]{8}$/.test(header.checksum)) return null;
  const body = text.slice(start + length);
  if(scopedHuaPrelude && !['KONGMING-HUASHAN-PRELUDE-MANUAL/1\n','KONGMING-HUASHAN-POST-MANUAL/1\n','KONGMING-HUASHAN-PRE-COUNCIL-MANUAL/1\n','KONGMING-HUASHAN-POST-COUNCIL-MANUAL/1\n'].some(label=>body.startsWith(label))) return null;
  const {checksum, ...fields} = header;
  if (JSON.stringify(header) !== headerText || header.innerCodeUnits !== body.length ||
      checksum !== recordTextChecksum(prefix + JSON.stringify(fields) + '\n' + body)) return null;
  const turns = header.totalTurns ?? header.turns;
  if (turns !== null && (!Number.isInteger(turns) || turns < 0 || turns > 0xffffffff)) return null;
  if(Object.hasOwn(header,"freeWins") && (!Number.isInteger(header.freeWins)||header.freeWins<1||header.freeWins>511))return null;
  return {body, turns, nativeTurns: header.turns, freeWins:header.freeWins??0, runCycle: header.version === 2 && Number.isSafeInteger(header.runCycle) && header.runCycle >= 2 ? header.runCycle : 1};
}

