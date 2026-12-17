// Complexe, the cast of AIs (lot IA-1, docs/96): on ZIA's storey, each screen shows one of the five
// personalities. The green monitor stays ZIA's; the big screen is Maintenance (bleu), the screen on
// its stand the red cat (roux), and two small monitors on her desk the Chef (noir) and the grey cat.
// Lot IA-3: the others write too, in their own colours and moods (the Chef after ZIA's welcome, the
// red cat once R-01 says yes to ZIA); their screens take their mood.
import { piece } from '../../../demos/demo-kit';
import { up, type ComplexePart } from '../commun';
import type { AiCastId } from '../../../ai-cast';
import type { Entity, Room } from '../../../room';
import type { Dialogue } from '../../../dialogues';

/** Screens already in the level and who they show now. */
const SHOWN: Readonly<Record<string, AiCastId>> = { 'zia-ecran-bleu': 'bleu', 'zia-ecran-ambre': 'roux' };

/** Lot DG-1 (docs/98): the red cat's dialogue, started by Automatiser after a « oui » to ZIA. */
const CHAT_ROUX: Dialogue = {
  id: 'chat-roux-caisse', label: 'Le Chat roux veut une caisse', who: 'roux',
  nodes: [
    { kind: 'start', id: 'depart', at: [0, 0], next: 'miaou' },
    { kind: 'say', id: 'miaou', at: [180, 0], channel: 'notify', text: 'Miaou. Tu dis oui à tout le monde ?', next: 'reflechit' },
    { kind: 'wait', id: 'reflechit', at: [360, 0], seconds: 3, look: 'none', next: 'caisse' },
    { kind: 'choice', id: 'caisse', at: [540, 0], text: 'Tu m’apportes une caisse vide ?', choices: [
      { label: 'Oui', next: 'content', send: 'roux-caisse-oui' },
      { label: 'Non', next: 'vexe' },
    ] },
    { kind: 'mood', id: 'content', at: [720, -80], mood: 'happy', next: 'ou' },
    { kind: 'typed', id: 'ou', at: [900, -80], text: 'Écris-moi où tu l’as vue, cette caisse.', outs: [
      { label: 'salle rouge', words: ['rouge'], next: 'merci' },
    ], other: { next: 'pas-la' } },
    { kind: 'say', id: 'merci', at: [1080, -140], channel: 'phone', text: 'La salle rouge ! J’y cours. Ronron.', next: 'fin' },
    { kind: 'say', id: 'pas-la', at: [1080, -20], channel: 'phone', text: 'Hmm, je n’y crois pas. Je reste sur mon écran.', next: 'fin' },
    { kind: 'mood', id: 'vexe', at: [720, 80], mood: 'sulky', next: 'boude' },
    { kind: 'face', id: 'boude', at: [900, 80], face: 'suspicious', seconds: 4, next: 'fin' },
    { kind: 'end', id: 'fin', at: [1260, 0] },
  ],
};

export default {
  entities: ({ structure, add }) => {
    for (const [id, label, x, who] of [['ia-ecran-chef', 'Écran du Chef (noir)', 5.5, 'noir'], ['ia-ecran-chat-gris', 'Écran du Chat gris', 6.5, 'gris']] as const) {
      add(up(piece(structure, 'zia:monitor', id, label, [x, 0.5], { size: [0.4, 0.32, 0.18], zia: { tint: 'green', gaze: true, react: true, who } } as Partial<Entity>), 0.75));
    }
  },
  reactions: [
    { id: 'ia-chef-bonjour', label: 'Le Chef se présente', group: 'IA', once: true, when: [{ on: 'level-starts' }],
      do: [{ do: 'wait', seconds: 16 }, { do: 'zia', who: 'noir', text: 'Ici le Chef. ZIA n’est pas seule dans cette station : nous sommes cinq, à l’étage.', mood: 'proud' }] },
    // Lot DG-1 (docs/98): Automatiser only starts the dialogue; what the cat says is its graph below.
    { id: 'ia-roux-oui', label: 'Le Chat roux s’en mêle', group: 'IA', once: true, when: [{ on: 'message', message: 'zia-oui' }],
      do: [{ do: 'wait', seconds: 4 }, { do: 'dialogue', dialogue: 'chat-roux-caisse' }] },
    // What the red cat's dialogue sends: the Chef has his word on it.
    { id: 'ia-chef-caisse', label: 'Le Chef et la caisse du chat', group: 'IA', once: true, when: [{ on: 'message', message: 'roux-caisse-oui' }],
      do: [{ do: 'wait', seconds: 6 }, { do: 'zia', who: 'noir', text: 'Une caisse pour le chat ? Pas pendant le service, R-01.', mood: 'concerned' }] },
  ],
  dialogues: [CHAT_ROUX],
  finish: (room: Room) => ({
    ...room,
    entities: room.entities.map(entity => SHOWN[entity.id] && entity.zia ? { ...entity, zia: { ...entity.zia, who: SHOWN[entity.id] } }
      // Lot IA-4: ZIA's own screen shows her digital eyes (the terminal keeps her round ones).
      : entity.id === 'zia-ecran-vert' && entity.zia ? { ...entity, zia: { ...entity.zia, eyes: 'digital' as const } } : entity),
  }),
} satisfies ComplexePart;
