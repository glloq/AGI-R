const glyphs = {
  '4': ['10010', '10010', '10010', '11111', '00010', '00010', '00010'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
} as const;

export const CIPHER_WIDTH = 20;
export const CIPHER_HEIGHT = 28;
const pairs = [0b0011, 0b0101, 0b1001, 0b0110, 0b1010, 0b1100];

export function cipherShare(code: string, glyph?: keyof typeof glyphs) {
  let state = 2166136261;
  for (const character of code) state = Math.imul(state ^ character.charCodeAt(0), 16777619);
  return Array.from({ length: CIPHER_WIDTH * CIPHER_HEIGHT }, (_, index) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const pair = pairs[state % pairs.length]!;
    const y = Math.floor(index / CIPHER_WIDTH);
    const x = index % CIPHER_WIDTH;
    const ink = glyph && glyphs[glyph][Math.floor(y / 4)]?.[Math.floor(x / 4)] === '1';
    return ink ? pair ^ 0b1111 : pair;
  });
}
