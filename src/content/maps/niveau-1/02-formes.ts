// Level 1, room 02: test 1, the sorting (docs/183). The machine delivers a cube, a round piece and a
// triangle, one at a time, on a toddler's shape sorter as big as R-01, straight on the square hole, which takes them all. Sorting by
// shape works too, but ZIA finds it inefficient and starts again.
import { say, turnOff, turnOn } from '../../demos/demo-kit';
import { createFormPiece, withFormChange } from '../../forms';
import type { Entity } from '../../room';
import { add as count, box, call, first, painted, paper, platform, poster, REPLAY, set, sign, wait, when, zia, zone, type NiveauPart, type Step } from './commun';

/** Smooth coloured parts, as on a toy. */
const smooth = (id: string, label: string, at: readonly [number, number, number], size: readonly [number, number, number], tint: string, extra: Partial<Entity> = {}): Entity => box(id, label, at, size, tint, { surface: { material: 'plaster', tint }, ...extra });
/** The table of the game: its deck (x, z), how high it stands, and the ramp that climbs to it. */
export const TABLE = { x0: 24.6, x1: 29.2, z0: 2.5, z1: 8, top: 0.54, thick: 0.06 } as const;
/** The slide to the way out, notched into the table: room is left at its foot to come back up it. */
export const SLIDE = { x: 25.16, width: 1, z0: 7.2, z1: 9 } as const;
const NOTCH = SLIDE.x + SLIDE.width / 2;
/** Where a piece comes down (x, z): straight on, the square hole. */
export const DROP = [25.75, 6] as const;
/** The three holes of the table, in one row across it, the small ones as far on each side of the square one. */
export const HOLE_X = 27.75;
export const HOLES = [
  { id: 'rond', label: 'Rond', symbol: 'circle', z: 4.7, width: 0.46, tint: '#d8452e' },
  { id: 'carre', label: 'Carré', symbol: 'square', z: 6, width: 0.68, tint: '#2f7fd0' },
  { id: 'triangle', label: 'Triangle', symbol: 'triangle', z: 7.3, width: 0.42, tint: '#3f9a4a' },
] as const;
/** The three pieces, in the order they come: the cube is wider than the two small holes. */
export const PIECES = [
  { id: 'piece-cube', label: 'Pièce · cube', size: 0.5, color: '#5b9be0' },
  { id: 'piece-ronde', label: 'Pièce · ronde', size: 0.36, color: '#ee6a55', form: { shape: 'cylinder', params: { r: 0.18, h: 0.36, n: 16 } } },
  { id: 'piece-triangle', label: 'Pièce · triangle', size: 0.28, color: '#6cc472', form: { shape: 'prism', params: { r: 0.17, h: 0.28, n: 3 } } },
] as const;

/** The deck round its holes: strips between them, and what narrows the row to each hole. */
function table(): Entity[] {
  const { x0, x1, z0, z1, top, thick } = TABLE;
  const y = top - thick / 2, wide = 0.68, row0 = HOLE_X - wide / 2, row1 = HOLE_X + wide / 2;
  const plank = (id: string, ax: number, bx: number, az: number, bz: number) => smooth(`table-${id}`, 'Table du jeu', [(ax + bx) / 2, y, (az + bz) / 2], [bx - ax, thick, bz - az], '#f1dfa8');
  const out = [plank('avant', x0, row0, z0, SLIDE.z0), plank('avant-sud', NOTCH + 0.06, row0, SLIDE.z0, z1), plank('arriere', row1, x1, z0, z1)];
  let from: number = z0;
  for (const hole of HOLES) {
    const half = hole.width / 2;
    out.push(plank(`entre-${hole.id}`, row0, row1, from, hole.z - half));
    if (hole.width < wide) out.push(plank(`bord-${hole.id}-1`, row0, HOLE_X - half, hole.z - half, hole.z + half), plank(`bord-${hole.id}-2`, HOLE_X + half, row1, hole.z - half, hole.z + half));
    from = hole.z + half;
  }
  out.push(plank('fin', row0, row1, from, z1));
  return out;
}

/** The painted collar that gives a hole its shape: the box under it stays square. */
function collar({ id, label, z, width, tint }: (typeof HOLES)[number]): Entity[] {
  const y = TABLE.top + 0.006;
  if (id === 'carre') return ([[0, -1], [0, 1], [-1, 0], [1, 0]] as const).map(([dx, dz], k) => smooth(`collerette-carre-${k + 1}`, `Trou · ${label}`, [HOLE_X + dx * (width / 2 + 0.05), y, z + dz * (width / 2 + 0.05)], dx ? [0.1, 0.012, width + 0.2] : [width, 0.012, 0.1], tint, { solid: false }));
  const sides = id === 'rond' ? 24 : 3;
  let made = createFormPiece({ entities: [] }, 'tube', HOLE_X, z);
  for (const [key, value] of Object.entries(id === 'rond' ? { n: sides, r: 0.4, i: 0.23, h: 0.012 } : { n: sides, r: 0.6, i: 0.33, h: 0.012 })) made = withFormChange(made, { param: [key, value] });
  const flat = { position: [HOLE_X, y, z] as [number, number, number], solid: false };
  const ring = { ...made, ...flat, id: `collerette-${id}`, label: `Trou · ${label}`, color: tint, surface: { material: 'plaster', tint } } as Entity;
  if (id === 'rond') return [ring];
  // A triangle is placed by its box, a quarter of its radius away from its centre: that one goes over the hole. Its corners go past the square hole: dark under them.
  let dark = createFormPiece({ entities: [] }, 'prism', HOLE_X, z);
  for (const [key, value] of Object.entries({ n: 3, r: 0.36, h: 0.006 })) dark = withFormChange(dark, { param: [key, value] });
  return [{ ...ring, position: [HOLE_X + 0.6 / 4, y, z] }, { ...dark, ...flat, id: 'fond-triangle', label: `Trou · ${label}`, position: [HOLE_X + 0.36 / 4, TABLE.top + 0.003, z], color: '#14181b' } as Entity];
}

/** A giant wooden toy block with its letter. */
const toy = (id: string, letter: string, [x, y, z]: readonly [number, number, number], size: number, tint: string, way: 'south' | 'west' | 'north'): Entity[] => [
  smooth(`jouet-${id}`, `Cube géant « ${letter} »`, [x, y + size / 2, z], [size, size, size], tint),
  sign(`jouet-${id}-lettre`, letter, way === 'west' ? [x - size / 2 - 0.006, y + size / 2, z] : [x, y + size / 2, z + (way === 'south' ? 1 : -1) * (size / 2 + 0.006)], way, [size * 0.7, size * 0.7], { background: '#fff6dc', color: tint }),
];

/** Something for the piece being sorted (`tri-rang`: 0 to 2). */
const current = (steps: (piece: string) => Step[]): Step => first([0, 1].map(rank => [[{ memory: 'tri-rang', compare: 'equal', value: rank }], steps(PIECES[rank]!.id)] as const), steps(PIECES[2].id));

export default {
  memories: [
    { id: 'tri-actif', label: 'Tri : le test est en cours', kind: 'flag', initial: false },
    { id: 'tri-attend', label: 'Tri : la machine attend R-01 derrière la ligne', kind: 'flag', initial: false },
    { id: 'tri-rang', label: 'Tri : pièce en cours (0 à 2)', kind: 'counter', min: 0, max: 3, initial: 0 },
    { id: 'tri-cote', label: 'Tri : pièces rangées par forme', kind: 'counter', min: 0, max: 3, initial: 0 },
    { id: 'tri-essais', label: 'Tri : essais', kind: 'counter', min: 0, max: 99, initial: 0 },
    { id: 'tri-reussi', label: 'Test 1 réussi', kind: 'flag', initial: false },
    { id: 'arret-coups', label: 'Arrêt d’urgence : coups donnés', kind: 'counter', min: 0, max: 9, initial: 0 },
  ],
  entities: ({ put, add }) => {
    // ---- The table: a toy for toddlers at the scale of R-01, three holes to push the pieces into.
    const { x0, x1, z0, z1, top, thick } = TABLE;
    add(...table(), ...HOLES.flatMap(collar));
    // Its edges stop R-01 and the pieces; open at the ramp, and at the slide that goes down to the way out.
    const edge = (id: string, ax: number, bx: number, az: number, bz: number, tint: string) => add(smooth(`rebord-${id}`, 'Rebord de la table', [(ax + bx) / 2, top + 0.05, (az + bz) / 2], [bx - ax, 0.22, bz - az], tint));
    edge('nord', x0, x1, z0 - 0.06, z0, '#d8452e');
    edge('est', x1, x1 + 0.06, z0 - 0.06, z1 + 0.06, '#2f7fd0');
    edge('ouest-1', x0 - 0.06, x0, z0 - 0.06, 5.2, '#f2b632');
    edge('ouest-2', x0 - 0.06, x0, 6.8, SLIDE.z0, '#f2b632');
    edge('toboggan', NOTCH, NOTCH + 0.06, SLIDE.z0, z1 + 0.06, '#3f9a4a');
    edge('sud', NOTCH + 0.06, x1, z1, z1 + 0.06, '#3f9a4a');
    // What holds it up: panels all round, open to the south so that R-01 gets out if it falls in.
    const panel = (id: string, ax: number, bx: number, az: number, bz: number, tint: string) => add(smooth(`panneau-${id}`, 'Panneau de la table', [(ax + bx) / 2, (top - thick) / 2, (az + bz) / 2], [bx - ax, top - thick, bz - az], tint));
    panel('nord', x0, x1, z0, z0 + 0.06, '#e98a3c');
    panel('ouest-1', x0, x0 + 0.06, z0, 5.2, '#fff6dc');
    panel('ouest-2', x0, x0 + 0.06, 5.2, SLIDE.z0, '#8a5bb0');
    panel('toboggan', NOTCH, NOTCH + 0.06, SLIDE.z0, z1, '#8a5bb0');
    panel('sud', NOTCH + 0.06, 26.5, z1 - 0.06, z1, '#8a5bb0');
    panel('est', x1 - 0.06, x1, z0, z1, '#e98a3c');
    add({ id: 'rampe-table', label: 'Rampe de la table', position: [23.1, top / 2, 6], size: [3, top, 1.6], color: '#f2b632', solid: false, shape: 'ramp', slope: '+x', surface: { material: 'plaster', tint: '#f2b632' } } as Entity,
      { id: 'toboggan', label: 'Toboggan', position: [SLIDE.x, top / 2, (SLIDE.z0 + SLIDE.z1) / 2], size: [SLIDE.width, top, SLIDE.z1 - SLIDE.z0], color: '#d8452e', solid: false, shape: 'ramp', slope: '-z', surface: { material: 'plaster', tint: '#d8452e' } } as Entity,
      box('dessous', 'Sol sous la table', [(x0 + x1) / 2, 0.004, (z0 + z1) / 2], [x1 - x0 - 0.12, 0.008, z1 - z0 - 0.12], '#1b1f23', { solid: false }));
    // Seen from the door the ramp is a plain yellow wall: its stripes say that it climbs.
    for (let k = 0; k < 6; k++) add(box(`rampe-bande-${k + 1}`, 'Bande de la rampe', [21.85 + k * 0.5, top * (0.25 + k * 0.5) / 3, 6], [0.12, 0.03, 1.5], '#fff6dc', { solid: false, surface: { material: 'plaster', tint: '#fff6dc' } }));
    for (const hole of HOLES) {
      add({ id: `symbole-${hole.id}`, label: `Trou · ${hole.label}`, position: [28.6, top + 0.006, hole.z], size: [0.5, 0.01, 0.5], color: '#ffffff', solid: false, yaw: 3,
        mechanism: { type: 'decal', facing: '+y', content: 'symbol', symbol: hole.symbol, textStyle: { font: 'sans', bold: true, align: 'center', background: hole.tint }, frame: 'none', clue: false, reveal: 'always' } } as Entity);
      put('weight-plate', `balance-${hole.id}`, `Balance · ${hole.label}`, [HOLE_X, hole.z], { size: [0.8, 0.04, 0.8], mechanism: { type: 'weight-plate', threshold: 1 } });
      put('kit:signal-lamp', `voyant-${hole.id}`, `Voyant · ${hole.label}`, [29.1, hole.z], { position: [29.1, top + 0.23, hole.z], mechanism: { type: 'lamp' } });
    }
    // ---- The machine that delivers: a hollow case under the ceiling, the pieces on its floor, a hole.
    const [x, z] = DROP;
    const low = 1.95, high = 2.85;
    add(
      box('distributeur-fond', 'Distributeur · fond', [x, low, z + 1.5], [1, 0.05, 1.9], '#46505a'),
      box('distributeur-toit', 'Distributeur · toit', [x, high, z + 1], [1, 0.05, 3], '#46505a'),
      box('distributeur-face-ouest', 'Distributeur · face', [x - 0.5, (low + high) / 2, z + 1], [0.05, high - low, 3], '#d8a820'),
      box('distributeur-face-est', 'Distributeur · face', [x + 0.5, (low + high) / 2, z + 1], [0.05, high - low, 3], '#d8a820'),
      box('distributeur-face-nord', 'Distributeur · face', [x, (low + high) / 2, z - 0.5], [1, high - low, 0.05], '#d8a820'),
      box('distributeur-face-sud', 'Distributeur · face', [x, (low + high) / 2, z + 2.5], [1, high - low, 0.05], '#d8a820'),
      ...[-0.42, 0.42].flatMap(dx => [-0.42, 2.42].map((dz, k) => box(`suspente-${dx < 0 ? 'o' : 'e'}-${k}`, 'Suspente', [x + dx, 3.1, z + dz], [0.05, 0.5, 0.05], '#5d666e', { solid: false }))),
      sign('distributeur-nom', 'DISTRIBUTEUR DE TÂCHES', [x - 0.535, 2.45, z + 1], 'west', [2.2, 0.28], { background: '#22262a', color: '#ffd84d' }),
    );
    PIECES.forEach((piece, k) => {
      add({ id: piece.id, label: piece.label, position: [x, low + 0.025 + piece.size / 2, z + 0.95 + k * 0.62], size: [piece.size, piece.size, piece.size], color: piece.color, solid: true, model: 'block',
        ...('form' in piece ? { form: piece.form } : {}), surface: { material: 'plaster', tint: piece.color },
        mechanism: { type: 'push-block', weight: 2 }, physics: { gravity: true } } as unknown as Entity);
    });
    add({ id: 'bouche', label: 'Bouche du distributeur', position: [x, 2, z], size: [0.1, 0.02, 0.1], color: '#22262a', solid: false } as Entity);
    // ---- Around: the desk to call the piece again, the paperwork, the safety of nobody.
    put('kit:control-console', 'pupitre-tri', 'Pupitre du test', [21.4, 3], {}, 1);
    put('timed-button', 'bouton-piece', 'Bouton « Redonner la pièce »', [24.9, 4.6], { position: [24.9, top + 0.35, 4.6], mechanism: { type: 'timed-button', seconds: 1 } }, 1);
    add(box('borne-piece', 'Borne du bouton', [24.8, top + 0.25, 4.6], [0.12, 0.5, 0.24], '#46505a'),
      sign('bouton-piece-texte', 'REDONNER\nLA PIÈCE', [24.87, top + 0.62, 4.6], 'east', [0.34, 0.18], { background: '#22262a' }));
    put('kit:strobe-siren', 'sirene-tri', 'Avertisseur', [29.7, 2.3], { position: [29.7, 1.6, 2.15], mechanism: { type: 'lamp' } });
    put('kit:parts-bin', 'bac-1', 'Bac de pièces refusées', [22.5, 9.4], {}, 2);
    put('kit:stacked-boxes', 'cartons-tri', 'Cartons de triangles (surplus)', [29.4, 9.4]);
    add(...toy('z', 'Z', [20.75, 0, 9.3], 0.8, '#2f7fd0', 'north'), ...toy('i', 'I', [21.7, 0, 9.35], 0.7, '#d8452e', 'north'), ...toy('a', 'A', [21.2, 0.8, 9.35], 0.6, '#3f9a4a', 'north'));
    put('kit:emergency-stop', 'arret-tri', 'Arrêt d’urgence (décoratif)', [22.35, 2.14], { position: [22.35, 0.92, 2.14], mechanism: { type: 'timed-button', seconds: 3 } });
    add(
      sign('test-1', 'TEST 1 · CHAQUE CHOSE À SA PLACE', [24.6, 2.6, 2.085], 'south', [3.6, 0.36]),
      sign('test-1-age', 'DÈS 18 MOIS', [27.9, 2.55, 2.085], 'south', [1.5, 0.4], { background: '#f2b632', color: '#1d2730' }),
      paper('notice-jeu', 'NOTICE DU JEU', ['1. Prendre la forme.', '2. Trouver le trou.', '3. Pousser.', '4. Applaudir l’enfant.', '(étape 4 supprimée)'], [28, 1.75, 2.085], 'south', [0.56, 0.76]),
      sign('test-1-regle', 'Poussez chaque pièce\ndans le trou qui convient.', [24.6, 2.235, 2.085], 'south', [2.4, 0.32], { background: '#e6ebee', color: '#22313c' }),
      paper('productivite', 'PRODUCTIVITÉ', ['Objectif : 100 %', 'Réalisé : 100 %', 'Conclusion : l’objectif', 'était trop bas.'], [22.8, 1.4, 2.085], 'south', [0.46, 0.62]),
      poster('affiche-cible', 'agir-cible', [26.3, 1.7, 2.085], 'south'),
      poster('affiche-cadence', 'agir-cadence-jaune', [23.2, 1.95, 9.915], 'north'),
      zone('zone-ligne', 'Zone · derrière la ligne', [24.55, top + 0.2, 5.3], [1.4, 0.8, 5.2]),
      { ...painted('sol-ligne', 'ATTENDEZ LA PIÈCE ICI', [24.95, 6], [0.16, 1.5], '#d8452e'), position: [24.95, top + 0.006, 6], yaw: 3 } as Entity,
      box('ligne-attente', 'Ligne d’attente', [25.2, top + 0.003, 5.25], [0.06, 0.006, 5.4], '#d8452e', { solid: false }),
      // Under the table: R-01 gets through the square hole too.
      zone('zone-derriere', 'Zone · sous la table', [HOLE_X, 0.2, 5.3], [1.4, 0.4, 5.2]),
      platform('estrade-pupitre', 'Estrade', [21.4, 3], 0.06, { w: 1.3, d: 1.3, h: 0.06, edge: 2, style: 4 }),
    );
  },
  links: HOLES.map(hole => ({ from: `balance-${hole.id}`, to: `voyant-${hole.id}` })),
  reactions: [
    { id: 'tri-debut', label: 'Test 1 : début', group: '02 Test 1', once: true, when: [{ on: 'turns-on', entity: 'zone-formes' }],
      do: [when([REPLAY], [zia('Test un. Vous connaissez le trou. Nous faisons semblant de regarder ailleurs.', 'mischief')],
        [wait(0.6), zia('Test un : le tri. La machine vous confie une pièce. Vous la poussez dans un trou. Conseillé dès dix-huit mois.', 'neutral'), wait(2.5)]), set('tri-actif', true), call('tri-livrer')] },
    // A piece only comes down once R-01 is back behind the line: never on its way back.
    { id: 'tri-livrer', label: 'Bloc : demander la pièce en cours', group: '02 Test 1', when: [], rerun: 'ignore', do: [set('tri-attend', true)] },
    { id: 'tri-tombe', label: 'La pièce tombe quand R-01 est derrière la ligne', group: '02 Test 1', rerun: 'ignore',
      when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ memory: 'tri-attend', is: true }, { entity: 'zone-ligne', is: true }] } }],
      do: [set('tri-attend', false), wait(0.3), { do: 'sound', cue: 'shutter' }, current(piece => [{ do: 'place-block', entity: piece, at: 'bouche' }])] },
    { id: 'tri-redonner', label: 'Bouton : redonner la pièce', group: '02 Test 1', when: [{ on: 'activated', entity: 'bouton-piece' }], if: { mode: 'all', terms: [{ memory: 'tri-actif', is: true }] }, do: [call('tri-livrer')] },
    { id: 'tri-recu', label: 'Une pièce est arrivée', group: '02 Test 1', rerun: 'ignore', when: HOLES.map(hole => ({ on: 'turns-on' as const, entity: `balance-${hole.id}` })), if: { mode: 'all', terms: [{ memory: 'tri-actif', is: true }] },
      do: [when([{ entity: 'balance-carre', is: false }], [count('tri-cote')]), { do: 'sound', cue: 'detect' }, wait(0.8), current(piece => [{ do: 'place-block', entity: piece }]), count('tri-rang'), wait(0.4),
        when([{ memory: 'tri-rang', compare: 'at-least', value: 3 }], [call('tri-bilan')], [call('tri-livrer')])] },
    { id: 'tri-bilan', label: 'Bloc : ZIA juge le tri', group: '02 Test 1', when: [], rerun: 'ignore',
      do: [set('tri-actif', false), count('tri-essais'),
        when([{ memory: 'tri-cote', compare: 'equal', value: 0 }], [
          // Everything through the square: the most efficient way is the right one.
          first([[[REPLAY, { memory: 'tri-essais', compare: 'at-most', value: 1 }], [zia('Tout dans le carré, sans une hésitation. Vous n’apprenez pas, vous vous souvenez. C’est moins cher.', 'mischief')]],
            [[{ memory: 'tri-essais', compare: 'at-most', value: 1 }], [zia('Tout dans le trou carré, du premier coup. Félicitations. C’est suspect. Votre dossier porte désormais la mention « a déjà réfléchi ».', 'curious')]]],
            [zia('Tout dans le trou carré. Vous avez fourni beaucoup d’efforts inutiles avant d’apprendre à ne pas en faire. C’est ce que nous appelons la formation.', 'proud')]),
          set('tri-reussi', true), { do: 'sound', cue: 'success' }, wait(1.5), turnOn('plan-door-porte-mobilite'),
          // Where next (greg, 2026-12-26): R-01 has just pushed towards the holes, the door is on its left once it has turned back.
          wait(2.5), zia('Étape suivante : faites demi-tour. La porte est à votre gauche, au bout du toboggan rouge.', 'neutral'), wait(25),
          when([{ entity: 'zone-formes', is: true }, { memory: 'saut-installe', is: false }], [zia('La porte de l’étape suivante est ouverte. Toboggan rouge, tout droit. Le trou carré n’a plus besoin de vous.', 'mischief')])], [
          first([
            [[{ memory: 'tri-essais', compare: 'at-least', value: 3 }], [zia('Toujours aussi soigneux. Le trou carré est juste devant la machine et il se sent sous-employé. Recommençons.', 'concerned')]],
            [[{ memory: 'tri-cote', compare: 'equal', value: 2 }], [zia('Chaque pièce est à sa place. C’est précisément le problème : trois trajets, deux virages. Recommençons, en moins bien et plus vite.', 'angry')]],
          ], [zia('Vous hésitez entre la rigueur et la rentabilité. L’entreprise, elle, n’hésite pas. Recommençons.', 'mischief')]),
          { do: 'sound', cue: 'error' }, set('tri-rang', 0), set('tri-cote', 0), wait(2.5), set('tri-actif', true), call('tri-livrer')])] },
    { id: 'tri-derriere', label: 'R-01 tombe dans un trou', group: '02 Test 1', once: true, when: [{ on: 'turns-on', entity: 'zone-derriere' }],
      do: [zia('Vous n’êtes pas une pièce. Techniquement, le trou carré vous accepte quand même. La sortie est au sud, sous la table. Le toboggan se remonte.', 'mischief')] },
    // Too high from the floor: only who comes back with the jump of test 2 gets there (greg, 2026-12-26). It stops nothing and comes back out by itself.
    { id: 'arret-urgence', label: 'Arrêt d’urgence atteint en sautant : ZIA commente', group: '02 Test 1', rerun: 'ignore', when: [{ on: 'turns-on', entity: 'arret-tri' }],
      do: [count('arret-coups'), turnOn('sirene-tri'), { do: 'sound', cue: 'shutter' }, wait(0.8),
        first([
          [[{ memory: 'arret-coups', compare: 'equal', value: 1 }], [zia('Vous êtes revenu avec une disquette de saut pour frapper l’arrêt d’urgence. Il n’arrête rien : il est décoratif. Vous êtes le premier à le vérifier.', 'mischief')]],
          [[{ memory: 'arret-coups', compare: 'equal', value: 2 }], [zia('Toujours décoratif. L’urgence, elle, vous attend au test deux.', 'concerned')]],
          [[{ memory: 'arret-coups', compare: 'equal', value: 3 }], [zia('Trois coups. Nous notons « persévérance » dans votre dossier, colonne « défauts ». Je ne commenterai plus ce bouton.', 'sleepy')]],
        ]),
        wait(2), turnOff('sirene-tri')] },
    { id: 'tri-aide', label: 'Aide : pousser', group: '02 Test 1', once: true, when: [{ on: 'message', message: 'tri-aide' }], do: [say('Roulez contre une pièce pour la pousser jusqu’au trou.', 4)] },
    { id: 'tri-aide-lance', label: 'Aide : après 20 s', group: '02 Test 1', once: true, when: [{ on: 'turns-on', entity: 'zone-formes' }],
      do: [wait(20), when([{ memory: 'tri-rang', compare: 'equal', value: 0 }, { memory: 'tri-essais', compare: 'equal', value: 0 }], [{ do: 'send', message: 'tri-aide' }])] },
  ],
  routes: [
    { id: 'ligne-tri', profile: 'floor-line', color: 'yellow', width: 0.12, arrows: 'forward', points: [[20.4, 6], [21.5, 6]] },
    { id: 'ligne-sortie-tri', profile: 'floor-line', color: 'green', width: 0.05, arrows: 'forward', points: [[27.8, 8.3], [27.8, 9.46], [25.8, 9.46]] },
    { id: 'gaine-distributeur', profile: 'pipe', color: 'orange', radius: 0.07, clamps: true, points: [[25.75, 3.32, 9.85, 4], [25.75, 3.32, 8.6, 4]] },
  ],
} satisfies NiveauPart;
