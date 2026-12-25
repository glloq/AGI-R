// Complexe, the ZIA tab by AI (lots ZUX, docs/126): every AI of the cast has at least one dialogue,
// so that choosing a face top left shows hers. When Rouge gets angry (she called Roux to order,
// parties/99-orchestrer-ia.ts), Bleu calms things down by a question; both answers join the same
// follow-up (the kind of branch ⧉ « Dupliquer » makes in one gesture). « Oui » hands over to Gris,
// who asks the player to type a clue; « Non » lets Rouge grumble. Bleu's graph has no places: it
// opens laid out by depth, readable at 85 %.
import type { Dialogue } from '../../../../src/content/dialogues';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

const BLEU: Dialogue = {
  id: 'bleu-apaise', label: 'Bleu apaise tout le monde', who: 'bleu',
  nodes: [
    { kind: 'start', id: 'depart', next: 'calme' },
    { kind: 'say', id: 'calme', channel: 'notify', text: 'Doucement, tout le monde. R-01, tu veux bien aider Gris ?', mood: 'concerned', next: 'aide' },
    { kind: 'choice', id: 'aide', text: 'Tu aides Gris à chercher ?', choices: [
      { label: 'Oui', next: 'merci', send: 'bleu-aide-oui' },
      { label: 'Non', next: 'tant-pis', send: 'bleu-aide-non' },
    ] },
    { kind: 'say', id: 'merci', channel: 'phone', text: 'Merci ! Gris va t’écrire.', mood: 'happy', next: 'souffle' },
    { kind: 'say', id: 'tant-pis', channel: 'phone', text: 'Tant pis. Rouge ne va pas aimer…', mood: 'concerned', next: 'souffle' },
    { kind: 'wait', id: 'souffle', seconds: 2, look: 'thinking', next: 'fin' },
    { kind: 'end', id: 'fin' },
  ],
};

const GRIS: Dialogue = {
  id: 'gris-piste', label: 'Gris cherche une piste', who: 'gris',
  nodes: [
    { kind: 'start', id: 'depart', next: 'question' },
    { kind: 'typed', id: 'question', text: 'Où as-tu vu une caisse vide ?', outs: [
      { label: 'salle rouge', words: ['rouge'], next: 'bravo', send: 'gris-piste-trouvee' },
    ], other: { next: 'loupe' } },
    { kind: 'say', id: 'bravo', channel: 'phone', text: 'Bien vu. Je préviens Roux.', mood: 'proud', next: 'fin' },
    { kind: 'face', id: 'loupe', face: 'suspicious', seconds: 3, next: 'fin' },
    { kind: 'end', id: 'fin' },
  ],
};

const ROUGE: Dialogue = {
  id: 'rouge-grogne', label: 'Rouge grogne', who: 'noir',
  nodes: [
    { kind: 'start', id: 'depart', next: 'grogne' },
    { kind: 'say', id: 'grogne', channel: 'speaker', text: 'Personne ne travaille ici. Noté dans le rapport.', mood: 'angry', next: 'fin' },
    { kind: 'end', id: 'fin' },
  ],
};

export default {
  dialogues: [BLEU, GRIS, ROUGE],
  reactions: [
    { id: 'zux-bleu-apaise', label: 'Bleu apaise après Rouge', group: 'IA', once: true,
      when: [{ on: 'mood-becomes', who: 'noir', mood: 'angry' }],
      do: [{ do: 'wait', seconds: 5 }, { do: 'dialogue', dialogue: 'bleu-apaise' }] },
    { id: 'zux-gris-piste', label: 'Gris cherche avec R-01', group: 'IA', once: true,
      when: [{ on: 'message', message: 'bleu-aide-oui' }],
      do: [{ do: 'wait', seconds: 2 }, { do: 'dialogue', dialogue: 'gris-piste' }] },
    { id: 'zux-rouge-grogne', label: 'Rouge grogne si R-01 refuse', group: 'IA', once: true,
      when: [{ on: 'message', message: 'bleu-aide-non' }],
      do: [{ do: 'wait', seconds: 1 }, { do: 'dialogue', dialogue: 'rouge-grogne' }] },
    { id: 'zux-roux-merci', label: 'Roux remercie Gris', group: 'IA', once: true,
      when: [{ on: 'message', message: 'gris-piste-trouvee' }],
      do: [{ do: 'wait', seconds: 2 }, { do: 'zia', who: 'roux', text: 'Merci, Gris ! Et merci R-01.', mood: 'happy' }] },
  ],
} satisfies ComplexePart;
