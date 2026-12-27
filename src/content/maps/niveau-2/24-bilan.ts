// Level 2, room 24: the results. The same office as the airlock, seen from the other end of the
// visit: three PASS, then CLERK (docs/197; greg, 2026-12-26), busy, who takes its time, stamps the
// file and opens the hatch of its duct. Going in ends the level and shows the way into level 03,
// which greg has not chosen yet (LEVEL_3_CODE).
import { piece } from '../../demos/demo-kit';
import { painted, poster, set, sign, wait, zia, type NiveauPart } from '../niveau-1/commun';
import { clerkWayOut } from '../clerk-way-out';
import { mockDoor } from '../niveau-1/surfaces';
import { box, INK, LEVEL_3_CODE, NAVY, PAPER, WAY_OUT_DUCT, YELLOW } from './commun';

const RESULTS = ['04 · ACUITÉ VISUELLE', '05 · MÉMOIRE', '06 · APTITUDE SPORTIVE'] as const;

export const CLERK = 'clerk-transit', HATCH = `plan-duct-${WAY_OUT_DUCT}-hatch-1`;
/** The same ending as level 1 (greg, 2026-12-26). */
const wayOut = clerkWayOut({
  clerk: CLERK, at: [1.55, 28.95], turns: 2, view: 'vue-clerk', duct: WAY_OUT_DUCT, exit: [4.1, 31.9], stop: { at: [4.1, 32.6], size: [0.7, 0.06] }, label: 'Conduit vers le niveau 03', group: '24 Résultats',
  note: 'Pour passer au niveau 03 :', answer: LEVEL_3_CODE,
});

export default {
  cameras: [{ id: 'vue-clerk', label: 'CLERK montre la trappe', position: [2.4, 1.9, 26.4], target: [2.8, 0.75, 29.4], fov: 58 }],
  memories: [{ id: 'level02-complete', label: 'Niveau 02 terminé', kind: 'flag', initial: false }],
  entities: ({ structure, put, add }) => {
    add(
      box('bilan-fond', 'Tableau de bilan', [0.095, 1.35, 26.5], [0.03, 1.5, 2.8], '#1d2730', { solid: false }),
      sign('bilan-titre', 'BILAN DU STAGIAIRE R-01', [0.115, 1.94, 26.5], 'east', [2.6, 0.24], { background: NAVY }),
      ...RESULTS.flatMap((text, k) => [
        sign(`bilan-ligne-${k + 1}`, text, [0.115, 1.62 - k * 0.27, 26.95], 'east', [1.7, 0.2], { background: PAPER, color: INK, align: 'left' }),
        sign(`bilan-pass-${k + 1}`, 'PASS', [0.115, 1.62 - k * 0.27, 25.6], 'east', [0.8, 0.2], { background: '#1e8a4c' }),
      ]),
      sign('code-niveau-3', 'CODE NIVEAU 03 : VOIR CLERK', [0.115, 0.8, 26.5], 'east', [2.6, 0.24], { background: YELLOW, color: INK }),
      piece(structure, 'zia:video-conference-screen', 'ecran-zia-bilan', 'Écran de ZIA', [4.86, 26.2], { position: [4.86, 1.3, 26.2], size: [0.12, 0.8, 1.2], zia: { tint: 'green', gaze: true, react: true } }, 3),
      { ...piece(structure, 'kit:screen-plane', 'ecran-scores', 'Écran de bilan', [4.9, 27.8], { position: [4.9, 1.35, 27.8], size: [0.03, 0.8, 1.42], screen: { show: 'scores' } }, 3) },
      { ...painted('sol-stagiaire', 'TRAINEE', [2.5, 26.4], [1.7, 0.4], YELLOW), yaw: 2 },
      poster('affiche-bilan-1', 'agir-qualite', [0.085, 1.5, 24.55], 'east', [0.7, 0.7]),
      poster('affiche-bilan-2', 'agir-z', [4, 1.6, 24.085], 'south', [0.7, 0.7]),
      ...mockDoor('bilan-archives', 'robot', 'ARCHIVES', 'east', [4.925, 25]),
      sign('sortie-titre', 'TRANSIT', [4.1, 0.95, 29.915], 'north', [1, 0.24], { background: NAVY }),
    );
    wayOut.entities({ put });
  },
  reactions: [
    { id: 'bilan-debut', label: 'Résultats : ZIA conclut', group: '24 Résultats', once: true, when: [{ on: 'turns-on', entity: 'zone-bilan' }],
      do: [{ do: 'scores' }, wait(1), zia('Vous êtes désormais autorisé à recevoir des instructions légèrement moins élémentaires.', 'neutral'), wait(5),
        zia(LEVEL_3_CODE === 'À DÉFINIR' ? 'Le code du niveau 03 n’a pas encore été attribué. Présentez-vous quand même au guichet. CLERK est occupé.' : 'Présentez-vous au guichet pour le code du niveau 03. CLERK est occupé.', 'neutral'),
        set('level02-complete', true)] },
    ...wayOut.reactions,
  ],
  links: wayOut.links,
  routes: [{ id: 'ligne-bilan', profile: 'floor-line', color: 'yellow', width: 0.1, arrows: 'forward', points: [[2.5, 24.4], [2.2, 25.6], [2.2, 27.3], [4.1, 28.2], [4.1, 29.4]] }],
} satisfies NiveauPart;
