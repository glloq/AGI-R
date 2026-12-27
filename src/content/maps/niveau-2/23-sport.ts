// Level 2, room 23, test 06: the legs R-01 has not got. A long circuit between low walls, with a
// right-angled turn every few metres (greg, 2026-12-27): a straight with three barriers, bends up to
// the STOP cell, then back through two rows of cones to a timed door and a low passage. Two countdowns, on the
// player's screen: up to the stop, then up to the door. The time is counted by the world (30 steps a
// second whatever the display does).
import { piece, turnOff, turnOn } from '../../demos/demo-kit';
import type { Entity } from '../../room';
import { pushPreset } from '../../push-presets';
import { add as plus, call, first, painted, poster, set, sign, wait, when, zia, zone, type NiveauPart, type Step } from '../niveau-1/commun';
import { cladding, mockDoor } from '../niveau-1/surfaces';
import { box, COURSE_LIMITS, INK, NAVY, PAPER, ROOMS, YELLOW } from './commun';

/** The room is a grid of square cells: its corner, the side of a cell (m), columns and rows. */
const GRID = { x: 0, z: 14, side: 2, columns: 12, rows: 5 } as const;
type Cell = readonly [column: number, row: number];
export const cell = ([column, row]: Cell) => [GRID.x + (column + 0.5) * GRID.side, GRID.z + (row + 0.5) * GRID.side] as const;
/**
 * The circuit, corner by corner. A wall stands wherever it does not pass, so there is no way to cut it.
 *
 *            0  1  2  3  4  5  6  7  8  9 10 11
 *     z 14   in from test 05 ←─┘  ┌──┐  ┌──┐  ┌──┐
 *     z 16   mark ───────────┐  │  │  │  │  │  │
 *     z 18   end ←┐  (stand)   └──┘  └──┘  └──┘  STOP
 *     z 20   ▬▬   │        ┌────────┐        │
 *     z 22   out  └────────┘        └────────┘
 */
export const LEG_1: readonly Cell[] = [[1, 1], [5, 1], [5, 2], [6, 2], [6, 0], [7, 0], [7, 2], [8, 2], [8, 0], [9, 0], [9, 2], [10, 2], [10, 0], [11, 0], [11, 2]];
export const LEG_2: readonly Cell[] = [[11, 2], [11, 4], [8, 4], [8, 3], [5, 3], [5, 4], [2, 4], [2, 2]];
/** The cells of a leg, one by one. */
const cellsOf = (leg: readonly Cell[]): Cell[] => leg.flatMap(([column, row], k) => {
  const [c0, r0] = leg[Math.max(0, k - 1)]!, steps = Math.max(Math.abs(column - c0), Math.abs(row - r0));
  return k ? Array.from({ length: steps }, (_, i): Cell => [c0 + (column - c0) * (i + 1) / steps, r0 + (row - r0) * (i + 1) / steps]) : [[column, row]];
});
const PATH = [...cellsOf(LEG_1), ...cellsOf(LEG_2).slice(1)];
/** Open rooms round the circuit: the way in with the mark, the way out after the timed door. */
const WAY_IN: readonly Cell[] = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [0, 1], [1, 1]];
const WAY_OUT: readonly Cell[] = [[0, 2], [1, 2], [0, 3], [1, 3], [0, 4], [1, 4]];
/** After a failure these partitions sink: from anywhere, straight back to the mark. Between two cells. */
export const RETURNS: readonly (readonly [Cell, Cell])[] = [...[5, 6, 7, 8, 9, 10].map(column => [[column, 1], [column + 1, 1]] as const), ...[5, 7].map(column => [[column, 2], [column, 3]] as const), [[2, 1], [2, 2]]];
/** Ahead of two corners of the way back, a recess instead of a wall: the cone R-01 pushes straight on goes in there, out of the lane. */
export const RECESSES: readonly (readonly [Cell, Cell])[] = [[[8, 4], [7, 4]], [[5, 3], [4, 3]]];
const TIMED_EDGE = [[1, 2], [2, 2]] as const;
const same = ([a, b]: Cell, [c, d]: Cell) => a === c && b === d;
const pair = (list: readonly (readonly [Cell, Cell])[], a: Cell, b: Cell) => list.some(([p, q]) => (same(p, a) && same(q, b)) || (same(p, b) && same(q, a)));
/** What stands between two neighbours: nothing, a wall, or a gate. */
const between = (a: Cell, b: Cell): 'open' | 'wall' | 'gate' => {
  if (pair(RETURNS, a, b) || pair([TIMED_EDGE], a, b)) return 'gate';
  if (pair(RECESSES, a, b)) return 'open';
  const used = (item: Cell) => [...PATH, ...WAY_IN, ...WAY_OUT].some(other => same(other, item));
  if (!used(a) && !used(b)) return 'open';
  if (PATH.some((item, k) => k > 0 && pair([[PATH[k - 1]!, item]], a, b))) return 'open';
  return [WAY_IN, WAY_OUT].some(place => place.some(item => same(item, a)) && place.some(item => same(item, b))) ? 'open' : 'wall';
};

const HIGH = 0.95, THICK = 0.12;
/** The walls of the circuit [x0, x1, z0, z1], as few boxes as possible: those along x run whole, those along z stop against them. */
export const WALLS: readonly (readonly [number, number, number, number])[] = (() => {
  const { x, z, side, columns, rows } = GRID, half = THICK / 2, out: [number, number, number, number][] = [];
  const along = (column: number, row: number) => row > 0 && row < rows && column >= 0 && column < columns ? between([column, row - 1], [column, row]) : 'open';
  const across = (column: number, row: number) => row >= 0 && row < rows ? between([column - 1, row], [column, row]) : 'open';
  for (let row = 1; row < rows; row++) for (let from = 0; from < columns; from++) {
    if (along(from, row) !== 'wall') continue;
    let to = from;
    while (along(to + 1, row) === 'wall') to++;
    out.push([from ? x + from * side - half : 0.08, to + 1 < columns ? x + (to + 1) * side + half : x + columns * side - 0.08, z + row * side - half, z + row * side + half]);
    from = to;
  }
  for (let column = 1; column < columns; column++) for (let from = 0; from < rows; from++) {
    if (across(column, from) !== 'wall') continue;
    const met = (row: number) => along(column - 1, row) === 'wall' || along(column, row) === 'wall';
    let to = from;
    while (across(column, to + 1) === 'wall' && !met(to + 1)) to++;
    out.push([x + column * side - half, x + column * side + half, from ? z + from * side + (met(from) ? half : -half) : z + 0.08, to + 1 < rows ? z + (to + 1) * side - (met(to + 1) ? half : -half) : z + rows * side - 0.08]);
    from = to;
  }
  return out;
})();

/** The timed door, at the end of the circuit, in the west partition. */
export const TIMED = { x: 4, z: 19, width: 1.3 } as const;
/** The low passage: a folded R-01 is 0.28 m high. */
export const CRAWL = { x: 2, z: 21.2, width: 1.1, height: 0.33 } as const;
export const START = { x: 2.6, z: 17 } as const;
/** Where R-01 stops, half way: too short to be held that long at full speed. */
export const BRAKE = { x: 23, z: 19, width: 1.76, depth: 1 } as const;
/** The three barriers of the first straight [x, side they stand on]. */
export const HURDLES = [[6, 'n'], [8.1, 's'], [10.2, 'n']] as const;
/**
 * The cones of the way back (greg, 2026-12-27: they can be pushed, and must be): a row across each of
 * the first two straights [x, z of the lane]: a big one between two small ones against the walls, so that
 * R-01 neither slips past nor brushes them once the way is free. The big one, pushed straight on, ends
 * in the recess, and stays there from one try to the next. Pushing takes too long to be done against the clock.
 */
export const ROWS = [[18.6, 23], [12.6, 21]] as const;
export const CONES = ROWS.flatMap(([x, z]) => [[-0.78, 0.3, 0.5], [0, 0.8, 1.1], [0.78, 0.3, 0.5]].map(([out, wide, high]) => [x, z + out!, wide!, high!] as const));
/** The painted line, from the mark to the stop and from the stop to the door: the one to follow. */
export const LINE_1 = [[START.x, START.z], [4.6, 17], ...HURDLES.map(([x, side]) => [x, side === 'n' ? 17.46 : 16.54] as const), ...LEG_1.slice(1).map(cell)] as readonly (readonly [number, number])[];
export const LINE_2 = LEG_2.map(cell);
/** At each corner, on the wall ahead: which way to turn. None on a gate, which sinks. */
const chevrons = (id: string, leg: readonly Cell[], colors: { background: string; color: string }): Entity[] => leg.flatMap((corner, k) => {
  const before = leg[k - 1], after = leg[k + 1];
  if (!before || !after) return [];
  const dx = Math.sign(corner[0] - before[0]), dz = Math.sign(corner[1] - before[1]), right = dx * (after[1] - corner[1]) - dz * (after[0] - corner[0]) > 0;
  const ahead: Cell = [corner[0] + dx, corner[1] + dz], [x, z] = cell(corner);
  const inside = ahead[0] >= 0 && ahead[0] < GRID.columns && ahead[1] >= 0 && ahead[1] < GRID.rows;
  if (inside && between(corner, ahead) !== 'wall') return [];
  const reach = GRID.side / 2 - (inside ? THICK / 2 : 0.085) - 0.008;
  return [sign(`${id}-${k}`, right ? '> > >' : '< < <', [x + dx * reach, 0.5, z + dz * reach], dx ? (dx > 0 ? 'west' : 'east') : dz > 0 ? 'north' : 'south', [1.3, 0.4], colors)];
});
/** State of the course: 0 waiting, 1 sprint, 2 slalom, 3 past the timed door, 4 arrived. */
const STATE = 'course', CHRONO = 'chrono', LIMIT = 'chrono-limite', FIFTH = 'chrono-cinquieme', LEFT = 'temps-restant';
const at = (value: number) => ({ memory: STATE, compare: 'equal', value }) as const;
/** A new countdown: `tenths` from now. */
const countFrom = (tenths: number) => [set(CHRONO, 0), set(FIFTH, 0), set(LIMIT, tenths), set(LEFT, tenths), ...TIME_LAMPS.map(k => turnOn(`chrono-${k}`))];
/** The countdown of leg 0 (sprint) or 1 (slalom), longer after 3 failures, then after 6. */
const leg = (rank: 0 | 1) => first([
  [[{ memory: 'course-echecs', compare: 'at-least', value: 6 }], countFrom(COURSE_LIMITS[2][rank])],
  [[{ memory: 'course-echecs', compare: 'at-least', value: 3 }], countFrom(COURSE_LIMITS[1][rank])],
], countFrom(COURSE_LIMITS[0][rank]));
/** No jumping between the cones: over them, the clock would mean nothing. */
const jump = (op: 'disable' | 'enable') => ({ do: 'capability', capability: 'jump', op }) as const;
/** A word in the middle of the screen, read at full speed. */
const big = (text: string, seconds: number): Step => ({ do: 'say', text, seconds, style: 'big' });
const TIME_LAMPS = [1, 2, 3, 4, 5] as const;

const wall = (id: string, label: string, [x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number], [y0, y1]: readonly [number, number], tint = '#cdd7dc'): Entity =>
  box(id, label, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], tint);
/** A gate that slides away, beside or under it. */
const gate = (id: string, label: string, position: readonly [number, number, number], size: readonly [number, number, number], travel: readonly [number, number, number]): Entity =>
  ({ id, label, position: [...position], size: [...size], color: YELLOW, solid: true, surface: { material: 'hazard' }, mechanism: { type: 'door', travel: [...travel], seconds: 0.5 } }) as unknown as Entity;
const RETURN_GATES = RETURNS.map((_, k) => `portillon-retour-${k + 1}`);
/** The way straight back to the mark: open after a failure, shut when the lights start. */
const back = (open: boolean): Step => call(open ? 'retour-ouvert' : 'retour-ferme');

export default {
  memories: [
    { id: 'boost-donne', label: 'Test 06 : l’accélération est installée', kind: 'flag', initial: false },
    { id: STATE, label: 'Test 06 : étape de la course', kind: 'counter', min: 0, max: 4, initial: 0 },
    { id: CHRONO, label: 'Test 06 : chronomètre (dixièmes)', kind: 'counter', min: 0, max: 9999, initial: 0 },
    { id: LIMIT, label: 'Test 06 : temps accordé (dixièmes)', kind: 'counter', min: 0, max: 9999, initial: COURSE_LIMITS[0][0] },
    { id: LEFT, label: 'Temps restant', kind: 'counter', min: 0, max: 9999, initial: 0, hud: 'tenths' },
    { id: FIFTH, label: 'Test 06 : cinquièmes du temps écoulés', kind: 'counter', min: 0, max: 99, initial: 0 },
    { id: 'course-echecs', label: 'Test 06 : échecs', kind: 'counter', min: 0, max: 999, initial: 0 },
    { id: 'slalom-echecs', label: 'Test 06 : échecs entre les plots', kind: 'counter', min: 0, max: 999, initial: 0 },
    { id: 'slalom-perdu', label: 'Test 06 : le dernier échec est entre les plots', kind: 'flag', initial: false },
    { id: 'test06-pass', label: 'Test 06 réussi', kind: 'flag', initial: false },
  ],
  entities: ({ structure, put, add }) => {
    const west = TIMED.x, crawl = CRAWL.z;
    const [timedFrom, timedTo] = [TIMED.z - TIMED.width / 2, TIMED.z + TIMED.width / 2];
    const [lowFrom, lowTo] = [CRAWL.x - CRAWL.width / 2, CRAWL.x + CRAWL.width / 2];
    add(
      // ---- The walls of the circuit.
      ...WALLS.map(([x0, x1, z0, z1], k) => wall(`circuit-mur-${k + 1}`, 'Muret du circuit', [x0, x1], [z0, z1], [0, HIGH])),
      ...RETURNS.map(([a, b], k) => {
        const [ax, az] = cell(a), [bx, bz] = cell(b), wide = GRID.side - THICK - 0.02;
        return gate(RETURN_GATES[k]!, 'Portillon de retour', [(ax + bx) / 2, 0.45, (az + bz) / 2], ax === bx ? [wide, 0.88, 0.06] : [0.06, 0.88, wide], [0, -0.9, 0]);
      }),
      ...chevrons('virage-aller', LEG_1, { background: '#c2392f', color: '#ffffff' }), ...chevrons('virage-retour', LEG_2, { background: YELLOW, color: INK }),
      wall('cloison-ouest-1', 'Cloison d’arrivée', [west - 0.06, west + 0.06], [18.06, timedFrom], [0, HIGH]),
      wall('cloison-ouest-2', 'Cloison d’arrivée', [west - 0.06, west + 0.06], [timedTo, 19.94], [0, HIGH]),
      gate('porte-chrono', 'Porte temporisée', [west, 0.45, TIMED.z], [0.06, 0.86, TIMED.width], [0, 0, TIMED.width]),
      wall('passage-gauche', 'Portique bas', [0.08, lowFrom], [crawl - 0.1, crawl + 0.1], [0, HIGH]),
      wall('passage-droite', 'Portique bas', [lowTo, west - 0.06], [crawl - 0.1, crawl + 0.1], [0, HIGH]),
      wall('passage-linteau', 'Linteau du passage compact', [lowFrom, lowTo], [crawl - 0.1, crawl + 0.1], [CRAWL.height, HIGH], '#d9a92a'),
      sign('passage-texte', 'PASSAGE COMPACT', [CRAWL.x, 0.62, crawl - 0.11], 'north', [1.05, 0.2], { background: YELLOW, color: INK }),
      // ---- The start: a gantry with its two lights, a mark on the floor.
      ...[16, 18].map((z, k) => box(`portique-pied-${k + 1}`, 'Portique de départ', [4, HIGH + 0.33, z], [0.1, 0.66, 0.1], '#3a444c', { solid: false })),
      box('portique-poutre', 'Portique de départ', [4, 1.65, 17], [0.14, 0.14, 2.14], '#3a444c', { solid: false }),
      sign('portique-depart', 'ATTENDEZ LE FEU VERT', [3.92, 1.95, 17], 'west', [2.1, 0.28], { background: YELLOW, color: INK }),
      zone('zone-depart', 'Zone · départ', [START.x, 0.5, START.z], [1.3, 1, 1.7]),
      { ...painted('sol-depart', 'DÉPART', [START.x, START.z], [1.2, 0.36], YELLOW), yaw: 3 },
      { ...painted('sol-sprint', 'SPRINT', [4.95, 16.6], [1.2, 0.32], '#ffffff'), yaw: 3 },
      { ...painted('sol-frein', 'STOP', [BRAKE.x, BRAKE.z], [1.1, 0.42], '#ffffff'), yaw: 2 },
      { ...box('sol-frein-rouge', 'Zone d’arrêt', [BRAKE.x, 0.003, BRAKE.z], [BRAKE.width, 0.004, BRAKE.depth], '#c2392f'), solid: false },
      // The stop has its own gantry, seen from the top of the straight.
      ...[22.12, 23.86].map((x, k) => box(`stop-pied-${k + 1}`, 'Portique d’arrêt', [x, 0.8, 19.6], [0.1, 1.6, 0.1], '#c2392f', { solid: false })),
      box('stop-poutre', 'Portique d’arrêt', [23, 1.65, 19.6], [1.84, 0.14, 0.14], '#c2392f', { solid: false }),
      sign('stop-panneau', 'STOP', [23, 1.36, 19.52], 'north', [1.5, 0.42], { background: '#c2392f', color: '#ffffff' }),
      sign('stop-regle', 'ARRÊT COMPLET ICI', [23, 1.06, 19.52], 'north', [1.5, 0.16], { background: PAPER, color: INK }),
      zone('zone-frein-approche', 'Zone · approche de l’arrêt', [23, 0.5, 15.2], [1.8, 1, 1.9]),
      zone('zone-freinage', 'Zone · freinage', [BRAKE.x, 0.5, BRAKE.z], [BRAKE.width, 1, BRAKE.depth]),
      // R-01 under the door when the time runs out has made it: nothing shuts behind it.
      zone('zone-seuil', 'Zone · seuil de la porte temporisée', [west, 0.5, TIMED.z], [0.56, 1, TIMED.width]),
      zone('zone-porte-passee', 'Zone · porte temporisée passée', [1.92, 0.5, 19.5], [3.66, 1, 2.9]),
      zone('zone-arrivee', 'Zone · arrivée', [2, 0.5, 22.75], [3.7, 1, 2.1]),
      { ...painted('sol-arrivee', 'ARRIVÉE', [2, 22.5], [1.7, 0.42], '#ffffff'), yaw: 2 },
      // ---- The time, over the timed door: five lamps go out one after the other.
      ...[-0.85, 0.85].map((dz, k) => box(`chrono-pied-${k + 1}`, 'Pied du chronomètre', [west, 1.3, TIMED.z + dz], [0.06, 0.7, 0.06], '#3a444c', { solid: false })),
      box('chrono-tableau', 'Chronomètre de la porte', [west, 1.75, TIMED.z], [0.08, 0.36, 2.3], '#14181b', { solid: false }),
      sign('chrono-titre', 'TEMPS RESTANT', [west + 0.046, 1.75, TIMED.z], 'east', [2.1, 0.24], { background: '#14181b', color: YELLOW }),
    );
    for (const [id, z, tint] of [['feu-rouge', 16.6, '#e0483e'], ['feu-vert', 17.4, '#3fae5a']] as const) add({ ...piece(structure, 'kit:rotating-beacon', id, id === 'feu-rouge' ? 'Feu rouge' : 'Feu vert', [4, z], { position: [3.9, 1.42, z], size: [0.26, 0.3, 0.26], color: tint }), mechanism: { type: 'lamp' } } as Entity);
    for (const [id, x, tint] of [['stop-rouge', 22.4, '#e0483e'], ['stop-vert', 23.6, '#3fae5a']] as const) add({ ...piece(structure, 'kit:rotating-beacon', id, id === 'stop-rouge' ? 'Feu d’arrêt' : 'Feu vert de reprise', [x, 19.6], { position: [x, 1.87, 19.6], size: [0.26, 0.3, 0.26], color: tint }), mechanism: { type: 'lamp' } } as Entity);
    for (const k of TIME_LAMPS) put('kit:signal-lamp', `chrono-${k}`, `Temps restant ${k}`, [west, TIMED.z], { position: [west, 2.01, TIMED.z + 0.9 - (k - 1) * 0.45], color: '#ffb000', mechanism: { type: 'lamp' } });
    CONES.forEach(([x, z, wide, high], k) => put('kit:traffic-cone', `cone-${k + 1}`, wide > 0.5 ? 'Gros plot de circulation' : 'Plot de circulation', [x, z], { size: [wide, high, wide], position: [x, high / 2, z], solid: true, mechanism: { type: 'push-block', weight: 2 }, physics: pushPreset('traffic-cone') }));
    // Stopped as a whole: a folded R-01 would pass under its boards, so a kick board shows that it does not.
    const barrier = (id: string, label: string, x: number, z: number) => {
      put('kit:site-barrier', id, label, [x, z], { size: [0.3, 0.8, 0.9], position: [x, 0.4, z], colliders: undefined }, 1);
      add(box(`${id}-bas`, 'Plinthe de barrière', [x, 0.17, z], [0.04, 0.26, 0.78], YELLOW, { solid: false, surface: { material: 'hazard' } }));
    };
    HURDLES.forEach(([x, side], k) => barrier(`haie-${k + 1}`, `Haie ${k + 1}`, x, side === 'n' ? 16.52 : 17.48));
    // ---- Around: what a gymnasium needs, and what R-01 does not.
    put('capsule-station', 'recharge-sport', 'Station de recharge', [0.6, 15], {}, 1);
    put('kit:diagnostic-station', 'terminal-sport', 'Terminal du médecin du sport', [0.42, 17], {}, 1);
    put('kit:robot-lockers', 'armoire-sport', 'Casiers à muscles (vides)', [19.5, 20.35]);
    put('kit:changing-bench', 'banc-sport', 'Banc de vestiaire', [19.1, 21.6], {}, 2);
    put('kit:water-cooler', 'fontaine-sport', 'Fontaine à eau (sueur obligatoire)', [18.7, 20.6]);
    put('kit:stretcher', 'brancard', 'Brancard (déjà sorti)', [20.8, 21], {}, 1);
    const padded = ['rubber-floor', '#3b5468'] as const;
    add(
      sign('test-06', 'TEST 06 · APTITUDE SPORTIVE', [6, 2.85, 14.085], 'south', [4.4, 0.42], { background: NAVY }),
      sign('test-06-regle', 'Suivez la ligne. Arrêt à mi-parcours.\nPorte temporisée. Passage compact.', [6, 2.4, 14.085], 'south', [4.4, 0.36], { background: PAPER, color: INK }),
      ...[[12.068, 23], [6.068, 21]].map(([x, z], k) => sign(`reserve-plots-${k + 1}`, 'RÉSERVE DE PLOTS\nVIDE', [x!, 0.6, z!], 'east', [1.5, 0.42], { background: PAPER, color: INK })),
      ...mockDoor('vestiaires', 'human', 'VESTIAIRES\nCONDAMNÉS', 'east', [23.925, 23]),
      cladding('soubassement-nord-1', 'Soubassement renforcé', ROOMS.sport, 'north', [0.08, 10.18], [0, 0.7], padded),
      cladding('soubassement-nord-2', 'Soubassement renforcé', ROOMS.sport, 'north', [11.82, 23.92], [0, 0.7], padded),
      cladding('soubassement-ouest', 'Soubassement renforcé', ROOMS.sport, 'west', [14.08, 23.92], [0, 0.7], padded),
      cladding('soubassement-sud', 'Soubassement renforcé', ROOMS.sport, 'south', [3.32, 23.92], [0, 0.7], padded),
      cladding('soubassement-est', 'Soubassement renforcé', ROOMS.sport, 'east', [14.08, 22.4], [0, 0.7], padded),
      poster('affiche-sport-1', 'agir-vite', [14, 1.75, 14.085], 'south', [0.9, 0.9]),
      poster('affiche-sport-2', 'effort', [17, 1.75, 14.085], 'south', [0.9, 0.9]),
      poster('affiche-sport-4', 'agir-performances', [0.085, 1.75, 20], 'east', [0.9, 0.9]),
    );
  },
  reactions: [
    ...([['ouvert', turnOn, 'ouvrent'], ['ferme', turnOff, 'ferment']] as const).map(([name, turn, word]) => ({ id: `retour-${name}`, label: `Bloc : les portillons de retour s’${word}`.replace('s’f', 'se f'), group: '23 Test 06', when: [], do: RETURN_GATES.map(id => turn(id)) })),
    { id: 'sport-debut', label: 'Test 06 : l’accélération', group: '23 Test 06', once: true, when: [{ on: 'turns-on', entity: 'zone-sport' }],
      do: [turnOn('feu-rouge'), wait(0.6), { do: 'capability', capability: 'boost', op: 'grant' }, { do: 'sound', cue: 'insert' }, set('boost-donne', true),
        zia('L’activité sportive est obligatoire, y compris pour les employés ne possédant aucun muscle.', 'neutral'),
        { do: 'say', text: 'Maintenez [Maj] ou le bouton d’accélération en avançant. Essayez dans la ligne droite, vers la droite.', seconds: 8 }, wait(6),
        zia('Le chronomètre part au feu vert, sur la case DÉPART. Vous pouvez vous échauffer avant. Rien ne chauffera.', 'neutral')] },
    { id: 'course-depart', label: 'Test 06 : à vos marques', group: '23 Test 06', when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ entity: 'zone-depart', is: true }, { memory: 'boost-donne', is: true }, { memory: 'test06-pass', is: false }, at(0)] } }],
      do: [back(false), turnOff('stop-rouge'), turnOff('stop-vert'), turnOff('porte-chrono'), turnOff('feu-vert'), turnOn('feu-rouge'), ...[3, 2, 1].flatMap((count): Step[] => [big(String(count), 0.8), { do: 'sound', cue: 'lamp' }, wait(0.8)]),
        // Left the mark before the light: nothing starts, the mark is there to be taken again.
        when([{ entity: 'zone-depart', is: true }], [leg(0), set(STATE, 1), turnOff('feu-rouge'), turnOn('feu-vert'), { do: 'sound', cue: 'success' }, big('GO !', 0.8), wait(0.8), { do: 'say', text: 'Suivez la ligne blanche. Arrêt complet obligatoire au portique STOP, à mi-parcours.', seconds: 5 }],
          [back(true), zia('Faux départ. Reprenez la case.', 'neutral')])] },
    { id: 'chronometre', label: 'Test 06 : chronomètre', group: '23 Test 06', when: [{ on: 'every', seconds: 0.1 }], if: { mode: 'any', terms: [at(1), at(2)] },
      do: [plus(CHRONO), { do: 'calc', memory: FIFTH, a: { memory: CHRONO }, op: 'multiply', b: 5 }, { do: 'calc', memory: FIFTH, a: { memory: FIFTH }, op: 'divide', b: { memory: LIMIT } },
        { do: 'calc', memory: LEFT, a: { memory: LIMIT }, op: 'subtract', b: { memory: CHRONO } }] },
    // The last three seconds are heard, faster and faster.
    ...[30, 20, 10, 5].map(tenths => ({ id: `chrono-bip-${tenths}`, label: `Test 06 : plus que ${String(tenths / 10).replace('.', ',')} s`, group: '23 Test 06', when: [{ on: 'memory-reaches' as const, memory: LEFT, compare: 'at-most' as const, value: tenths }], if: { mode: 'any' as const, terms: [at(1), at(2)] }, do: [{ do: 'sound' as const, cue: 'detect' as const }] })),
    ...TIME_LAMPS.map(k => ({ id: `chrono-eteint-${k}`, label: `Test 06 : ${k} cinquième(s) du temps`, group: '23 Test 06', when: [{ on: 'memory-reaches' as const, memory: FIFTH, compare: 'at-least' as const, value: k }], do: [turnOff(`chrono-${k}`)] })),
    // The stop said before it, on it, and once it is missed.
    { id: 'frein-annonce', label: 'Test 06 : l’arrêt est annoncé', group: '23 Test 06', when: [{ on: 'turns-on', entity: 'zone-frein-approche' }], if: { mode: 'all', terms: [at(1)] }, do: [turnOn('stop-rouge'), big('FREINEZ', 1.2), { do: 'sound', cue: 'detect' }] },
    { id: 'frein-stop', label: 'Test 06 : R-01 est sur la zone d’arrêt', group: '23 Test 06', when: [{ on: 'turns-on', entity: 'zone-freinage' }], if: { mode: 'all', terms: [at(1)] }, do: [big('STOP', 0.6)] },
    { id: 'frein-rate', label: 'Test 06 : zone d’arrêt traversée sans arrêt', group: '23 Test 06', when: [{ on: 'turns-off', entity: 'zone-freinage' }], if: { mode: 'all', terms: [at(1)] }, do: [{ do: 'say', text: 'Arrêt non marqué ! Revenez vous arrêter sur la zone rouge.', seconds: 4, style: 'title' }, { do: 'sound', cue: 'error' }] },
    { id: 'freinage', label: 'Test 06 : arrêt dans la zone, la porte s’ouvre', group: '23 Test 06', when: [{ on: 'held', entity: 'zone-freinage', seconds: 0.6 }], if: { mode: 'all', terms: [at(1)] },
      do: [set(STATE, 2), leg(1), jump('disable'), turnOn('porte-chrono'), { do: 'sound', cue: 'door-open' }, turnOff('stop-rouge'), turnOn('stop-vert'), big('GO !', 0.8), wait(0.8), { do: 'say', text: 'Arrêt validé. Suivez la ligne jaune, avant la fermeture !', seconds: 3 }] },
    { id: 'course-echec', label: 'Test 06 : temps écoulé', group: '23 Test 06', when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ a: { memory: CHRONO }, compare: 'at-least', b: { memory: LIMIT } }, { is: true, group: { mode: 'any', terms: [at(1), at(2)] } }] } }],
      do: [jump('enable'), when([at(2)], [plus('slalom-echecs'), set('slalom-perdu', true)], [set('slalom-perdu', false)]), set(STATE, 0), set(LEFT, 0), turnOff('porte-chrono'), turnOff('feu-vert'), turnOn('feu-rouge'), turnOff('stop-vert'), turnOff('stop-rouge'), back(true), { do: 'sound', cue: 'error' }, plus('course-echecs'),
        first([
          // A nudge towards the cones, never the answer.
          [[{ memory: 'slalom-perdu', is: true }, { memory: 'slalom-echecs', compare: 'equal', value: 1 }], [zia('Temps écoulé. Les plots sont là pour votre sécurité. Votre retard aussi.', 'neutral')]],
          [[{ memory: 'slalom-perdu', is: true }, { memory: 'slalom-echecs', compare: 'equal', value: 2 }], [zia('Temps écoulé. Un inspecteur signale que les plots ne sont fixés à rien. Le dossier est classé.', 'neutral')]],
          [[{ memory: 'course-echecs', compare: 'equal', value: 1 }], [zia('Temps écoulé. L’accélération n’était pas décorative. Reprenez au départ.', 'neutral')]],
          [[{ memory: 'course-echecs', compare: 'equal', value: 3 }], [zia('Temps écoulé. Nous avons mal réglé le chronomètre. Il est maintenant réglé pour vous.', 'neutral')]],
          [[{ memory: 'course-echecs', compare: 'equal', value: 6 }], [zia('Temps écoulé. La porte attendra davantage. Elle est en contrat à durée indéterminée.', 'neutral')]],
        ], [zia('Temps écoulé. Votre endurance à l’échec est notée.', 'neutral')])] },
    { id: 'porte-passee', label: 'Test 06 : porte temporisée passée', group: '23 Test 06', // Also after the time (0): R-01 slipped through while the door was closing must never stay shut in there (greg, 2026-12-27).
      when: [
        { on: 'becomes-true', if: { mode: 'all', terms: [at(2), { entity: 'zone-seuil', is: true }] } },
        { on: 'becomes-true', if: { mode: 'all', terms: [{ memory: STATE, compare: 'at-most', value: 2 }, { memory: 'boost-donne', is: true }, { entity: 'zone-porte-passee', is: true }] } },
      ],
      do: [jump('enable'), set(STATE, 3), set(LEFT, 0), turnOn('porte-chrono'), turnOff('feu-rouge'), back(true), { do: 'sound', cue: 'detect' }, { do: 'say', text: 'La porte reste ouverte. Repliez-vous pour le passage bas : [1].', seconds: 5 }] },
    { id: 'course-pass', label: 'Test 06 : arrivée', group: '23 Test 06', once: true, when: [{ on: 'becomes-true', if: { mode: 'all', terms: [at(3), { entity: 'zone-arrivee', is: true }] } }], do: [set(STATE, 4), call('test06-pass')] },
    { id: 'test06-pass', label: 'Test 06 réussi : les résultats s’ouvrent', group: '23 Test 06', once: true, when: [],
      do: [set('test06-pass', true), ...TIME_LAMPS.map(k => turnOff(`chrono-${k}`)), { do: 'sound', cue: 'success' },
        first([
          [[{ memory: 'course-echecs', compare: 'equal', value: 0 }], [zia('Test 06 validé au premier essai. Aucun muscle n’a été détecté. Aucun n’a manqué.', 'neutral')]],
          [[{ memory: 'course-echecs', compare: 'at-most', value: 3 }], [zia('Test 06 validé. Vos essais précédents seront comptés comme de l’échauffement.', 'neutral')]],
        ], [zia('Test 06 validé. La persévérance n’était pas évaluée. Dommage.', 'neutral')]),
        turnOn('plan-door-resultats'), { do: 'sound', cue: 'door-open' }] },
  ],
  routes: [
    { id: 'ligne-aller', profile: 'floor-line', color: 'white', width: 0.12, arrows: 'forward', points: LINE_1.slice(1).map(([x, z]) => [x, z]) },
    { id: 'ligne-retour', profile: 'floor-line', color: 'yellow', width: 0.12, arrows: 'forward', points: [...LINE_2.map(([x, z]) => [x, z]), [4.4, 19]] },
    { id: 'bord-freinage', profile: 'floor-line', color: 'red', width: 0.14, style: 'hazard', points: [[22.14, 18.5], [23.86, 18.5], [23.86, 19.5], [22.14, 19.5], [22.14, 18.5]] },
    { id: 'case-depart', profile: 'floor-line', color: 'yellow', width: 0.1, points: [[1.95, 16.15], [3.25, 16.15], [3.25, 17.85], [1.95, 17.85], [1.95, 16.15]] },
    { id: 'seuil-chrono', profile: 'floor-line', color: 'yellow', width: 0.14, style: 'hazard', points: [[4.2, 18.4], [4.2, 19.6]] },
    { id: 'gaine-sport', profile: 'pipe', color: 'metal', radius: 0.12, clamps: true, points: [[0.6, 3.7, 14.4, 4], [23.4, 3.7, 14.4, 4]] },
    { id: 'chemin-cables', profile: 'cable', look: 'tray', color: 'black', radius: 0.03, sag: 0, points: [[0.09, 3.4, 14.6, 1], [0.09, 3.4, 23.6, 1]] },
  ],
} satisfies NiveauPart;
