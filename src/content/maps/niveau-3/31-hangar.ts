// Level 3, room 31: the hangar. The transformer (1), then CLERK and its training switch (2), who
// opens duct C1; before it, the procedure H03 to photograph. CLERK opens the way out at the end.
import { piece } from '../../demos/demo-kit';
import { painted, set, sign, wait, when, zia, zone, type NiveauPart } from '../niveau-1/commun';
import { band } from '../niveau-1/surfaces';
import { bleu, box, HATCH, INK, lamp, lit, NAVY, PROCEDURE, STEP, YELLOW } from './commun';

export const CLERK = 'clerk', GROUP = '31 Hangar';
const steel = (tint: string) => ({ surface: { material: 'corrugated' as const, tint } });

export default {
  memories: [
    { id: 'forme', label: 'Formation T : projecteur et mémoire photo donnés', kind: 'flag', initial: false },
    { id: 'niveau03-fini', label: 'Niveau 03 : CLERK a ouvert la sortie', kind: 'flag', initial: false },
  ],
  entities: ({ structure, put, add }) => {
    // ---- 1. The transformer, at the end of the blue line.
    put('kit:ups-unit', 'transformateur', 'Transformateur', [0, -7.57], { position: [0, 0.52, -7.57], size: [1.4, 1.04, 0.62] });
    put('switch', 'transfo', 'Commande du transformateur', [0, -7], { position: [0, 0.28, -7], size: [0.32, 0.56, 0.28], color: '#ffa844' });
    add(
      lit('poste', '01 · TRANSFORMATEUR', [0, 0.72, -7.22], 'south', [1.2, 0.22], STEP.power),
      piece(structure, 'kit:monitor', 'zia-blue2', 'Écran de Bleu au transformateur', [2.5, -7.2], { position: [2.5, 0.75, -7.2], size: [1.12, 0.84, 0.32], zia: { tint: 'blue', gaze: true, react: true, who: 'bleu' } }),
      lit('message-blue2', 'COURANT RÉTABLI ?\nLIGNE ORANGE : CLERK', [2.5, 0.2, -7.01], 'south', [1.34, 0.3], STEP.clerk),
    );
    // ---- 2. CLERK, its training switch, and the hatch of C1.
    put('clerk', CLERK, 'CLERK, guichet de nuit', [-4, 0], { mechanism: { type: 'clerk', range: 1.6, call: true, refusal: 'Formation T manquante. Transformateur d’abord, commande T ensuite.', exits: [{ door: HATCH.out, when: 'reseau' }] } });
    put('switch', 'badge', 'Commande T : formation du stagiaire', [-5.8, 0], { position: [-5.8, 0.28, 0], size: [0.32, 0.56, 0.28], color: '#ffa844' });
    add(
      lit('badge-t', 'T · FORMATION', [-5.8, 0.76, 0], 'south', [1.2, 0.22], STEP.clerk),
      lit('plaque-t', 'C1', [-7, 0.48, 1.03], 'south', [0.3, 0.22], STEP.clerk),
      lit('rappel', '← PHOTO H03 D’ABORD', [-7, 0.88, 1.03], 'south', [1.15, 0.2], STEP.clerk),
      // The procedure, at the height of a folded R-01, lit on its own.
      { ...box('fiche', 'Fiche de procédure H03', [-8.46, 0.51, 0.94], [1.68, 1.02, 0.08], '#172c40'), mechanism: { type: 'photo-clue', code: PROCEDURE } },
      lit('fiche-texte', 'H03 · RÉARMEMENT\n1   Q1 + Q2   OFF\n2   Q2   ON\n3   Q1   ON', [-8.46, 0.49, 0.992], 'south', [1.52, 0.83], '#ffecb8'),
      { ...piece(structure, 'floppy', 'memo-h03', 'Disquette photo « H03 »', [-8.46, 1.88], { mechanism: { type: 'item', disk: { kind: 'photo', label: 'H03' } } }), color: '#ff9726' },
      lamp('lecture-fiche', 'Lampe de la fiche', [-8.46, 0.94, 1.82], [2, 2], '#fff4d6'),
      zone('zone-fiche', 'Zone · devant la fiche H03', [-8.4, 0.5, 2.2], [2.4, 1, 1.9]),
      zone('zone-retour', 'Zone · R-01 revient vers CLERK', [-3.4, 0.5, 1.9], [3.6, 1, 1.4]),
    );
    // ---- 3. The way out.
    add(
      lit('plaque-f', 'C3 · SORTIE', [2, 0.52, 6.27], 'south', [0.83, 0.22], STEP.out),
      box('fond', 'Fond du conduit', [9.12, 0.25, 6], [0.2, 0.5, 0.75], '#090e14'),
    );
    put('exit', 'fin', 'Fin du niveau 03', [8, 6], { model: undefined, position: [8, 0.025, 6], size: [0.7, 0.05, 0.54], mechanism: { type: 'exit', locked: true, walk: true, note: 'La réponse n’est pas ici. Prenez de la hauteur et changez de point de vue dans le hangar.' } });
    // ---- The furniture: what hides the lights from the floor, and what a night shift leaves behind.
    add(
      box('meuble-0', 'Cloison de l’atelier', [-4, 2, -2.5], [4, 4, 0.18], '#3f5361', steel('#5a7484')),
      box('meuble-1', 'Cloison des étagères', [2.6, 2, 0.6], [0.18, 4, 3], '#3f5361', steel('#5a7484')),
      box('meuble-4', 'Muret des bureaux', [4, 0.47, -5.45], [4, 0.94, 0.18], '#6c7c86', { surface: { material: 'plaster', tint: '#8193a0' } }),
    );
    put('kit:locker', 'meuble-2', 'Armoires de l’atelier', [-2.7, -4.3], { position: [-2.7, 0.95, -4.3], size: [0.5, 1.9, 3], yaw: 0 });
    put('kit:shelf', 'meuble-3', 'Étagères de pièces', [5.2, 0.1], { position: [5.2, 0.825, 0.1], size: [3.6, 1.65, 0.52] });
    put('kit:site-barrier', 'meuble-5', 'Barrière : passage par la ligne', [0, 0.15], { position: [0, 0.375, 0.15], size: [1.9, 0.75, 0.22] });
    put('kit:binder-shelf', 'meuble-6', 'Registres de nuit', [-7.3, 4.65], { position: [-7.3, 0.89, 4.65], size: [3, 1.78, 0.6] });
    put('kit:locker', 'meuble-7', 'Armoires des bureaux', [8, -3], { position: [8, 0.9, -3], size: [0.65, 1.8, 4], yaw: 0 });
    put('kit:workbench', 'meuble-8', 'Établi', [-4.8, -6.65], { position: [-4.8, 0.45, -6.65], size: [3, 0.9, 0.8] });
    for (const [k, x, z] of [[0, -2.2, 4.7], [1, 4.7, -3.2]] as const) {
      put('kit:desk', `bureau${k}`, 'Bureau de permanence', [x, z], { position: [x, 0.38, z], size: [2, 0.76, 0.8] });
      put('kit:desk-lamp', `lampe${k}`, 'Lampe de bureau', [x, z], { position: [x, 0.98, z], size: [0.3, 0.44, 0.28] });
      add(lamp(`bureau-lux${k}`, 'Lumière du bureau', [x, 1.25, z], [4, 4]));
    }
    for (const [k, x, z] of [[0, 0, 7.81], [1, -7, 1], [2, 9.8, 1]] as const) {
      put('kit:exit-sign', `evac${k}`, 'Bloc de secours', [x, z], { position: [x, 1.83, z], size: [0.66, 0.25, 0.1] });
    }
    // One emergency light only: past sixteen lamps in the level, the last ones stay dark.
    add(lamp('secours0', 'Éclairage de secours', [0, 1.62, 7.81], [4, 4], '#87ffd4'));
    add(lamp('neon3', 'Néon du hangar, est', [6, 3.5, 4.6], [9, 7]), lamp('neon4', 'Néon du hangar, ouest', [-6, 3.5, 4.6], [9, 7]));
    // ---- Its look: numbers on the floor, a few boards, nothing between the window of C2 and the lights.
    
    put('kit:generator', 'groupe', 'Groupe de secours (en panne de secours)', [8.9, -6.9]);
    put('kit:barrel', 'fut-1', 'Fût d’huile de nuit', [7.6, -7.4]);
    put('kit:barrel', 'fut-2', 'Fût d’huile de nuit', [7, -7.5]);
    put('kit:cargo-crate', 'caisse-hangar-1', 'Caisse à livrer hier', [-9.4, -6.9], { size: [0.9, 0.9, 0.9], position: [-9.4, 0.45, -6.9] });
    put('kit:hand-truck', 'diable', 'Diable en pause', [-9.4, -5.6], {}, 1);
    put('kit:pallet', 'palette-hangar', 'Palette vide', [8.9, 5]);
    put('kit:fire-extinguisher', 'extincteur-hangar', 'Extincteur', [9.8, -0.6], { position: [9.8, 0.7, -0.6] });
    add(
      { ...painted('sol-01', '01', [0.75, -5.6], [0.9, 0.55], STEP.power) }, { ...painted('sol-02', '02', [-2.6, 2.65], [0.9, 0.55], STEP.clerk) },
      sign('hangar-nom', 'HANGAR 3 · NUIT', [-6.6, 2.6, 7.915], 'north', [3.2, 0.5], { background: NAVY }),
      sign('hangar-regle', 'LA NUIT, LE BRUIT EST FACTURÉ', [6.6, 2.1, 7.915], 'north', [2.8, 0.3], { background: YELLOW, color: INK }),
      sign('hangar-heure', 'FIN DE SERVICE : 06 H 00\nIL EST : 03 H 12 (DEPUIS MARDI)', [-9.915, 2.2, -2], 'east', [2.4, 0.46], { background: '#14181b', color: '#ff8a5a' }),
    );

  },
  links: [
    { from: 'transfo', to: 'secteur', input: 'set' }, { from: 'secteur', to: 'formation', input: 'a' }, { from: 'badge', to: 'formation', input: 'b' },
    { from: 'formation', to: CLERK, input: 'in' }, { from: CLERK, to: HATCH.breakers, input: 'in' }, { from: CLERK, to: HATCH.out, input: 'in' }, { from: HATCH.out, to: 'fin', input: 'in' },
    ...['bureau-lux0', 'bureau-lux1', 'secours0', 'lecture-fiche'].map(to => ({ from: 'secteur', to, input: 'in' as const })),
    ...['neon3', 'neon4'].map(to => ({ from: 'reseau', to, input: 'in' as const })),
  ],
  reactions: [
    // The training of T is what R-01 lacks for H03: its projector and its photo memory.
    { id: 'formation-t', label: 'CLERK valide la formation T : projecteur et mémoire photo', group: GROUP, once: true, when: [{ on: 'turns-on', entity: HATCH.breakers }],
      do: [{ do: 'capability', capability: 'projector', op: 'grant' }, { do: 'capability', capability: 'photoMemory', op: 'grant' }, { do: 'sound', cue: 'insert' }, set('forme', true), wait(1),
        zia('Formation T terminée. Durée : une seconde. Vous disposez maintenant d’un projecteur et d’une mémoire photo.', 'proud'), wait(5.5),
        bleu('Avant le conduit, photographiez la fiche H03. De l’autre côté, il n’y a personne pour vous la relire.', 'neutral')] },
    { id: 'fiche-lecon', label: 'Devant la fiche H03 : comment prendre une photo', group: GROUP, once: true, when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ memory: 'forme', is: true }, { entity: 'zone-fiche', is: true }] } }],
      do: [wait(3), when([{ memory: 'photo-prise', is: false }], [{ do: 'capability', capability: 'camera', op: 'teach' }])] },
    { id: 'photo-h03', label: 'Une photo est prise : la garder', group: GROUP, once: true, when: [{ on: 'stat-reaches', stat: 'photos', compare: 'at-least', value: 1 }],
      do: [set('photo-prise', true), wait(1.5), when([{ entity: 'zone-fiche', is: true }], [zia('Photo reçue. La disquette au sol permet de la garder en mémoire : la prochaine photo ne l’effacera pas.', 'neutral')])] },
    { id: 'retour-clerk', label: 'Réseau rétabli, R-01 revient au guichet', group: GROUP, once: true, when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ entity: 'reseau', is: true }, { entity: 'zone-retour', is: true }] } }],
      do: [zia('Le hangar est relevé. Présentez votre dossier à CLERK. Il fera comme s’il ne vous avait jamais vu.', 'neutral')] },
    { id: 'sortie-ouverte', label: 'CLERK ouvre la sortie', group: GROUP, once: true, when: [{ on: 'turns-on', entity: HATCH.out }],
      do: [set('niveau03-fini', true), wait(1.2), bleu('Suivez le blanc. Et si vous n’avez rien vu depuis le conduit rouge, vous avez bien regardé, mais pas du bon endroit.', 'mischief')] },
  ],
  routes: [
    { id: 'sol-0', profile: 'floor-line', color: 'blue', style: 'solid', arrows: 'forward', head: 'chevron', width: 0.13, points: [[0, 11.5], [0, 5.6], [1.5, 5.6], [1.5, -4], [0, -4], [0, -6.5]] },
    { id: 'sol-1', profile: 'floor-line', color: 'orange', style: 'dashed', arrows: 'forward', head: 'chevron', width: 0.13, points: [[0, -6.5], [-1.5, -6.5], [-1.5, 1.8], [-7, 1.8], [-7, 1]] },
    { id: 'detour-photo', profile: 'floor-line', color: 'orange', style: 'dashed', arrows: 'forward', width: 0.1, points: [[-7, 1.8], [-8.46, 1.8]] },
    { id: 'sol-5', profile: 'floor-line', color: 'red', style: 'double', arrows: 'forward', head: 'chevron', width: 0.13, points: [[14, 6], [14, 6.8], [15, 6.8], [15, 1], [8, 1], [8, 4.15], [1, 4.15], [1, 2.1], [-4, 2.1]] },
    { id: 'sol-6', profile: 'floor-line', color: 'white', style: 'dashed', arrows: 'forward', head: 'chevron', width: 0.13, points: [[-4, 1.58], [-0.6, 1.58], [-0.6, 6], [2, 6]] },
    band('hangar-bande', 'west', [[-9.925, 1.1, -7.9], [-9.925, 1.1, 2.55]], 'yellow', 0.05, 'hazard'),
  ],
} satisfies NiveauPart;
