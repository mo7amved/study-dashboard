// Small text helpers.

/** Makes Arabic/English search forgiving: case, diacritics, alef/yaa/taa-marbuta variants. */
export function normalizeText(s) {
  return String(s ?? '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim()
}
