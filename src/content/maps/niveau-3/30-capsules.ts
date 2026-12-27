// Level 3, room 30: the capsules. Five crates for a night shift, one trainee gets out.
import { piece } from '../../demos/demo-kit';
import { poster, REPLAY, set, sign, wait, when, zia, zone, type NiveauPart } from '../niveau-1/commun';
import { mockDoor } from '../niveau-1/surfaces';
import type { Entity } from '../../room';
import { bleu, box, INK, lit, STEP, YELLOW } from './commun';

/** Crates of the colleagues, at the size of the capsule of R-01; the last one never opened. */
const EMPTY = [-3, -1.5, 1.5] as const, CRATE = [0.57, 0.48, 0.6] as const, Z = 12.7;
/** Open at the front, its lid flat on the floor: one object of six boxes. */
function emptyCrate(k: number, x: number): Entity {
  const [w, h, d] = CRATE, lid = 0.54, depth = d + lid, t = 0.04;
  const part = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
    ({ min: [x0 / w, y0 / h, z0 / depth], max: [x1 / w, y1 / h, z1 / depth] });
  return {
    ...box(`caisse-${k + 1}`, `Capsule vide ${k + 1}`, [x, h / 2, Z - lid / 2], [w, h, depth], '#d8d2bf'), solid: true,
    colliders: [
      part(0, w, 0, t, lid, depth), part(0, w, h - t, h, lid, depth), part(0, t, t, h - t, lid, depth), part(w - t, w, t, h - t, lid, depth),
      part(t, w - t, t, h - t, depth - t, depth), part(0.01, w - 0.01, 0, 0.024, 0, lid),
    ],
  } as unknown as Entity;
}

export default {
  memories: [{ id: 'accueilli', label: 'Capsules : ZIA a présenté la relève', kind: 'flag', initial: false }],
  entities: ({ structure, put, add }) => {
    // Out of its box, R-01 stands up and raises its head by itself (greg, 2026-12-27).
    put('capsule', 'stagiaire', 'Capsule de R-01', [0, Z], { mechanism: { type: 'capsule', start: true, opening: 'facade', raiseHead: true } }, 2);
    put('kit:capsule-crate', 'reserve', 'Capsule de réserve (jamais réveillée)', [3, Z], {}, 2);
    put('kit:time-clock', 'pointeuse', 'Pointeuse', [-1.2, 8.17], { position: [-1.2, 1.25, 8.17] });
    put('kit:timecard-rack', 'fiches-pointage', 'Fiches de pointage', [-1.75, 8.11], { position: [-1.75, 1.25, 8.11] });
    put('kit:robot-lockers', 'vestiaire', 'Vestiaire de l’équipe', [-4.62, 10.4], {}, 1);
    put('kit:stacked-boxes', 'cartons-releve', 'Cartons de la relève', [4.5, 9]);
    add(
      ...EMPTY.map((x, k) => emptyCrate(k, x)),
      ...[...EMPTY, 3].map((x, k) => sign(`equipier-${k + 1}`, k === 3 ? 'EN RÉSERVE' : `ÉQUIPIER ${k + 1}\nARRÊT DE TRAVAIL`, [x, 0.82, 13.915], 'north', [0.9, 0.22], { background: k === 3 ? '#4d5a63' : '#8d3b32' })),
      sign('equipier-r01', 'R-01\nREMPLAÇANT', [0, 0.82, 13.915], 'north', [0.9, 0.22], { background: '#1e8a4c' }),
      sign('releve', 'RELÈVE DE NUIT', [0, 1.75, 13.915], 'north', [3.4, 0.42], { background: '#1f3a52' }),
      sign('effectif', 'ÉQUIPE DE NUIT : 5\nPRÉSENTS : 1 (STAGIAIRE)', [2.75, 1.55, 8.085], 'south', [2, 0.44], { background: YELLOW, color: INK }),
      piece(structure, 'kit:monitor', 'zia-green', 'Écran de ZIA', [-1.42, 10.45], { position: [-1.42, 0.75, 10.45], size: [1.12, 0.84, 0.32], zia: { tint: 'green', gaze: true, react: true } }),
      lit('message-green', 'R-01, SUIVEZ LE BLEU', [-1.42, 0.2, 10.64], 'south', [1.34, 0.3], '#a6ff9a'),
      piece(structure, 'kit:monitor', 'zia-blue', 'Écran de Bleu', [1.42, 8.35], { position: [1.42, 0.75, 8.35], size: [1.12, 0.84, 0.32], zia: { tint: 'blue', gaze: true, react: true, who: 'bleu' } }),
      lit('message-blue', 'HANGAR HORS TENSION\nLIGNE BLEUE : TRANSFORMATEUR', [1.42, 0.2, 8.54], 'south', [1.34, 0.3], STEP.power),
      ...mockDoor('jour', 'human', 'ÉQUIPE DE JOUR\n(partie)', 'east', [4.925, 11]),
      // R-01 already stands in the room at the start: this one is crossed once out of the box.
      zone('zone-releve', 'Zone · R-01 est sorti de sa capsule', [0, 0.5, 10.4], [3, 1, 2.6]),
      poster('affiche-capsules', 'agir-vite', [-4.915, 1.7, 12.4], 'east'),
    );
  },
  reactions: [
    { id: 'accueil', label: 'Capsules : ZIA présente la relève', group: '30 Capsules', once: true, when: [{ on: 'turns-on', entity: 'zone-releve' }],
      do: [wait(1.2), when([REPLAY], [zia('Vous revoilà de nuit. Le hangar, lui, est toujours éteint.', 'neutral')],
        [zia('Bonsoir, stagiaire. L’équipe de nuit compte cinq robots. Quatre sont en arrêt. Félicitations.', 'neutral'), wait(5),
          zia('Le hangar est hors tension. Suivez la ligne bleue jusqu’au transformateur. Votre lampe est fournie.', 'neutral')]),
        set('accueilli', true)] },
    // Once the network is back, Bleu knows who did it.
    { id: 'bleu-reveil', label: 'Bleu se réveille quand le courant revient', group: '31 Hangar', once: true, when: [{ on: 'turns-on', entity: 'secteur' }],
      do: [{ do: 'sound', cue: 'thud' }, wait(1), bleu('Qui a rallumé ? Ah. Un remplaçant. Je suis Bleu, la technique. La nuit, il n’y a que moi. Et le bruit.', 'sleepy'), wait(6),
        bleu('Ligne orange. Enclenchez la commande T, puis présentez-vous à CLERK. Sans formation, il ne vous ouvre rien.', 'neutral')] },
  ],
} satisfies NiveauPart;
