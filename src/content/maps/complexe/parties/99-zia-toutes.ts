// Complexe, lot ALL-IA (docs/126 § 6, greg 2026-12-20): the four other AIs answer the phone too,
// each with her base personality in her own voice (Lab: ZIA tab, choose a face, « Quand le joueur
// écrit »). A minute into the level, Bleu and Roux tell the player they can be written to; on the
// phone (C), the names above the input choose who to write to. Rouge also takes a code: « rapport »;
// her answer reads her own affection (« Affection de Rouge »), raised by a « merci », lowered by an
// insult. Gris keeps her own words for what nothing fits.
import { commonKeywordsOf } from '../../../cast-keywords';
import type { ComplexePart } from '../commun';

export default {
  ziaKeywords: {
    entries: [
      { id: 'noir-rapport', words: ['rapport'], match: 'code', who: 'noir', text: 'Rapport reçu. Je le lis.', send: 'rouge-rapport' },
      ...commonKeywordsOf('noir'),
      ...commonKeywordsOf('bleu'),
      ...commonKeywordsOf('gris'),
      ...commonKeywordsOf('roux'),
    ],
    fallbacks: { gris: 'Mot inconnu. J’observe encore.' },
  },
  reactions: [
    { id: 'toutes-ecrire', label: 'Bleu et Roux : on peut leur écrire', group: 'ZIA', once: true, when: [{ on: 'level-starts' }],
      do: [{ do: 'wait', seconds: 60 },
        { do: 'zia', who: 'bleu', text: 'Tu peux m’écrire aussi : téléphone (C), choisis « Bleu » au-dessus du clavier.', mood: 'happy' },
        { do: 'wait', seconds: 4 },
        { do: 'zia', who: 'roux', text: 'Et moi ! Écris « merci » à tout le monde, pour voir qui t’aime le plus !', mood: 'mischief' }] },
    { id: 'toutes-rouge-rapport', label: 'Rouge lit le rapport selon son affection', group: 'ZIA', when: [{ on: 'message', message: 'rouge-rapport' }],
      do: [{ do: 'wait', seconds: 1.5 },
        { do: 'if', if: { mode: 'all', terms: [{ ziaAffection: 'at-least', value: 55, who: 'noir' }] },
          then: [{ do: 'zia', who: 'noir', text: 'Rapport impeccable. Je t’accorde une médaille. En carton.', mood: 'proud', affection: 5 }],
          else: [{ do: 'zia', who: 'noir', text: 'Rapport refusé. Commence par être poli, R-01.', mood: 'angry' }] }] },
  ],
} satisfies ComplexePart;
