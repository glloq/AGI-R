// Level 2, room 24: the results. The same office as the airlock, seen from the other end of the
// visit: three PASS, and the code of level 03, which greg has not chosen yet (LEVEL_3_CODE).
import { piece, turnOn } from '../../demos/demo-kit';
import { painted, poster, set, sign, wait, zia, type NiveauPart } from '../niveau-1/commun';
import { mockDoor } from '../niveau-1/surfaces';
import { box, INK, LEVEL_3_CODE, NAVY, PAPER, YELLOW } from './commun';

const RESULTS = ['04 · ACUITÉ VISUELLE', '05 · MÉMOIRE', '06 · APTITUDE SPORTIVE'] as const;

export default {
  memories: [{ id: 'level02-complete', label: 'Niveau 02 terminé', kind: 'flag', initial: false }],
  entities: ({ structure, put, add }) => {
    add(
      box('bilan-fond', 'Tableau de bilan', [0.095, 1.35, 26.5], [0.03, 1.5, 2.8], '#1d2730', { solid: false }),
      sign('bilan-titre', 'BILAN DU STAGIAIRE R-01', [0.115, 1.94, 26.5], 'east', [2.6, 0.24], { background: NAVY }),
      ...RESULTS.flatMap((text, k) => [
        sign(`bilan-ligne-${k + 1}`, text, [0.115, 1.62 - k * 0.27, 26.95], 'east', [1.7, 0.2], { background: PAPER, color: INK, align: 'left' }),
        sign(`bilan-pass-${k + 1}`, 'PASS', [0.115, 1.62 - k * 0.27, 25.6], 'east', [0.8, 0.2], { background: '#1e8a4c' }),
      ]),
      sign('code-niveau-3', `CODE NIVEAU 03 : ${LEVEL_3_CODE}`, [0.115, 0.8, 26.5], 'east', [2.6, 0.24], { background: YELLOW, color: INK }),
      piece(structure, 'zia:video-conference-screen', 'ecran-zia-bilan', 'Écran de ZIA', [4.86, 26.2], { position: [4.86, 1.3, 26.2], size: [0.12, 0.8, 1.2], zia: { tint: 'green', gaze: true, react: true } }, 3),
      { ...piece(structure, 'kit:screen-plane', 'ecran-scores', 'Écran de bilan', [4.9, 27.8], { position: [4.9, 1.3, 27.8], size: [1.2, 0.8, 0.03], screen: { show: 'scores' } }, 3) },
      { ...painted('sol-stagiaire', 'TRAINEE', [2.5, 26.4], [1.7, 0.4], YELLOW), yaw: 2 },
      poster('affiche-bilan-1', 'agir-qualite', [0.085, 1.5, 24.55], 'east', [0.7, 0.7]),
      poster('affiche-bilan-2', 'agir-z', [4, 1.6, 24.085], 'south', [0.7, 0.7]),
      ...mockDoor('bilan-archives', 'robot', 'ARCHIVES', 'east', [5, 25]),
      sign('sortie-titre', 'NIVEAU 03 →', [2.5, 2.42, 28.915], 'north', [1.5, 0.26], { background: NAVY }),
    );
    // Lower than the others: its middle has to be within reach of R-01, who opens it with E.
    add(box('sortie-imposte', 'Imposte de la porte', [2.5, 1.66, 28.88], [1.5, 0.92, 0.09], '#46505a'));
    put('exit', 'sortie', 'Porte du niveau 03', [2.5, 28.86], { model: 'blast-door', position: [2.5, 0.6, 28.86], size: [1.5, 1.2, 0.12], solid: true, mechanism: { type: 'exit', locked: true } });
    put('kit:robot-lockers', 'armoire-bilan', 'Armoire des employés', [0.75, 28.6], {}, 2);
    put('kit:control-console', 'terminal-bilan', 'Terminal des résultats', [4.3, 28.4], {}, 2);
  },
  reactions: [
    { id: 'bilan-debut', label: 'Résultats : ZIA conclut', group: '24 Résultats', once: true, when: [{ on: 'turns-on', entity: 'zone-bilan' }],
      do: [{ do: 'scores' }, wait(1), zia('Vous êtes désormais autorisé à recevoir des instructions légèrement moins élémentaires.', 'neutral'), wait(5),
        zia(LEVEL_3_CODE === 'À DÉFINIR' ? 'Le code du niveau 03 n’a pas encore été attribué. Le tableau l’affichera dès que quelqu’un l’aura choisi.' : 'Le code du niveau 03 est au tableau. Retenez-le : votre mémoire a été étendue pour cela.', 'neutral'),
        set('level02-complete', true), turnOn('sortie'), { do: 'sound', cue: 'unlock' }] },
  ],
  routes: [{ id: 'ligne-bilan', profile: 'floor-line', color: 'yellow', width: 0.1, arrows: 'forward', points: [[1.9, 24.4], [1.9, 28.3]] }],
} satisfies NiveauPart;
