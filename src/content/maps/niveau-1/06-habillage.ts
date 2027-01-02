// Level 1, how the rooms are dressed (greg, 2026-12-25; docs/183, « L'habillage »): one identity a
// room, on its walls, its floor and its ceiling. Nothing here is played, and the path of R-01 stays free: what is solid
// stands along the walls or beside what already stopped it.
import { shapedLight } from '../../light-shapes';
import { floorPlanSchema, type Entity } from '../../room';
import { SLIDE, TABLE } from './02-formes';
import { box, niveau1Plan, painted, sign, shutPlates, SHUT_DOORS, type NiveauPart } from './commun';
import { band, form, framed, glow, hung, round, symbol } from './surfaces';

type Kit = Parameters<NiveauPart['entities']>[0];

/** The store: open capsules in the dark, and the only way out drawn in light. */
function stockage({ put, add }: Kit) {
  put('kit:hanging-cables', 'cables-pendants-1', 'Câbles arrachés', [2.8, 4.5], { position: [2.8, 2.4, 3.3] });
  put('kit:hanging-cables', 'cables-pendants-2', 'Câbles arrachés', [4.6, 5.4], { position: [4.6, 2.4, 5.4] }, 1);
  add(
    { ...painted('sol-expedition', 'EXPÉDITION', [4.95, 5.05], [0.2, 0.9], '#e6dcc0'), yaw: 3 },
    symbol('danger-charge', 'Danger électrique', 'bolt', [5.915, 1.95, 3.75], 'west', 0.26, '#f2b632'),
  );
}

/** The hall: its desk and its panelling for people, a brand-new lit stand for robots. */
function accueil({ put, add }: Kit) {
  add(
    // West, seen on the way back only: the two eras face to face.
    sign('ouest-bienvenue', 'BIENVENUE AUX ROBOTS', [6.085, 2.5, 7.15], 'east', [3, 0.34], { background: '#d8452e', color: '#ffe9a8' }),
    // Behind the desk: what the place was proud of.
    framed('photo-equipe', 'L’équipe d’accueil (remerciée)', 'team-photo', [6.085, 1.75, 3.2], 'east', [0.7, 0.48]),
    sign('photo-equipe-nom', 'Notre équipe d’accueil, 1994 - 1994', [6.085, 1.44, 3.2], 'east', [0.7, 0.08], { background: '#c9992e', color: '#2a1d08' }),
  );
  put('kit:cast-iron-radiator', 'radiateur', 'Radiateur froid', [19.86, 3.55], {}, 3);
}

const TOYS = { red: '#d8452e', blue: '#2f7fd0', green: '#3f9a4a', yellow: '#f2b632', violet: '#8a5bb0', orange: '#e98a3c' } as const;
/** Test 1: a nursery at the scale of an industry. */
function formes({ add }: Kit) {
  add(
    // The three shapes, as big as a door, in the colours of their holes and on the far wall in the same order: nothing here says another rule.
    ...([['circle', 'red', 4.2], ['square', 'blue', 6], ['triangle', 'green', 7.8]] as const).map(([name, tint, z], k) => symbol(`mur-est-${k + 1}`, 'Forme peinte', name, [29.915, 1.75, z], 'west', 1.35, TOYS[tint])),
    ...([['triangle', 'green', 3.4], ['circle', 'red', 8.4]] as const).map(([name, tint, z], k) => symbol(`mur-ouest-${k + 1}`, 'Forme peinte', name, [20.085, 1.75, z], 'east', 1.2, TOYS[tint])),
    ...([['square', 'blue', 21.4], ['circle', 'red', 27], ['triangle', 'green', 28.7]] as const).map(([name, tint, x], k) => symbol(`mur-sud-${k + 1}`, 'Forme peinte', name, [x, 1.95, 9.915], 'north', 1.1, TOYS[tint])),
    // On the panel of the table, at the height of R-01.
    ...([['circle', 'red', 2.95], ['square', 'blue', 3.75], ['triangle', 'green', 4.6]] as const).map(([name, tint, z], k) => symbol(`table-forme-${k + 1}`, 'Forme peinte', name, [24.592, 0.24, z], 'west', 0.38, TOYS[tint])),
    // Under the table, for who falls in.
    sign('sous-table', 'SOUS LA TABLE : HORS SUJET', [29.13, 0.27, 5.25], 'west', [1.7, 0.2], { background: '#22262a', color: '#ffd84d' }),
    sign('sous-table-sortie', '← SORTIE DU HORS SUJET', [24.67, 0.27, 6.4], 'east', [1.6, 0.16], { background: '#1e8a4c' }),
    ...[0, 1, 2].map(k => box(`toboggan-bande-${k + 1}`, 'Bande du toboggan', [SLIDE.x, TABLE.top * (0.2 + k * 0.3) + 0.008, SLIDE.z1 - (0.2 + k * 0.3) * (SLIDE.z1 - SLIDE.z0)], [0.8, 0.03, 0.1], '#fff6dc', { solid: false, surface: { material: 'plaster', tint: '#fff6dc' } })),
  );
}

/** The heights written on the walls of the gymnasium (m). */
const HEIGHTS = [2, 4, 6, 8, 10];
/** Test 2: the gymnasium, its padded walls, its mats, its slogans; the heights are written on the walls. */
function mobilite({ put, add }: Kit) {
  // Wall bars; a bench for the substitutes.
  put('kit:wall-bars', 'espalier', 'Espalier', [24.2, 27.86], { position: [24.2, 1.25, 27.86], size: [2.06, 2.5, 0.12], solid: false }, 2);
  put('kit:gym-bench', 'banc-remplacants', 'Banc des remplaçants', [20.42, 12.2], { position: [20.42, 0.21, 12.2], size: [0.34, 0.42, 2] }, 1);
  add(
    ...HEIGHTS.flatMap(y => [
      sign(`hauteur-est-${y}`, `${y} m`, [37.915, y + 0.17, 12.2], 'west', [0.5, 0.22], { background: '#e6ebee', color: '#1d2730' }),
      sign(`hauteur-sud-${y}`, `${y} m`, [23, y + 0.17, 27.915], 'north', [0.5, 0.22], { background: '#e6ebee', color: '#1d2730' }),
    ]),
    // The motto of the house.
    ...([[30.6, 12, 'PLUS HAUT'], [21.6, 12.6, 'PLUS VITE'], [30.6, 19, 'PLUS REMPLAÇABLE']] as const).map(([x, z, text], k) => hung(`banniere-${k + 1}`, text, [x, 9.4, z], 'north', [2.5, 0.56], 12.6, { background: ['#d8452e', '#2f7fd0', '#3f9a4a'][k]! })),
  );
}

/** Test 3: the court of the direction. Dark wood, dark red, a table of judges who did not come. */
function observation({ put, add }: Kit) {
  add(
    form('rideau-direction', 'Rideau de la direction', 'curtain', { w: 3.9, h: 3.54, open: 0.8 }, [15, 1.82, 12.14], '#c22c34', { surface: undefined } as Partial<Entity>),
    framed('courbe-recales', 'Candidats recalés, par heure', 'chart', [10.085, 1.8, 13.1], 'east', [1.2, 0.8], 'metal'),
    sign('courbe-recales-nom', 'CANDIDATS RECALÉS', [10.085, 1.3, 13.1], 'east', [1.2, 0.14], { background: '#7a2420', color: '#ffe9a8' }),
    sign('silence', 'SILENCE\nON VOUS JUGE', [10.085, 1.8, 16.9], 'east', [1.3, 0.5], { background: '#7a2420', color: '#ffe9a8' }),
    sign('sortie-jugee', 'SORTIE DES CANDIDATS JUGÉS', [10.085, 2.4, 15], 'east', [2, 0.2], { background: '#22262a' }),
  );
  for (const [k, z] of [12.75, 13.3].entries()) put('kit:filing-cabinet', `dossiers-${k + 1}`, 'Dossiers des candidats (vides, à charge)', [10.4, z], {}, 1);
}

/** The party store: lights that still work, a cake, presents for nobody. */
function fete({ put, add }: Kit) {
  put('kit:party-cake', 'gateau', 'Gâteau (en plâtre)', [2.1, 13.25]);
  for (const [k, [x, z, size, color]] of ([[2.95, 13.8, 0.42, '#2f7fd0'], [3.4, 13.85, 0.3, '#d8452e'], [1.4, 13.6, 0.26, '#3f9a4a']] as const).entries()) put('kit:gift-box', `cadeau-${k + 1}`, 'Cadeau (vide)', [x, z], { position: [x, size * 0.575, z], size: [size, size * 1.15, size], color });
  add(
    // The stage curtain, open on the screen.
    form('rideau-scene', 'Rideau de scène', 'curtain', { w: 6, h: 3, open: 1, rod: 0 }, [-3.87, 1.6, 14], '#a8433f', { yaw: 1, size: [0.11, 3, 6], surface: undefined } as Partial<Entity>),
    // East, on each side of the door: the parties of before.
    ...([[11.5, 'FÊTE 1998'], [13.2, 'FÊTE 2004'], [17.2, 'FÊTE 2011 (dernière)']] as const).flatMap(([z, year], k) => [
      framed(`souvenir-${k + 1}`, `Photo souvenir · ${year}`, 'team-photo', [9.913, 2.2, z], 'west', [1, 0.7]),
      sign(`souvenir-nom-${k + 1}`, year, [9.913, 1.74, z], 'west', [0.8, 0.13], { background: '#c9992e', color: '#2a1d08', font: 'serif' }),
    ]),
    sign('gateau-mot', 'BRAVO [NOM DU CANDIDAT]', [2.1, 0.24, 13.531], 'south', [0.76, 0.16], { background: '#d8452e' }),
  );
}

/** A garland of lights between two walls: it hangs a little. */
const lights = (rank: number, x0: number, x1: number, color: 'warm' | 'amber') => glow(`guirlande-lumiere-${rank}`, 'ceiling',
  [0, 1, 2, 3, 4, 5, 6].map(k => [x0 + (x1 - x0) * k / 6, 3.95 - 0.55 * Math.sin(Math.PI * k / 6), 10.12 + 9.76 * k / 6] as const), color, 0.03, 0.4);
const PLAN = floorPlanSchema.parse(niveau1Plan());

export default {
  entities: kit => { for (const dress of [stockage, accueil, formes, mobilite, observation, fete]) dress(kit); kit.add(...shutPlates(SHUT_DOORS)); },
  routes: [
    // ---- Store: the way out in light.
    shapedLight(PLAN, 'contour-sortie-basse', { kind: 'door', door: 'passage-bas', room: 'stockage' }, { color: 'green', radius: 0.012 }),
    // ---- Waiting room: the new side glows, the old one has a painted line and the marks of its queue.
    glow('led-robots', 'south', round('accueil', 1.08, [['west', 5.4, 8.9], ['south', 6.1, 19.9], ['east', 8.9, 6.75]]), 'blue', 0.02),
    glow('led-robots-sol', 'floor', [[6.1, 0.004, 5.45], [19.9, 0.004, 5.45]], 'blue', 0.012),
    { id: 'usure-attente', profile: 'floor-line', style: 'steps', width: 0.6, strength: 0.45, points: [[12, 1.5], [13.6, 1.75], [14.3, 1.5]] },
    // ---- Test 1.
    glow('sous-table-nord', 'north', [[24.7, 0.44, 2.56], [29.1, 0.44, 2.56]], 'warm', 0.015),
    // ---- Test 2: heights on the walls, lines of the court.
    ...HEIGHTS.map(y => band(`hauteur-ligne-${y}`, 'east', round('mobilite', y, [['east', 10.1, 27.9], ['south', 37.9, 20.1]]), 'white', 0.02, 'dashes')),
    { id: 'terrain-bord', profile: 'floor-line', color: 'white', width: 0.06, points: [[20.7, 10.7], [37.3, 10.7], [37.3, 27.3], [20.7, 27.3], [20.7, 10.7]] },
    // ---- Test 3: a red glow at the foot of the panelling, the ring of the stand.
    ...(['north', 'south'] as const).map(side => shapedLight(PLAN, `lueur-${side}`, { kind: 'room', room: 'observation', height: 0.05, sides: [side] }, { color: 'red', radius: 0.012 })),
    shapedLight(PLAN, 'anneau-estrade', { kind: 'circle', radius: 1.08, face: 3 }, { color: 'red', radius: 0.014 }, [15, 0.012, 15.2]),
    // ---- Party: the lights still work.
    lights(1, -1.5, -0.4, 'warm'), lights(2, 1.6, 2.6, 'amber'), lights(3, 4.9, 5.6, 'warm'), lights(4, 8.1, 8.6, 'amber'),
    glow('rampe-scene', 'east', [[-0.895, 0.1, 11.4], [-0.895, 0.1, 16.6]], 'warm', 0.025, 0.3),
  ],
} satisfies NiveauPart;
