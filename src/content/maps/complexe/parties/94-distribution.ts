// Complexe, the cast of AIs (lot IA-1, docs/96): on ZIA's storey, each screen shows one of the five
// personalities. The green monitor stays ZIA's; the big screen is Bleu, the screen on
// its stand Roux, and two small monitors on her desk Rouge (id noir) and Gris.
// Lot IA-3: the others write too, in their own colours and moods (Rouge after ZIA's welcome,
// Roux once R-01 says yes to ZIA); their screens take their mood.
import { piece } from '../../../demos/demo-kit';
import { up, type ComplexePart } from '../commun';
import type { AiCastId } from '../../../ai-cast';
import type { Entity, Room } from '../../../room';
import type { Dialogue } from '../../../dialogues';

/** Screens already in the level and who they show now. */
const SHOWN: Readonly<Record<string, AiCastId>> = { 'zia-ecran-bleu': 'bleu', 'zia-ecran-ambre': 'roux' };

/** Lot DG-1 (docs/98): Roux's dialogue, started by Orchestrer after a « oui » to ZIA. */
const CHAT_ROUX: Dialogue = {
  id: 'chat-roux-caisse', label: 'Roux veut une caisse', who: 'roux',
  nodes: [
    { kind: 'start', id: 'depart', at: [0, 0], next: 'appel' },
    { kind: 'say', id: 'appel', at: [180, 0], channel: 'notify', text: 'Hé, R-01 ! Tu dis oui à tout le monde ?', next: 'reflechit' },
    { kind: 'wait', id: 'reflechit', at: [360, 0], seconds: 3, look: 'none', next: 'caisse' },
    { kind: 'choice', id: 'caisse', at: [540, 0], text: 'Tu m’apportes une caisse vide ?', choices: [
      { label: 'Oui', next: 'content', send: 'roux-caisse-oui' },
      { label: 'Non', next: 'vexe' },
    ] },
    { kind: 'mood', id: 'content', at: [720, -80], mood: 'happy', next: 'ou' },
    { kind: 'typed', id: 'ou', at: [900, -80], text: 'Écris-moi où tu l’as vue, cette caisse.', outs: [
      { label: 'salle rouge', words: ['rouge'], next: 'merci' },
    ], other: { next: 'pas-la' } },
    { kind: 'say', id: 'merci', at: [1080, -140], channel: 'phone', text: 'La salle rouge ! Je la note, merci.', next: 'fin' },
    { kind: 'say', id: 'pas-la', at: [1080, -20], channel: 'phone', text: 'Hmm, je n’y crois pas. Je reste sur mon écran.', next: 'fin' },
    { kind: 'mood', id: 'vexe', at: [720, 80], mood: 'sulky', next: 'boude' },
    { kind: 'face', id: 'boude', at: [900, 80], face: 'suspicious', seconds: 4, next: 'fin' },
    { kind: 'end', id: 'fin', at: [1260, 0] },
  ],
};

export default {
  entities: ({ structure, add }) => {
    for (const [id, label, x, who] of [['ia-ecran-chef', 'Écran de Rouge', 5.5, 'noir'], ['ia-ecran-chat-gris', 'Écran de Gris', 6.5, 'gris']] as const) {
      add(up(piece(structure, 'zia:monitor', id, label, [x, 0.5], { size: [0.4, 0.32, 0.18], zia: { tint: 'green', gaze: true, react: true, who } } as Partial<Entity>), 0.75));
    }
  },
  reactions: [
    { id: 'ia-chef-bonjour', label: 'Rouge se présente', group: 'IA', once: true, when: [{ on: 'level-starts' }],
      do: [{ do: 'wait', seconds: 16 }, { do: 'zia', who: 'noir', text: 'Ici Rouge. ZIA n’est pas seule dans cette station : nous sommes cinq, à l’étage.', mood: 'proud' }] },
    // Lot DG-1 (docs/98): Orchestrer only starts the dialogue; what Roux says is its graph below.
    { id: 'ia-roux-oui', label: 'Roux s’en mêle', group: 'IA', once: true, when: [{ on: 'message', message: 'zia-oui' }],
      do: [{ do: 'wait', seconds: 4 }, { do: 'dialogue', dialogue: 'chat-roux-caisse' }] },
    // What Roux's dialogue sends: Rouge has a word on it.
    { id: 'ia-chef-caisse', label: 'Rouge et la caisse de Roux', group: 'IA', once: true, when: [{ on: 'message', message: 'roux-caisse-oui' }],
      do: [{ do: 'wait', seconds: 6 }, { do: 'zia', who: 'noir', text: 'Une caisse pour Roux ? Pas pendant le service, R-01.', mood: 'concerned' }] },
  ],
  dialogues: [CHAT_ROUX],
  finish: (room: Room) => ({
    ...room,
    entities: room.entities.map(entity => SHOWN[entity.id] && entity.zia ? { ...entity, zia: { ...entity.zia, who: SHOWN[entity.id] } }
      // Lot IA-4: ZIA's own screen shows her digital eyes (the terminal keeps her round ones).
      : entity.id === 'zia-ecran-vert' && entity.zia ? { ...entity, zia: { ...entity.zia, eyes: 'digital' as const } } : entity),
  }),
} satisfies ComplexePart;
