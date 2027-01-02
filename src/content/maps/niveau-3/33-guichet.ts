// Level 3, room 33: CLERK in a very small room (greg, 2026-12-27), between two ducts. It opens C1 to
// the aeration first; once the network is back, C3, the way out. It points at the one it has just opened.
import { CLERK_GESTURES } from '../../clerk-gestures';
import { set, sign, wait, zia, type NiveauPart, type Step } from '../niveau-1/commun';
import { bleu, gate, HATCH, INK, lamp, lit, NAVY, PAPER, STEP } from './commun';

export const CLERK = 'clerk';
const GROUP = '33 Guichet';
/** It shows the duct, sends R-01 there, goes back to work. */
const shows = (text: string): Step[] => [
  { do: 'clerk', entity: CLERK, gesture: 'point', text }, wait(CLERK_GESTURES.point.seconds),
  { do: 'clerk', entity: CLERK, gesture: 'shoo', text: 'OUSTE' }, wait(CLERK_GESTURES.shoo.seconds),
  { do: 'clerk', entity: CLERK, gesture: 'type', text: 'OCCUPE', seconds: 60 },
] as Step[];

export default {
  memories: [
    { id: 'acces', label: 'CLERK a ouvert le conduit C1', kind: 'flag', initial: false },
    { id: 'niveau03-fini', label: 'Niveau 03 : CLERK a ouvert la sortie', kind: 'flag', initial: false },
  ],
  entities: ({ put, add }) => {
    put('clerk', CLERK, 'CLERK, guichet de nuit', [-6.8, -11.45], { mechanism: { type: 'clerk', range: 1.9, call: true, refusal: 'Guichet hors tension. Local transformateur : la porte d’à côté.', exits: [{ door: HATCH.out, when: 'depart' }] } });
    // The way out: its mat finishes the level, the duct seems to go on.
    put('exit', 'fin', 'Fin du niveau 03', [-4.9, -15.5], { model: undefined, position: [-4.9, 0.25, -15.5], size: [0.46, 0.5, 0.46], mechanism: { type: 'exit', locked: true, walk: true, note: 'La réponse n’est pas ici. Prenez de la hauteur et changez de point de vue dans le hangar.' } });
    put('block', 'fin-bout', 'Fond invisible du conduit', [-4.9, -19], { mesh: { hidden: true }, solid: true, size: [0.7, 0.5, 0.2], position: [-4.9, 0.25, -19] });
    add(
      gate('au-guichet', 'Réseau rétabli et R-01 au guichet', { type: 'and' }), gate('depart', 'Départ accordé', { type: 'latch', initial: false }),
      lamp('guichet-lux', 'Lampe du guichet', [-6.8, 2.45, -9.6], [1.3, 2.4], '#ffd9a0'),
      lit('plaque-c1', 'C1 · AÉRATION', [-8.47, 0.56, -9.8], 'east', [0.62, 0.16], STEP.clerk, '#10202c'),
      lit('plaque-c3', 'C3 · SORTIE', [-4.9, 0.56, -10.47], 'south', [0.62, 0.16], STEP.out, '#10202c'),
      sign('guichet-nom', 'GUICHET DE NUIT\n1 AGENT · 0 FILE D’ATTENTE', [-8.3, 2.05, -8.085], 'north', [1.5, 0.4], { background: NAVY }),
      sign('guichet-regle', 'UN DOSSIER VIDE\nEST UN DOSSIER PROPRE', [-4.485, 1.7, -8.75], 'west', [1.1, 0.34], { background: PAPER, color: INK }),
    );
    put('kit:floor-nightlight', 'veilleuse-guichet', 'Veilleuse', [-9.1, -8.4], {}, 1);
    put('kit:plant-cactus', 'cactus', 'Cactus de CLERK (arrosé par formulaire)', [-4.75, -8.4]);
  },
  links: [
    { from: 'secteur', to: CLERK, input: 'in' }, { from: CLERK, to: HATCH.air, input: 'in' }, { from: CLERK, to: HATCH.out, input: 'in' }, { from: HATCH.out, to: 'fin', input: 'in' },
    { from: 'armoire-feeder-2', to: 'guichet-lux', input: 'in' },
    { from: 'reseau', to: 'au-guichet', input: 'a' }, { from: 'zone-guichet', to: 'au-guichet', input: 'b' }, { from: 'au-guichet', to: 'depart', input: 'set' },
  ],
  reactions: [
    { id: 'c1-ouvert', label: 'CLERK tamponne : le conduit C1 s’ouvre', group: GROUP, once: true, when: [{ on: 'turns-on', entity: HATCH.air }],
      do: [{ do: 'sound', cue: 'insert' }, set('acces', true), wait(0.6), ...shows('CONDUIT C1')] },
    { id: 'c1-dit', label: 'ZIA et Bleu envoient R-01 à l’aération', group: GROUP, once: true, when: [{ on: 'turns-on', entity: HATCH.air }],
      do: [wait(1.4), zia('Conduit C1 ouvert. CLERK a vérifié votre dossier : il est vide, donc sans tache.', 'proud'), wait(5.5),
        bleu('C1 mène à l’aération. Les serveurs ne démarrent pas sans air. Moi non plus, mais personne ne demande.', 'neutral')] },
    { id: 'c3-ouvert', label: 'Réseau rétabli, R-01 revient : CLERK ouvre et montre la sortie', group: GROUP, once: true, when: [{ on: 'turns-on', entity: HATCH.out }],
      do: [{ do: 'sound', cue: 'unlock' }, set('niveau03-fini', true), wait(0.6), ...shows('SORTIE C3')] },
    { id: 'c3-dit', label: 'Bleu dit au revoir', group: GROUP, once: true, when: [{ on: 'turns-on', entity: HATCH.out }],
      do: [wait(1.6), bleu('Sortie par C3, à droite de CLERK. Et si vous n’avez rien vu depuis le conduit rouge, vous avez bien regardé, mais pas du bon endroit.', 'mischief')] },
  ],
  routes: [
    { id: 'sol-3', profile: 'floor-line', color: 'orange', style: 'dashed', arrows: 'forward', width: 0.1, points: [[-6.8, -8.8], [-6.8, -9.8], [-8.3, -9.8]] },
    { id: 'sol-7', profile: 'floor-line', color: 'white', style: 'dashed', arrows: 'forward', width: 0.1, points: [[-6.5, -8.8], [-4.9, -8.8], [-4.9, -10.3]] },
  ],
} satisfies NiveauPart;
