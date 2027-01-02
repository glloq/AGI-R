import type { Music } from '../../music';

/**
 * « Bascule entraînante » (greg, branch MidiCompoCouche) for the climb of test 2: the piano alone from the door on
 * (greg, 2027-01-02), then one more track at each of the first three landings (docs/243). Ordered and balanced so that each entrance is clearly heard.
 */
export const MONTEE: Music = {
  title: 'Bascule entraînante', tempo: 135, beats: 48, bar: 3, echo: 0.2, loop: true, follow: 'paliers-atteints',
  tracks: [
    { name: 'Piano', instrument: 'piano', gain: 1.3, notes: 'Am0PwoyuwlPuwlUuwmyWYnzuwmxWYpUPwnyuwmvWYlRWYo0uwmSPwkvuwlUPwmyWYozuwnxWYm0uwlSWYpTn_JmUuwkyWYozuwnxWYk0uwmSPwkvuwo1PwnzuwmxuwmVuwnzWYkVuwmSWYlVPwnzuwpRuwm1uwozWYlVuwmyWYpVuwmzWYlVuwmyWYlVPwpTuwnxWYlSWYmUuwoyPwnvWYkxWYlUuwmyWYozuwkxW' },
    { name: 'Percussions', instrument: 'batterie', gain: 1.5, from: 1, notes: 'ASVGYVJGYmLGMVHGMSzGSmIGGVKGYmtGYSVGYVJGYmLGMVHGMSzGYVKGMSMGMmtGYSVGYVJGYmLGMVHGMSzGSmIGGVKGYmtGYSVGYVJGYmLGMVHGMSzGYVKGAmRGMSMGMmtGMmuGMSVGYVJGYmLGMVHGMSzGSmIGGVKGYmtGYSVGYVJGYmLGMVHGMSzGYVKGMSMGMmtGYSVGYVJGYmLGMVHGMSzGSmIGGVKGYmtGYSVGYVJGMmQGMmLGMVHGAmxGMSzGYVKGAmRGMSMGMmtGMmuGMSVGYVJGYmLGMVHGMSzGSmIGGVKGYmtGYSVGYVJGYmLGMVHGMSzGYVKGMSMGMmtGYSVGYVJGYmLGMVHGMSzGSmIGGVKGYmtGYSVGYVJGYmLGMVHGMSzGYVKGAmRGMSMGMmtGMmuGMSVGYVJGYmLGMVHGMSzGSmIGGVKGYmtGYSVGYVJGYmLGMVHGMSzGYVKGMSMGMmtGYSVGYVJGYmLGMVHGMSzGSmIGGVKGYmtGYSVGYVJGMmQGMmLGMVHGAmxGMSzGYVKGAmRGMSMGMmtGMmuG' },
    { name: 'Violoncelle', instrument: 'violoncelle', gain: 1.5, from: 2, notes: 'AZUuwayWYczuwbxWYa0uwZSWYXTn_JV0uwZSWYdTuwcxWYW0uwaSWYWzn_JZUuwayWYczuwbxWYdUuwayWYZTn_Jb0uwayWYZTuwdRWYc0uwWyWYYzn_Ja1uwczWYYVuwcyWYYVuwaTWYb1n_JV1uwdTWYZVuwayWYZVuwWzWYa1n_JXVuwZTWYa1uwZSWYV1uwZTWYb1uwayWYW0uwaSWYWzuwYxWYZU_H_JWzuwYxW' },
    { name: 'Clarinette', instrument: 'clarinette-basse', gain: 1.1, from: 3, notes: 'Ai0_H_JgzWYgPWYfRWYjUuwiyWYjTuwfRWYh0_H_JfTWYjPuwgUuweyWYizn_Jg0_H_JizWYfPWYgRWYfUuwgyWYjTuwixWYgUPwhyuwevuwi0_A_hhvWYixWYeV_H_Jg1WYixWYeSWYh1uwgTWYeVn_JjV_H_Ji1WYhxuwi1uwgzWYfVn_Jg1_A_hfRWYjSWYh1uwjTWYh1uwfSWYi0uwhyWYgTuwexWYg0_H_JgTWYfPu' },
  ],
};
