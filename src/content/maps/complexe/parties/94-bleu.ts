// Complexe, Bleu, the only other AI of the map with ZIA (greg 2026-12-24, docs/178): ZIA speaks by the
// speakers (`settings.voices.zia.speaker` in complexe.ts, here and upstairs), Bleu
// writes in her notification and on the phone (C). She introduces herself, answers what the player writes
// to her, and after a « oui » to ZIA asks for a hand with the controls of the west wall.
import { piece } from '../../../demos/demo-kit';
import type { Dialogue } from '../../../dialogues';
import type { ComplexePart } from '../commun';

const SERVICE: Dialogue = {
  id: 'bleu-service', label: 'Bleu demande un coup de main', who: 'bleu',
  nodes: [
    { kind: 'start', id: 'depart', next: 'demande' },
    // REPLIQUES-3 (docs/192): without an answer, she asks again.
    { kind: 'choice', id: 'demande', text: 'Tu m’aides à vérifier les commandes de l’accueil ?', choices: [
      { label: 'Oui', next: 'merci' }, { label: 'Non', next: 'tant-pis' },
    ], nudge: { after: 20, times: 2 } },
    { kind: 'say', id: 'merci', channel: 'notify', text: 'Merci ! Essaie le levier et la manivelle, au mur ouest.', mood: 'happy', next: 'fin' },
    { kind: 'say', id: 'tant-pis', channel: 'notify', text: 'Tant pis, je les vérifierai plus tard.', mood: 'concerned', next: 'fin' },
    { kind: 'end', id: 'fin' },
  ],
};

export default {
  entities: ({ structure, add }) => {
    // ZIA's voice in the hall and the red room, high on a wall. None in the dark room: no network, no
    // speaker, her words wait there (Z-4).
    for (const [id, label, x, z, yaw] of [
      ['zia-haut-parleur-accueil', 'Haut-parleur de ZIA (accueil)', 5.2, 6.82, 2],
      ['zia-haut-parleur-rouge', 'Haut-parleur de ZIA (salle rouge)', 11.9, 3.32, 2],
    ] as const) add(piece(structure, 'speaker', id, label, [x, z], {
      position: [x, 1.7, z], soundReach: 12, mechanism: { type: 'speaker', message: 'Ici ZIA. Je te parle d’ici.', tones: '', seconds: 3,
        // docs/213: heard in its whole room, and hers alone.
        ai: { reach: 12, who: ['zia'] } },
    }, yaw));
  },
  ziaKeywords: { entries: [], talk: { bleu: {} } },
  dialogues: [SERVICE],
  reactions: [
    { id: 'bleu-bonjour', label: 'Bleu se présente', group: 'IA', once: true, when: [{ on: 'level-starts' }],
      do: [{ do: 'wait', seconds: 22 }, { do: 'zia', who: 'bleu', text: 'Ici Bleu, à la maintenance. ZIA parle dans les haut-parleurs, moi j’écris.', mood: 'happy' },
        { do: 'wait', seconds: 38 }, { do: 'zia', who: 'bleu', text: 'Tu peux m’écrire aussi : téléphone (C), puis ma conversation, « Bleu ». Demande-moi une devinette, tiens.', mood: 'happy' }] },
    { id: 'bleu-service', label: 'Bleu demande un coup de main', group: 'IA', once: true, when: [{ on: 'message', message: 'zia-oui' }],
      do: [{ do: 'wait', seconds: 6 }, { do: 'dialogue', dialogue: 'bleu-service' }] },
  ],
} satisfies ComplexePart;
