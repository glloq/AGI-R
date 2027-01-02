// Level 3, room 31: the hangar. Between the capsules and the north lane, a maze of racks; the ways
// through are arrowed in blue. Its location lights write the word, seen from duct C2 (`rayonnages.ts`).
import { painted, sign, zia, zone, wait, type NiveauPart } from '../niveau-1/commun';
import { band } from '../niveau-1/surfaces';
import { bars, INK, lamp, lit, NAVY, STEP, YELLOW } from './commun';
import { DEEP, EAST, GOODS, RACKS, ROWS } from './rayonnages';

export const GROUP = '31 Hangar';
const row = (k: number) => ROWS[3 - k]!;
const middle = (k: number) => (row(k).gap[0] + row(k).gap[1]) / 2;

export default {
  entities: ({ put, add }) => {
    // ---- The racks: full of what nobody came for.
    RACKS.forEach(({ x, z, width, height }, k) => put('kit:storage-rack', `rayon-${k + 1}`, 'Rayonnage', [x, z], { position: [x, height / 2, z], size: [width, height, DEEP] }));
    GOODS.forEach((some, k) => add(...bars(`stock-${k + 1}`, 'Marchandise des rayonnages', ['#b1834f', '#56707f', '#7d6a4c'][k]!, { material: 'plaster' }, some.map(({ at, size }) => [at, size] as const))));
    // The ends of the alleys, east side.
    for (const [k, z] of [-2.25, -3.75, -5.25].entries()) put('kit:safety-fence', `cloture-${k + 1}`, 'Clôture des rayonnages', [EAST, z], { position: [EAST - 0.03, 0.65, z], size: [0.06, 1.3, 0.9] }, 1);
    // The east lane: shut until the network is back, then the way to CLERK without the maze.
    put('kit:low-gate', 'portillon', 'Portillon de l’allée est', [8.96, -1.5], { position: [8.96, 0.6, -1.5], size: [1.84, 1.2, 0.06] });
    // Dead ends.
    put('kit:pallet', 'palette-1', 'Palette vide', [-9.3, -3.75], { position: [-9.3, 0.075, -3.75], size: [0.9, 0.15, 0.8] });
    put('kit:cardboard-box', 'colis-1', 'Colis urgent (de 1998)', [-9.3, -3.75], { position: [-9.3, 0.35, -3.75], size: [0.5, 0.4, 0.5] });
    put('kit:agv', 'agv-nuit', 'Chariot automatique (en pause)', [7.2, -5.25]);
    put('kit:hand-truck', 'diable', 'Diable en pause', [7.4, -3.7], {}, 1);
    // ---- South of the racks: where the night shift works, when it does.
    for (const [k, x, z] of [[0, -3, 5.6], [1, 5.6, 5.4]] as const) {
      put('kit:desk', `bureau${k}`, 'Bureau de permanence', [x, z], { position: [x, 0.38, z], size: [2, 0.76, 0.8] });
      put('kit:letter-tray', `courrier${k}`, 'Courrier de nuit (non lu)', [x + 0.6, z], { position: [x + 0.6, 0.86, z], size: [0.34, 0.2, 0.26] });
    }
    put('kit:locker', 'armoires', 'Armoires de l’atelier', [-9.6, 5.2], { position: [-9.55, 0.95, 5.2], size: [0.6, 1.9, 3], yaw: 0 });
    put('kit:workbench', 'etabli', 'Établi', [-6.6, 7.35], { position: [-6.6, 0.45, 7.35], size: [2.4, 0.9, 0.8] });
    put('kit:binder-shelf', 'registres', 'Registres de nuit', [7.6, 7.5], { position: [7.6, 0.89, 7.5], size: [2.4, 1.78, 0.6] });
    put('kit:pallet-truck', 'transpalette', 'Transpalette', [-6.4, 1.2], { position: [-6.4, 0.55, 1.2], size: [2.2, 1.1, 0.8] }, 1);
    put('kit:cargo-crate', 'livraison-1', 'Caisse à livrer hier', [3.2, 0.9], { size: [0.9, 0.9, 0.9], position: [3.2, 0.45, 0.9] });
    put('kit:cargo-crate', 'livraison-2', 'Caisse à livrer avant-hier', [4.2, 0.75], { size: [0.7, 0.7, 0.7], position: [4.2, 0.35, 0.75] });
    put('kit:stacked-boxes', 'cartons-hangar', 'Cartons refusés', [-3.6, 0.7]);
    put('kit:barrel', 'fut-1', 'Fût d’huile de nuit', [9.5, 7.4]);
    put('kit:fire-extinguisher', 'extincteur-hangar', 'Extincteur', [9.8, 2.6], { position: [9.8, 0.7, 2.6] });
    // The legs of duct C2, clear of its windows.
    for (const [k, x] of [-7, -4.6, 4.6].entries()) put('kit:steel-column', `pied-c2-${k + 1}`, 'Pied du conduit C2', [x, 3], { position: [x, 0.99, 3], size: [0.16, 1.98, 0.16] });
    // Overhead: beams and a cable tray, over what the duct looks at.
    for (const [k, z] of [-6.6, -2, 1.4, 6].entries()) put('kit:truss-beam', `poutre-${k + 1}`, 'Poutre du hangar', [0, z], { position: [0, 3.72, z], size: [19.8, 0.44, 0.16], color: '#6d5a4a' });
    put('kit:exit-sign', 'evac', 'Bloc de secours', [0, 7.81], { position: [0, 2.35, 7.81], size: [0.66, 0.25, 0.1] }, 2);
    add(
      { ...lamp('secours0', 'Éclairage de secours', [0, 1.9, 7.6], [0.7, 2.2], '#87ffd4'), mechanism: { type: 'light', kind: 'point', style: 'strip', intensity: 0.7, range: 2.2, on: true, shadows: false } } as never,
      lamp('hangar-o', 'Hangar, allées ouest', [-5, 3.4, -4.6], [2.6, 4]), lamp('hangar-e', 'Hangar, allées est', [5, 3.4, -4.6], [2.6, 4]),
      lamp('neon3', 'Néon du hangar, est', [6, 3.4, 4.6], [2.6, 4]), lamp('neon4', 'Néon du hangar, ouest', [-6, 3.4, 4.6], [2.6, 4]),
      sign('hangar-nom', 'HANGAR 3 · NUIT', [-6.6, 2.6, 7.915], 'north', [3.2, 0.5], { background: NAVY }),
      sign('hangar-regle', 'LA NUIT, LE BRUIT EST FACTURÉ', [6.6, 2.4, 7.915], 'north', [2.8, 0.3], { background: YELLOW, color: INK }),
      sign('hangar-heure', 'FIN DE SERVICE : 06 H 00\nIL EST : 03 H 12 (DEPUIS MARDI)', [-9.915, 2.6, 0.6], 'east', [2.4, 0.46], { background: '#14181b', color: '#ff8a5a' }),
      lit('entree-rayons', '→ RAYONNAGES : SUIVRE LES FLÈCHES', [4.3, 0.62, row(0).z + 0.012], 'south', [1.8, 0.24], STEP.power),
      sign('impasse-1', 'IMPASSE\n(très appréciée)', [-9.915, 1, -3.75], 'east', [0.8, 0.34], { background: '#8d3b32' }),
      lit('transfo-plaque', '01 · LOCAL TRANSFORMATEUR', [0, 2.35, -7.9], 'south', [1.9, 0.24], STEP.power),
      lit('guichet-plaque', '02 · CLERK, GUICHET DE NUIT', [-6.8, 2.35, -7.9], 'south', [1.9, 0.24], STEP.clerk),
      painted('sol-01', '01', [1.1, -7], [0.9, 0.55], STEP.power), painted('sol-02', '02', [-5.6, -7], [0.9, 0.55], STEP.clerk),
      zone('zone-rayons', 'Zone · entrée des rayonnages', [middle(0), 0.5, -1.5], [1.2, 1, 0.6]),
    );
  },
  links: [
    ...['hangar-o', 'hangar-e'].map(to => ({ from: 'armoire-feeder-1', to, input: 'in' as const })),
    ...['neon3', 'neon4', 'portillon'].map(to => ({ from: 'reseau', to, input: 'in' as const })),
  ],
  reactions: [
    { id: 'rayons-debut', label: 'R-01 entre dans les rayonnages', group: GROUP, once: true, when: [{ on: 'turns-on', entity: 'zone-rayons' }],
      do: [wait(0.4), zia('Quatre rangées de rayonnages. Elles ont été rangées de nuit, donc personne ne sait comment. Cherchez les flèches bleues.', 'neutral')] },
  ],
  routes: [
    { id: 'sol-0', profile: 'floor-line', color: 'blue', style: 'solid', arrows: 'forward', head: 'chevron', width: 0.13, points: [[0, 11.5], [0, 1.6], [middle(0), 1.6], [middle(0), -0.6]] },
    // Inside, only an arrow at each way through; then the line again.
    ...[0, 1, 2].map(k => ({ id: `fleche-${k + 1}`, profile: 'floor-line', color: 'blue', style: 'solid', arrows: 'forward', head: 'chevron', width: 0.13, points: [[middle(k), row(k).z + 0.25], [middle(k), row(k).z - DEEP - 0.35]] })),
    { id: 'sol-1', profile: 'floor-line', color: 'blue', style: 'solid', arrows: 'forward', head: 'chevron', width: 0.13, points: [[middle(3), row(3).z + 0.25], [middle(3), -7.1], [0, -7.1], [0, -7.8]] },
    { id: 'sol-2', profile: 'floor-line', color: 'orange', style: 'dashed', arrows: 'forward', head: 'chevron', width: 0.13, points: [[-0.3, -7.8], [-0.3, -7.4], [-6.8, -7.4], [-6.8, -8.8]] },
    // The way back, from the reception to CLERK, round the racks.
    { id: 'sol-6', profile: 'floor-line', color: 'red', style: 'double', arrows: 'forward', head: 'chevron', width: 0.13, points: [[14, 6.2], [14, 6.8], [15, 6.8], [15, 1], [9, 1], [9, -6.8], [-6.5, -6.8], [-6.5, -8.8]] },
    band('hangar-bande', 'east', [[9.925, 1.1, -7.9], [9.925, 1.1, 0.3]], 'yellow', 0.05, 'hazard'),
  ],
} satisfies NiveauPart;
