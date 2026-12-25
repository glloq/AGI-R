// Complexe, typical replies in the voice of each AI (lot IA-5, docs/96): « ZIA écrit » names a
// meaning (bonjour, bavardage) and who speaks; Gris and Bleu say it their way
// (content/cast-lines.ts), not with ZIA's words.
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export default {
  reactions: [
    { id: 'ia-voix-propres', label: 'Les autres IA saluent à leur façon', group: 'IA', once: true, when: [{ on: 'level-starts' }],
      do: [
        { do: 'wait', seconds: 26 }, { do: 'zia', who: 'gris', say: 'hello' },
        { do: 'wait', seconds: 5 }, { do: 'zia', who: 'bleu', say: 'chat' },
      ] },
  ],
} satisfies ComplexePart;
