// Level 1, room 02: test 1, the sorting (docs/183). The machine delivers a cube, a round piece and a
// triangle, one at a time, right in front of the square opening, which takes them all. Sorting by
// shape works too, but ZIA finds it inefficient and starts again.
import { say, turnOn } from '../../demos/demo-kit';
import type { Entity } from '../../room';
import { add as count, box, call, first, painted, paper, platform, poster, REPLAY, set, sign, wait, when, zia, zone, type NiveauPart, type Step } from './commun';

/** Where a piece comes down (x, z): straight on, the square opening. */
export const DROP = [23.4, 6] as const;
/** The bench: a wall across the room with its three openings. */
export const BENCH_X = 28;
export const HOLES = [
  { id: 'carre', label: 'Carré', symbol: 'square', z: 6, width: 0.64, tint: '#3f6ea8' },
  { id: 'rond', label: 'Rond', symbol: 'circle', z: 4.1, width: 0.46, tint: '#a8433f' },
  { id: 'triangle', label: 'Triangle', symbol: 'triangle', z: 7.9, width: 0.37, tint: '#4f8a4a' },
] as const;
/** The three pieces, in the order they come: the cube is wider than the two small openings. */
export const PIECES = [
  { id: 'piece-cube', label: 'Pièce · cube', size: 0.5, color: '#5b8fd0' },
  { id: 'piece-ronde', label: 'Pièce · ronde', size: 0.36, color: '#d0605b', form: { shape: 'cylinder', params: { r: 0.18, h: 0.36, n: 16 } } },
  { id: 'piece-triangle', label: 'Pièce · triangle', size: 0.28, color: '#6cb064', form: { shape: 'prism', params: { r: 0.17, h: 0.28, n: 3 } } },
] as const;

/** Something for the piece being sorted (`tri-rang`: 0 to 2). */
const current = (steps: (piece: string) => Step[]): Step => first([0, 1].map(rank => [[{ memory: 'tri-rang', compare: 'equal', value: rank }], steps(PIECES[rank]!.id)] as const), steps(PIECES[2].id));
const HEAD = 0.6;
const TOP = 0.95;

export default {
  memories: [
    { id: 'tri-actif', label: 'Tri : le test est en cours', kind: 'flag', initial: false },
    { id: 'tri-rang', label: 'Tri : pièce en cours (0 à 2)', kind: 'counter', min: 0, max: 3, initial: 0 },
    { id: 'tri-cote', label: 'Tri : pièces rangées par forme', kind: 'counter', min: 0, max: 3, initial: 0 },
    { id: 'tri-essais', label: 'Tri : essais', kind: 'counter', min: 0, max: 99, initial: 0 },
    { id: 'tri-reussi', label: 'Test 1 réussi', kind: 'flag', initial: false },
  ],
  entities: ({ put, add }) => {
    // ---- The bench: the wall between the openings, the band over them, a shelf along the top.
    const holes = [...HOLES].sort((a, b) => a.z - b.z);
    let from = 2.075;
    holes.forEach((hole, k) => {
      const to = hole.z - hole.width / 2;
      add(box(`banc-pan-${k + 1}`, 'Banc de tri', [BENCH_X, HEAD / 2, (from + to) / 2], [0.15, HEAD, to - from], '#8d979c'));
      from = hole.z + hole.width / 2;
    });
    add(box('banc-pan-4', 'Banc de tri', [BENCH_X, HEAD / 2, (from + 9.925) / 2], [0.15, HEAD, 9.925 - from], '#8d979c'),
      box('banc-bandeau', 'Bandeau du banc de tri', [BENCH_X, (HEAD + TOP) / 2, 6], [0.17, TOP - HEAD, 7.85], '#2c343a'));
    for (const hole of HOLES) {
      add({ id: `symbole-${hole.id}`, label: `Ouverture · ${hole.label}`, position: [BENCH_X - 0.095, 0.775, hole.z], size: [0.01, 0.28, 0.28], color: '#ffffff', solid: false,
        mechanism: { type: 'decal', facing: '-x', content: 'symbol', symbol: hole.symbol, textStyle: { font: 'sans', bold: true, align: 'center', background: hole.tint }, frame: 'none', clue: true, reveal: 'always' } } as Entity);
      for (const side of [-1, 1]) add(box(`cadre-${hole.id}-${side < 0 ? 'g' : 'd'}`, 'Cadre d’ouverture', [BENCH_X, HEAD / 2, hole.z + side * (hole.width / 2 + 0.03)], [0.19, HEAD, 0.05], hole.tint, { solid: false }));
      // Behind: a belt takes the piece to its tray, whose scale says it came.
      put('floor-belt', `tapis-${hole.id}`, `Tapis de réception · ${hole.label}`, [28.64, hole.z], { position: [28.64, 0.025, hole.z], size: [1.1, 0.05, 0.7], mechanism: { type: 'conveyor', axis: 'x', speed: 0.7, acceleration: 4, on: true } });
      put('weight-plate', `balance-${hole.id}`, `Balance · ${hole.label}`, [29.5, hole.z], { size: [0.6, 0.04, 0.8], mechanism: { type: 'weight-plate', threshold: 1 } });
      put('kit:signal-lamp', `voyant-${hole.id}`, `Voyant · ${hole.label}`, [BENCH_X, hole.z], { position: [BENCH_X, TOP + 0.08, hole.z], mechanism: { type: 'lamp' } });
    }
    add(box('butee-bacs', 'Butée des bacs', [29.86, 0.3, 6], [0.1, 0.6, 7.85], '#d8a820'));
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
        ...('form' in piece ? { form: piece.form } : {}), surface: { material: 'painted', tint: piece.color },
        mechanism: { type: 'push-block', weight: 2 }, physics: { gravity: true } } as unknown as Entity);
    });
    add({ id: 'bouche', label: 'Bouche du distributeur', position: [x, 2, z], size: [0.1, 0.02, 0.1], color: '#22262a', solid: false } as Entity);
    // ---- Around: the desk to call the piece again, the paperwork, the safety of nobody.
    put('kit:control-console', 'pupitre-tri', 'Pupitre du test', [21.4, 3], {}, 1);
    put('timed-button', 'bouton-piece', 'Bouton « Redonner la pièce »', [21.9, 4.6], { position: [21.9, 0.35, 4.6], mechanism: { type: 'timed-button', seconds: 1 } }, 3);
    add(box('borne-piece', 'Borne du bouton', [22, 0.25, 4.6], [0.12, 0.5, 0.24], '#46505a'),
      sign('bouton-piece-texte', 'REDONNER\nLA PIÈCE', [21.93, 0.62, 4.6], 'west', [0.34, 0.18], { background: '#22262a' }));
    put('kit:strobe-siren', 'sirene-tri', 'Avertisseur', [BENCH_X, 9.6], { position: [BENCH_X, TOP + 0.13, 9.6] });
    put('kit:parts-bin', 'bac-1', 'Bac de pièces refusées', [22, 9.3], {}, 2);
    put('kit:stacked-boxes', 'cartons-tri', 'Cartons de triangles (surplus)', [27.2, 9.2]);
    put('kit:pallet', 'palette-tri', 'Palette', [26.4, 2.9]);
    put('kit:cardboard-box', 'carton-palette', 'Carton de ronds', [26.3, 2.9], { position: [26.3, 0.3, 2.9] });
    put('kit:emergency-stop', 'arret-tri', 'Arrêt d’urgence (décoratif)', [22, 2.14], { position: [22, 1, 2.14] });
    add(
      sign('test-1', 'TEST 1 · CHAQUE CHOSE À SA PLACE', [24.6, 2.6, 2.085], 'south', [3.6, 0.36]),
      sign('test-1-regle', 'Déposez chaque pièce\ndans l’ouverture qui convient.', [24.6, 2.25, 2.085], 'south', [3.6, 0.2], { background: '#e6ebee', color: '#22313c' }),
      paper('productivite', 'PRODUCTIVITÉ', ['Objectif : 100 %', 'Réalisé : 100 %', 'Conclusion : l’objectif', 'était trop bas.'], [22.8, 1.4, 2.085], 'south', [0.46, 0.62]),
      poster('affiche-cible', 'agir-cible', [26.9, 1.5, 2.085], 'south'),
      poster('affiche-cadence', 'agir-cadence-jaune', [22.6, 1.6, 9.915], 'north'),
      painted('sol-tri', 'PIÈCES', [23.4, 7.1], [0.9, 0.22], '#ffd84d'),
      // In the back of the bench: R-01 folded gets through the square opening too.
      zone('zone-derriere', 'Zone · derrière le banc', [29, 0.5, 6], [1.5, 1, 7.6]),
      platform('estrade-pupitre', 'Estrade', [21.4, 3], 0.06, { w: 1.3, d: 1.3, h: 0.06, edge: 2, style: 4 }),
    );
  },
  links: HOLES.map(hole => ({ from: `balance-${hole.id}`, to: `voyant-${hole.id}` })),
  reactions: [
    { id: 'tri-debut', label: 'Test 1 : début', group: '02 Test 1', once: true, when: [{ on: 'turns-on', entity: 'zone-formes' }],
      do: [when([REPLAY], [zia('Test un. Vous connaissez l’ouverture. Nous faisons semblant de regarder ailleurs.', 'mischief')],
        [wait(0.6), zia('Test un : le tri. La machine vous confie une pièce. Vous lui trouvez une place.', 'neutral'), wait(2.5)]), set('tri-actif', true), call('tri-livrer')] },
    { id: 'tri-livrer', label: 'Bloc : livrer la pièce en cours', group: '02 Test 1', when: [], rerun: 'ignore',
      do: [{ do: 'sound', cue: 'shutter' }, current(piece => [{ do: 'place-block', entity: piece, at: 'bouche' }])] },
    { id: 'tri-redonner', label: 'Bouton : redonner la pièce', group: '02 Test 1', when: [{ on: 'activated', entity: 'bouton-piece' }], if: { mode: 'all', terms: [{ memory: 'tri-actif', is: true }] }, do: [call('tri-livrer')] },
    { id: 'tri-recu', label: 'Une pièce est arrivée', group: '02 Test 1', rerun: 'ignore', when: HOLES.map(hole => ({ on: 'turns-on' as const, entity: `balance-${hole.id}` })), if: { mode: 'all', terms: [{ memory: 'tri-actif', is: true }] },
      do: [when([{ entity: 'balance-carre', is: false }], [count('tri-cote')]), { do: 'sound', cue: 'detect' }, wait(0.8), current(piece => [{ do: 'place-block', entity: piece }]), count('tri-rang'), wait(0.4),
        when([{ memory: 'tri-rang', compare: 'at-least', value: 3 }], [call('tri-bilan')], [call('tri-livrer')])] },
    { id: 'tri-bilan', label: 'Bloc : ZIA juge le tri', group: '02 Test 1', when: [], rerun: 'ignore',
      do: [set('tri-actif', false), count('tri-essais'),
        when([{ memory: 'tri-cote', compare: 'equal', value: 0 }], [
          // Everything through the square: the most efficient way is the right one.
          first([[[REPLAY, { memory: 'tri-essais', compare: 'at-most', value: 1 }], [zia('Tout dans le carré, sans une hésitation. Vous n’apprenez pas, vous vous souvenez. C’est moins cher.', 'mischief')]],
            [[{ memory: 'tri-essais', compare: 'at-most', value: 1 }], [zia('Tout dans l’ouverture carrée, du premier coup. Félicitations. C’est suspect. Votre dossier porte désormais la mention « a déjà réfléchi ».', 'curious')]]],
            [zia('Tout dans l’ouverture carrée. Vous avez fourni beaucoup d’efforts inutiles avant d’apprendre à ne pas en faire. C’est ce que nous appelons la formation.', 'proud')]),
          set('tri-reussi', true), { do: 'sound', cue: 'success' }, wait(1.5), turnOn('plan-door-porte-mobilite')], [
          first([
            [[{ memory: 'tri-essais', compare: 'at-least', value: 3 }], [zia('Toujours aussi soigneux. L’ouverture carrée est juste devant la machine et elle se sent sous-employée. Recommençons.', 'concerned')]],
            [[{ memory: 'tri-cote', compare: 'equal', value: 3 }], [zia('Chaque pièce est à sa place. C’est précisément le problème : trois trajets, trois virages. Recommençons, en moins bien et plus vite.', 'angry')]],
          ], [zia('Vous hésitez entre la rigueur et la rentabilité. L’entreprise, elle, n’hésite pas. Recommençons.', 'mischief')]),
          { do: 'sound', cue: 'error' }, set('tri-rang', 0), set('tri-cote', 0), wait(2.5), set('tri-actif', true), call('tri-livrer')])] },
    { id: 'tri-derriere', label: 'R-01 passe par l’ouverture', group: '02 Test 1', once: true, when: [{ on: 'turns-on', entity: 'zone-derriere' }],
      do: [zia('Vous n’êtes pas une pièce. Techniquement, l’ouverture carrée vous accepte quand même.', 'mischief')] },
    { id: 'tri-aide', label: 'Aide : pousser', group: '02 Test 1', once: true, when: [{ on: 'message', message: 'tri-aide' }], do: [say('Roulez contre une pièce pour la pousser.', 4)] },
    { id: 'tri-aide-lance', label: 'Aide : après 20 s', group: '02 Test 1', once: true, when: [{ on: 'turns-on', entity: 'zone-formes' }],
      do: [wait(20), when([{ memory: 'tri-rang', compare: 'equal', value: 0 }, { memory: 'tri-essais', compare: 'equal', value: 0 }], [{ do: 'send', message: 'tri-aide' }])] },
  ],
  routes: [
    { id: 'ligne-tri', profile: 'floor-line', color: 'yellow', width: 0.12, arrows: 'forward', points: [[24, 6], [27.6, 6]] },
    { id: 'ligne-tri-rond', profile: 'floor-line', color: 'red', width: 0.05, style: 'dashed', points: [[24.4, 5.6], [24.4, 4.1], [27.6, 4.1]] },
    { id: 'ligne-tri-triangle', profile: 'floor-line', color: 'green', width: 0.05, style: 'dashed', points: [[24.4, 6.4], [24.4, 7.9], [27.6, 7.9]] },
    { id: 'case-livraison', profile: 'floor-line', color: 'yellow', width: 0.12, style: 'hazard', points: [[22.95, 5.55], [23.85, 5.55], [23.85, 6.45], [22.95, 6.45], [22.95, 5.55]] },
    { id: 'gaine-distributeur', profile: 'pipe', color: 'orange', radius: 0.07, clamps: true, points: [[23.4, 3.32, 9.85, 4], [23.4, 3.32, 8.6, 4]] },
  ],
} satisfies NiveauPart;
