export const maxClearMask = 1023;
export const maxJournalLimit = 128;
export function maxPreviewMask(entries) {
  if (entries === undefined) return 0;
  if (!Array.isArray(entries) || !entries.length || entries.length > maxJournalLimit)
    throw new RangeError('Invalid Max journal');
  let mask = 0;
  for (const entry of entries) {
    if (!entry || Object.keys(entry).sort().join(',') !== 'receipt,selected,stage' ||
        !Number.isInteger(entry.stage) || entry.stage < 0 || entry.stage > 9 ||
        !Array.isArray(entry.selected) || !entry.receipt ||
        entry.receipt.contextId !== '6:0:' + entry.stage || entry.receipt.returnCode !== 7)
      throw new RangeError('Invalid Max victory');
    mask |= 1 << entry.stage;
  }
  return mask;
}
