// IDs in speech.ts use French spellings. Labels use IPA first.
export const syllables = [
  ['pa', 'p', 'a'], ['ta', 't', 'a'], ['ka', 'k', 'a'],
  ['sa', 's', 'a'], ['ʃa', 'ch', 'a'],
  ['pi', 'p', 'i'], ['py', 'p', 'u'], ['pu', 'p', 'ou'],
] as const;
export type Syllable = typeof syllables[number];

// Round upwards to the level's millisecond precision so the next block never cuts the tail.
export function syllableTiming(seconds: number) {
  return { delay: Math.ceil(seconds * 1000) / 1000, gain: .75 };
}
