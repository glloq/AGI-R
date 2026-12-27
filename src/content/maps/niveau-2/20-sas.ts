// Level 2, room 20: the airlock. R-01 wakes up in its capsule, ZIA confirms the provisional job.
import { piece, turnOn } from '../../demos/demo-kit';
import { paper, painted, poster, REPLAY, set, sign, wait, when, zia, zone, type NiveauPart } from '../niveau-1/commun';
import { mockDoor } from '../niveau-1/surfaces';
import { INK, NAVY, PAPER } from './commun';

export default {
  memories: [{ id: 'accueilli', label: 'Sas : ZIA a accueilli R-01', kind: 'flag', initial: false }],
  entities: ({ structure, put, add }) => {
    // Out of its box, R-01 stands up and raises its head by itself (greg, 2026-12-27).
    put('capsule', 'capsule-depart', 'Capsule R-01', [0.47, 2.9], { mechanism: { type: 'capsule', start: true, opening: 'facade', raiseHead: true } }, 1);
    put('kit:robot-lockers', 'armoire-sas', 'Armoire des stagiaires', [3.2, 0.36]);
    add(
      piece(structure, 'zia:video-conference-screen', 'ecran-zia-sas', 'Écran de ZIA', [3.86, 1.2], { position: [3.86, 1.2, 1.2], size: [0.12, 0.8, 1.2], zia: { tint: 'green', gaze: true, react: true } }, 3),
      sign('sas-titre', 'QUALIFICATION', [1.4, 2.35, 0.085], 'south', [2, 0.28], { background: NAVY }),
      paper('programme', 'PROGRAMME DU STAGIAIRE', ['04 · Acuité visuelle', '05 · Mémoire', '06 · Activité sportive', '', 'Durée : jusqu’à réussite.'], [1.4, 1.4, 0.085], 'south', [1.1, 1.4]),
      { ...painted('sol-trainee', 'TRAINEE', [1.95, 1.2], [1.7, 0.4], '#f2b632'), yaw: 3 },
      ...mockDoor('sas-arriere', 'human', 'RETOUR\nCONDAMNÉ', 'south', [1.9, 3.925]),
      poster('affiche-sas', 'agir-discipline', [3.35, 1.5, 3.915], 'north', [0.7, 0.7]),
      sign('sas-suite', '04 →', [3.915, 2.4, 2.9], 'west', [0.8, 0.22], { background: PAPER, color: INK }),
      zone('zone-accueil', 'Zone · devant la capsule', [2.6, 0.5, 2], [2.4, 1, 3.6]),
    );
  },
  reactions: [
    { id: 'accueil', label: 'Sas : ZIA confirme l’embauche, la porte s’ouvre', group: '20 Sas', once: true, when: [{ on: 'turns-on', entity: 'zone-accueil' }],
      do: [wait(0.8), when([REPLAY], [zia('Votre embauche provisoire est toujours provisoire. Il reste à revérifier votre aptitude.', 'neutral'), wait(1.5)],
        [zia('Votre embauche provisoire est confirmée. Il reste à vérifier votre aptitude à travailler.', 'neutral'), wait(4.5),
          zia('La visite comprend trois tests. Aucun ne concerne le travail.', 'neutral'), wait(2)]),
        set('accueilli', true), turnOn('plan-door-test-04'), { do: 'sound', cue: 'door-open' }] },
  ],
  routes: [{ id: 'ligne-sas', profile: 'floor-line', color: 'yellow', width: 0.1, arrows: 'forward', points: [[1.2, 2.9], [3.8, 2.9]] }],
} satisfies NiveauPart;
