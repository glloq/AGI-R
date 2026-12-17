// Complexe, ZIA's exchanges as dialogues (lot DG-4, docs/98, greg's answer 941): her welcome, her
// words in the hall and her photo of the red room are drawn in the ZIA tab as graphs of nodes;
// Automatiser keeps when they start (« Lancer le dialogue ») and what changes the level (the « oui »
// counted in a memory, her network cut by the speaker).
import { exchangeToDialogue } from '../../../dialogue-convert';
import type { Room } from '../../../room';
import type { ComplexePart } from '../commun';

const CONVERTED = ['zia-bonjour', 'zia-accueil', 'zia-rouge'] as const;

export default {
  finish: (room: Room) => CONVERTED.reduce((level, id) => exchangeToDialogue(level, id)?.room ?? level, room),
} satisfies ComplexePart;
