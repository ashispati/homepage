// Small things with numbers, for the build and for the browser: nothing from Node here.
export const round = (n: number, places = 2) => Math.round(n * 10 ** places) / 10 ** places;
export const clamp = (n: number, low = 0, high = 1) => Math.min(high, Math.max(low, n));
export const number = (n: number) => n.toLocaleString('en-US');
export const plural = (n: number, word: string) => `${number(n)} ${word}${n === 1 ? '' : 's'}`;

/** A number from 0 to 1 that looks random, but is always the same for the same text. */
export function chance(text: string) {
  let n = 2166136261;
  for (const letter of text) n = Math.imul(n ^ letter.codePointAt(0)!, 16777619);
  n = Math.imul(n ^ (n >>> 15), 2246822507);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}
