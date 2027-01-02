// Level 1, room 03: test 2, the climb (docs/183). A real course goes up round the room, nearly twice, in six
// stages and a finale (greg, 2026-12-27, then 2027-01-02: « très complexe à finir mais pas impossible »), each on
// mechanics of its own; a landing between two stages is where a fall into the pit sends R-01 back to. Just before
// the top it gives way, once. The way out, behind the partition, only had to be pushed.
import { piece, say, turnOff, turnOn } from '../../demos/demo-kit';
import { CABINET_COLORS, MINI_GAMES } from '../../mini-games';
import type { Entity } from '../../room';
import { MONTEE } from './musique-montee';
import { add as count, MUSIC_GAIN, box, first, flat, painted, paper, platform, poster, set, sign, wait, when, zia, zone, type NiveauPart } from './commun';

/** Seconds in the room, or battery left (%), from which ZIA gives the way out away. */
export const HINT_AFTER = 900;
export const HINT_BATTERY = 25;

/**
 * The course, in order: its decks (centre, height of the top, width along x, depth along z). `by`: what
 * makes it hard. Its gaps and rises are for a jump of 35 cm, 45 cm when held (`runtime/jump-reach.ts`).
 */
export interface Deck { readonly id: string; readonly label: string; readonly at: readonly [number, number]; readonly top: number; readonly w: number; readonly d: number; readonly by: DeckKind }
export type DeckKind = 'step' | 'ledge' | 'lift' | 'landing' | 'shuttle' | 'turntable' | 'falls' | 'pulse-a' | 'pulse-b' | 'belt' | 'spring' | 'signal' | 'top' | 'tilt' | 'bridge' | 'wheel';
export const COURSE = [
  // 1 · North, on the spot: unequal steps (the third one takes a held jump), a lift, a beam as wide as R-01.
  { id: 'marche-1', label: 'Première marche', at: [25.6, 13], top: 0.25, w: 1.4, d: 1.4, by: 'step' },
  { id: 'marche-2', label: 'Deuxième marche', at: [27.15, 13], top: 0.55, w: 1, d: 1.2, by: 'step' },
  { id: 'marche-3', label: 'Troisième marche', at: [28.4, 13], top: 0.98, w: 0.9, d: 1, by: 'step' },
  { id: 'monte-charge', label: 'Monte-charge', at: [29.85, 13], top: 1.02, w: 1.1, d: 1.1, by: 'lift' },
  { id: 'poutre', label: 'Poutre', at: [31.65, 13], top: 2.35, w: 1.6, d: 0.36, by: 'ledge' },
  { id: 'palier-1', label: 'Palier 1', at: [33.6, 13], top: 2.6, w: 1.4, d: 1.6, by: 'landing' },
  // 2 · East, what moves: two shuttles that meet, two turntables, a revolving door on the second one.
  { id: 'navette-1', label: 'Navette', at: [34.95, 13], top: 2.7, w: 0.9, d: 0.9, by: 'shuttle' },
  { id: 'navette-2', label: 'Navette d’en face', at: [36.3, 18.85], top: 2.85, w: 0.9, d: 0.9, by: 'shuttle' },
  { id: 'plateau-1', label: 'Plateau tournant', at: [36.3, 20.6], top: 3.05, w: 2.2, d: 2.2, by: 'turntable' },
  { id: 'plateau-2', label: 'Plateau à tourniquet', at: [36.3, 23.1], top: 3.3, w: 2.2, d: 2.2, by: 'turntable' },
  { id: 'palier-2', label: 'Palier 2', at: [36.3, 25.25], top: 3.55, w: 1.4, d: 1.4, by: 'landing' },
  // 3 · South, what does not hold: slabs that fall, a ledge to catch one's breath, slabs that come and go, a slab that tips over.
  { id: 'dalle-1', label: 'Dalle provisoire', at: [34.75, 25.5], top: 3.8, w: 0.8, d: 0.8, by: 'falls' },
  { id: 'dalle-2', label: 'Dalle provisoire', at: [33.55, 25.7], top: 4.05, w: 0.8, d: 0.8, by: 'falls' },
  { id: 'corniche', label: 'Corniche', at: [32.35, 25.7], top: 4.3, w: 0.8, d: 0.8, by: 'ledge' },
  { id: 'rythme-1', label: 'Dalle intermittente', at: [31.1, 25.7], top: 4.45, w: 0.9, d: 0.9, by: 'pulse-a' },
  { id: 'rythme-2', label: 'Dalle intermittente', at: [29.8, 26], top: 4.65, w: 0.9, d: 0.9, by: 'pulse-b' },
  { id: 'rythme-3', label: 'Dalle intermittente', at: [28.5, 25.7], top: 4.85, w: 0.9, d: 0.9, by: 'pulse-a' },
  { id: 'rebord', label: 'Rebord', at: [27.35, 25.7], top: 4.95, w: 0.6, d: 0.6, by: 'ledge' },
  { id: 'bascule-1', label: 'Dalle qui bascule', at: [26, 25.7], top: 5.05, w: 1.3, d: 0.9, by: 'tilt' },
  { id: 'palier-3', label: 'Palier 3', at: [24.3, 25.6], top: 5.2, w: 1.3, d: 1.3, by: 'landing' },
  // 4 · West, what pushes: a belt that shoves aside, one that brings back under a barrier, a low tunnel to fold for, two springboards in a row.
  { id: 'tapis-1', label: 'Tapis de travers', at: [22.35, 25.6], top: 5.3, w: 1.8, d: 0.9, by: 'belt' },
  { id: 'tapis-2', label: 'Tapis à contresens', at: [21.9, 23.5], top: 5.5, w: 0.9, d: 2.4, by: 'belt' },
  { id: 'tunnel', label: 'Passage bas', at: [21.9, 20.75], top: 5.65, w: 0.9, d: 2.2, by: 'ledge' },
  { id: 'tremplin-1', label: 'Tremplin', at: [21.9, 18.75], top: 5.75, w: 0.9, d: 0.9, by: 'spring' },
  { id: 'tremplin-2', label: 'Tremplin', at: [21.9, 17.55], top: 6.35, w: 0.9, d: 1.1, by: 'spring' },
  { id: 'palier-4', label: 'Palier 4', at: [21.9, 15.75], top: 7, w: 1.4, d: 1.4, by: 'landing' },
  // 5 · Back over the middle, against the clock: a plate brings a bridge up for a few seconds.
  { id: 'plaque', label: 'Plaque du pont', at: [23.5, 15.6], top: 7.15, w: 0.9, d: 0.9, by: 'ledge' },
  { id: 'pont-1', label: 'Pont minuté', at: [24.85, 15.6], top: 7.3, w: 0.8, d: 0.8, by: 'bridge' },
  { id: 'pont-2', label: 'Pont minuté', at: [26.1, 15.6], top: 7.5, w: 0.8, d: 0.8, by: 'bridge' },
  { id: 'pont-3', label: 'Pont minuté', at: [27.35, 15.6], top: 7.7, w: 0.8, d: 0.8, by: 'bridge' },
  { id: 'palier-5', label: 'Palier 5', at: [28.85, 15.6], top: 7.85, w: 1.3, d: 1.3, by: 'landing' },
  // 6 · The big wheel, then what one has learnt, higher up.
  { id: 'roue-1', label: 'Nacelle de la grande roue', at: [30.3, 15.6], top: 8, w: 0.8, d: 0.8, by: 'wheel' },
  { id: 'corniche-2', label: 'Corniche', at: [33.75, 15.6], top: 8.95, w: 0.9, d: 0.9, by: 'ledge' },
  { id: 'rythme-4', label: 'Dalle intermittente', at: [33.75, 16.95], top: 9.1, w: 0.9, d: 0.9, by: 'pulse-b' },
  { id: 'dalle-3', label: 'Dalle provisoire', at: [33.75, 18.25], top: 9.3, w: 0.8, d: 0.8, by: 'falls' },
  { id: 'tapis-3', label: 'Tapis à contresens', at: [33.75, 20], top: 9.45, w: 0.9, d: 1.9, by: 'belt' },
  { id: 'palier-6', label: 'Palier 6', at: [33.75, 22.1], top: 9.6, w: 1.3, d: 1.3, by: 'landing' },
  // 7 · The finale.
  { id: 'navette-3', label: 'Navette', at: [32.35, 22.1], top: 9.7, w: 0.9, d: 0.9, by: 'shuttle' },
  { id: 'bascule-2', label: 'Dalle qui bascule', at: [28.15, 22.1], top: 9.85, w: 1.6, d: 0.9, by: 'tilt' },
  { id: 'rebord-2', label: 'Rebord', at: [26.4, 22.1], top: 10, w: 0.7, d: 0.7, by: 'ledge' },
  { id: 'dernier-palier', label: 'Dernier palier', at: [26.2, 20.8], top: 10.15, w: 1, d: 1, by: 'signal' },
  { id: 'sommet', label: 'Sommet', at: [26.2, 18.9], top: 10.3, w: 2, d: 2, by: 'top' },
] as const satisfies readonly Deck[];
type DeckId = (typeof COURSE)[number]['id'];
const deck = (id: DeckId) => COURSE.find(item => item.id === id)! as Deck;
/** Where a fall into the pit sends R-01 back to: the landings it went through. */
export const LANDINGS = COURSE.filter(({ by }) => by === 'landing');
/** How far the lift takes R-01 up, and where the platforms go: the points [x, y, z] of their way from their place. */
export const LIFT_UP = 1.1;
type Point = readonly [number, number, number];
/** The first two leave and arrive at the same time (3.6 m at 0.8, 2.25 m at 0.5): they meet, and wait for each other. */
export const TRIPS: Readonly<Record<string, readonly Point[]>> = { 'navette-1': [[1.35, 0, 0], [1.35, 0, 2.25]], 'navette-2': [[0, 0, -2.25]], 'navette-3': [[-2.5, 0, 0]] };
const SHUTTLE: Readonly<Record<string, number>> = { 'navette-2': 0.5 };
/** The big wheel: four cabins go round, up the side of landing 5 and down the other, at `speed` m/s. Its cabins' places, the first one to the west. */
export const WHEEL = { radius: 1.2, speed: 0.5, cabins: 4 } as const;
const near = (value: number) => Math.round(value * 1e4) / 1e4;
/** The eight stops of the cabins, seen from the first one's place. */
export const WHEEL_STOPS: readonly Point[] = Array.from({ length: 8 }, (_, k) => [near(WHEEL.radius * (1 - Math.cos(k * Math.PI / 4))), near(WHEEL.radius * Math.sin(k * Math.PI / 4)), 0]);
/** The belts: along which axis, and how fast (m/s; R-01 drives at 1,3). */
const BELTS: Readonly<Record<string, readonly ['x' | 'z', number]>> = { 'tapis-1': ['z', 0.35], 'tapis-2': ['z', 0.7], 'tapis-3': ['z', -0.8] };
/**
 * The pit under the climb: [x0, x1, z0, z1]. Beside every landing and at the foot of the tower the floor stays:
 * whoever wants to leave gets down there, and rolls to the way out, or back into the pit to take up the climb.
 */
export const PIT = [[35.2, 37.4, 14.6, 24.3], [25.2, 35, 24.9, 26.6], [21.2, 23.5, 16.8, 25.9], [24.5, 34.5, 14.9, 16.3], [33, 34.5, 16.3, 21.2], [25.7, 32.8, 20.2, 22.9]] as const;
/** The partition that hides the way out from the entrance: along z, from the north wall. */
export const PARTITION = { x: 22.3, z0: 10.08, z1: 14.2, height: 2.6 } as const;
/** The turntables: degrees a second. A slab holds R-01 for so long (s). */
export const SPIN: Readonly<Record<string, number>> = { 'plateau-1': -40, 'plateau-2': 35 };
export const SLAB = 1;
/**
 * The slabs that come and go: the two halves take turns over `period` seconds, both there for `both` seconds at each
 * change, the time to jump.
 */
export const PULSE = { period: 4, both: 1.2 } as const;
/** The bridge stays up so long once its plate is left or pressed (s). */
export const BRIDGE = 7;
/** What turns (Animer, « Rotation »): a slab that tips over after a shiver, the barrier of the belt, the revolving door, the spokes of the wheel. */
export const TIPPING = { angle: 50, flat: 3 } as const;
export const GATE = { shut: 2.2, open: 2.6 } as const;
const turning = (id: string, label: string, duration: number, keys: readonly (readonly [t: number, v: Point])[], pivot: Point = [0, 0, 0]) => ({
  id: `${id}-tourne`, label, duration, loop: 'loop' as const, autoplay: true,
  tracks: [{ id: 'rotation', type: 'keys' as const, targets: [id], property: 'transform.rotation', pivot: [...pivot], keys: keys.map(([t, v]) => ({ t, v: [...v] })) }],
});
const tipping = (id: string, way: 1 | -1) => turning(id, 'Dalle qui bascule', TIPPING.flat + 3, ([[0, 0], [TIPPING.flat - 0.6, 0], [TIPPING.flat - 0.45, 4], [TIPPING.flat - 0.3, -4], [TIPPING.flat - 0.15, 4], [TIPPING.flat, 0], [TIPPING.flat + 0.9, TIPPING.angle], [TIPPING.flat + 2, TIPPING.angle], [TIPPING.flat + 3, 0]] as const).map(([t, angle]) => [t, [angle * way, 0, 0]]));
const lap = Math.round(16 * WHEEL.radius * Math.sin(Math.PI / 8) / WHEEL.speed * 1000) / 1000;
const CLIPS = [
  tipping('bascule-1', 1), tipping('bascule-2', -1),
  turning('barriere-tapis', 'Barrière du tapis', GATE.shut + GATE.open + 1.4, [[0, [0, 0, 0]], [GATE.shut, [0, 0, 0]], [GATE.shut + 0.7, [0, 0, 82]], [GATE.shut + 0.7 + GATE.open, [0, 0, 82]], [GATE.shut + 1.4 + GATE.open, [0, 0, 0]]], [-0.55, 0, 0]),
  turning('tourniquet', 'Tourniquet', 7.2, [[0, [0, 0, 0]], [7.2, [0, 360, 0]]]),
  ...[1, 2].map(k => turning(`roue-rayon-${k}`, 'Rayons de la grande roue', lap, [[0, [0, 0, 0]], [lap, [0, 0, -360]]])),
];

/** Free height of the low passage: R-01 folded goes through, its head up it does not. */
const LOW = 0.34;
/** Arrows painted on the decks: [id, x, y, z, quarter turns]; they point to the next one. */
const top = (id: DeckId) => deck(id).top + 0.008;
const ARROWS = ([['palier-1', 3], ['palier-2', 1], ['palier-3', 1], ['palier-4', 3], ['palier-5', 3], ['palier-6', 1]] as const)
  .map(([id, turn]) => [id, deck(id).at[0] + (turn === 3 ? 0.35 : -0.35), top(id), deck(id).at[1], turn] as const);
/** The same on the walls, for who looks up. */
const WALL_ARROWS = [
  ['est', 37.915, 4.6, 19, 'west', 'OBJECTIF →'], ['sud', 31.5, 6.2, 27.915, 'north', 'OBJECTIF →'], ['ouest', 20.085, 7.2, 21, 'east', 'OBJECTIF →'],
] as const;

export default {
  memories: [
    { id: 'paliers-atteints', label: 'Test 2 : paliers atteints (la musique les suit)', kind: 'counter', min: 0, max: LANDINGS.length, initial: 0 },
    { id: 'effondrement', label: 'Le dernier palier a déjà cédé', kind: 'flag', initial: false },
    { id: 'sommet-atteint', label: 'Test 2 : sommet atteint', kind: 'flag', initial: false },
    { id: 'indice-sortie', label: 'Test 2 : ZIA a donné la sortie', kind: 'flag', initial: false },
    { id: 'passage-libre', label: 'Test 2 : la porte battante cède', kind: 'flag', initial: true },
    { id: 'passage-direct', label: 'Test 2 : passage pris sans monter', kind: 'flag', initial: false },
    { id: 'saut-installe', label: 'Amélioration « saut » installée', kind: 'flag', initial: false },
    { id: 'borne-jouee', label: 'Borne : R-01 vient d’y passer du temps', kind: 'flag', initial: false },
    { id: 'borne-gagnee', label: 'Borne : ZIA a commenté la victoire', kind: 'flag', initial: false },
    { id: 'borne-parties', label: 'Borne : passages commentés', kind: 'counter', min: 0, max: 9, initial: 0 },
    { id: 'mobilite-passee', label: 'Test 2 : quitté par la porte battante', kind: 'flag', initial: false },
  ],
  entities: ({ structure, put, add }) => {
    // How each kind of deck is built. mount: 0 a block, 1 floating, 2 legs, 5 a post in its middle.
    const build: Record<Exclude<DeckKind, 'belt'>, (id: DeckId) => readonly [Record<string, number>, object?]> = {
      step: () => [{ style: 0 }],
      ledge: () => [{ mount: 1 }],
      lift: () => [{ mount: 1 }, { route: { points: [[0, LIFT_UP, 0]], mode: 'auto', speed: 0.6, dwell: 2 } }],
      landing: id => [{ mount: deck(id).top < 4 ? 2 : 1, style: 1 }],
      shuttle: id => [{ mount: 1, tint: 2 }, { route: { points: TRIPS[id]!, mode: 'cycle', speed: SHUTTLE[id] ?? 0.8, dwell: 1.6 } }],
      turntable: id => [{ kind: 1, mount: 5, style: 0 }, { spin: SPIN[id]! }],
      tilt: () => [{ mount: 1, tint: 5, style: 0 }],
      bridge: () => [{ mount: 1, tint: 3 }, { trap: { kind: 'appear', on: 'pont', after: 1, back: 1 } }],
      wheel: () => [{ mount: 1, tint: 2 }],
      falls: () => [{ mount: 1, tint: 5 }, { trap: { kind: 'collapse', after: SLAB, back: 3 } }],
      'pulse-a': () => [{ mount: 1, tint: 4 }, { trap: { kind: 'appear', on: 'rythme-a', after: 1, back: 1 } }],
      'pulse-b': () => [{ mount: 1, tint: 4 }, { trap: { kind: 'appear', on: 'rythme-b', after: 1, back: 1 } }],
      spring: () => [{ mount: 1, tint: 2 }, { spring: { height: 1.4 } }],
      // Lit when the slab lets go: the lamp is the signal of its trap.
      signal: () => [{ mount: 1, tint: 3 }, { trap: { kind: 'signal', on: 'largage', after: 1, back: 3 } }],
      top: () => [{ mount: 2, tint: 3 }],
    };
    for (const { id, label, at, top, w, d, by } of COURSE) {
      if (by === 'belt') {
        const [axis, speed] = BELTS[id]!;
        add({ id, label, position: [at[0], top - 0.1, at[1]], size: [w, 0.2, d], color: '#59636a', solid: true, model: 'conveyor', mechanism: { type: 'conveyor', axis, speed, tint: '#f2b632' } } as Entity);
        continue;
      }
      if (by === 'wheel') {
        for (let cabin = 0; cabin < WHEEL.cabins; cabin++) {
          const from = cabin * WHEEL_STOPS.length / WHEEL.cabins, [x, y] = WHEEL_STOPS[from]!;
          const points = WHEEL_STOPS.slice(1).map((_, k) => { const [px, py] = WHEEL_STOPS[(from + k + 1) % WHEEL_STOPS.length]!; return [near(px - x), near(py - y), 0]; });
          add(platform(`roue-${cabin + 1}`, label, [at[0] + x, at[1]], top + y, { w, d, h: Math.max(0.06, top + y), style: 4, edge: 2, mount: 1, tint: 2 }, { route: { points, closed: true, mode: 'cycle', speed: WHEEL.speed, dwell: 0 } } as unknown as Partial<Entity>));
        }
        continue;
      }
      const [params, extra] = build[by](id);
      add(platform(id, label, at, top, { w, d, h: Math.max(0.06, top), style: 4, edge: 2, ...params }, extra as Partial<Entity>));
    }
    // What turns over the decks: a barrier across the belt, a revolving door on the turntable, the spokes behind the cabins. The roof of the low passage.
    const belt = deck('tapis-2'), door = deck('plateau-2'), low = deck('tunnel'), cabin = deck('roue-1');
    add(box('barriere-tapis', 'Barrière du tapis', [belt.at[0], belt.top + 0.34, belt.at[1]], [1.1, 0.5, 0.08], '#d8452e'),
      box('tourniquet', 'Tourniquet', [door.at[0], door.top + 0.5, door.at[1]], [1.9, 0.9, 0.08], '#f2b632'),
      box('tunnel-toit', 'Toit du passage bas', [low.at[0], low.top + LOW + 0.3, low.at[1]], [0.9, 0.6, 1.1], '#2f5f9e'),
      ...[-1, 1].map(side => box(`tunnel-cote-${side === 1 ? 2 : 1}`, 'Paroi du passage bas', [low.at[0] + side * 0.42, low.top + LOW / 2, low.at[1]], [0.06, LOW, 1.1], '#2f5f9e')),
      sign('tunnel-mot', 'TÊTE BASSE', [low.at[0], low.top + LOW + 0.3, low.at[1] + 0.557], 'south', [0.84, 0.3], { background: '#f2b632', color: '#1d2730' }),
      ...[0, 1].map(k => box(`roue-rayon-${k + 1}`, 'Rayon de la grande roue', [cabin.at[0] + WHEEL.radius, cabin.top, cabin.at[1] - 0.5], k ? [0.07, WHEEL.radius * 2, 0.05] : [WHEEL.radius * 2, 0.07, 0.05], '#5b6b78', { solid: false })));
    // The bridge: its plate, and the lamp that is its signal.
    const plate = deck('plaque');
    put('kit:signal-lamp', 'pont', 'Voyant du pont', [plate.at[0], plate.at[1] - 0.38], { position: [plate.at[0], plate.top + 0.06, plate.at[1] - 0.38], mechanism: { type: 'lamp' } });
    add(zone('zone-pont', 'Zone · plaque du pont', [plate.at[0], plate.top + 0.3, plate.at[1]], [0.7, 0.6, 0.7]));
    // The pit, and the landings it sends back to.
    add(...PIT.map(([x0, x1, z0, z1], k) => ({ id: `fosse-${k + 1}`, label: 'Fosse', position: [(x0 + x1) / 2, 0.05, (z0 + z1) / 2], size: [x1 - x0, 0.1, z1 - z0], color: '#000000', solid: false, mechanism: { type: 'zone', pit: true, fall: 'checkpoint' } } as Entity)),
      ...LANDINGS.map(({ id, at, top, w, d }) => ({ id: `reprise-${id}`, label: `Point de reprise · ${id.replace('palier-', 'palier ')}`, position: [at[0], top + 0.3, at[1]], size: [w - 0.2, 0.6, d - 0.2], color: '#4fc3f7', solid: false, mechanism: { type: 'zone', checkpoint: true } } as Entity)));
    // The two halves of the slabs that come and go: their lamps are the signal, on the wall beside them.
    for (const [k, half] of (['a', 'b'] as const).entries()) put('kit:signal-lamp', `rythme-${half}`, `Voyant des dalles intermittentes ${half.toUpperCase()}`, [30.2 + k * 0.6, 27.8], { position: [30.2 + k * 0.6, 5.4, 27.8], mechanism: { type: 'lamp' } }, 2);
    // The tower: on its face the goal in big, what the player sees first from the door.
    const tower = deck('sommet');
    add(box('objectif-toile', 'Panneau de la tour', [tower.at[0], 5.2, tower.at[1] - 0.98], [1.9, 8.6, 0.04], '#1d2730'),
      sign('objectif-tour', 'OBJECTIF', [tower.at[0], 2.9, tower.at[1] - 1.006], 'north', [1.8, 0.7], { background: '#f2b632', color: '#1d2730' }),
      ...[1.7, 4.4, 7].map((y, k) => ({ id: `objectif-fleche-${k + 1}`, label: 'Flèche vers le sommet', position: [tower.at[0], y, tower.at[1] - 1.006], size: [0.9, 1.4, 0.01], color: '#f2b632', solid: false,
        mechanism: { type: 'decal', facing: '-z', content: 'symbol', symbol: 'arrow-up', frame: 'none', clue: false, reveal: 'always' } } as Entity)));
    const palier = deck('dernier-palier'), sommet = deck('sommet');
    put('kit:signal-lamp', 'largage', 'Voyant « charge maximale »', [sommet.at[0] + 0.85, sommet.at[1] + 0.85], { position: [sommet.at[0] + 0.85, sommet.top + 0.08, sommet.at[1] + 0.85], mechanism: { type: 'lamp' } });
    add(
      zone('zone-palier', 'Zone · dernier palier', [palier.at[0], palier.top + 0.3, palier.at[1]], [0.7, 0.6, 0.9]),
      zone('zone-sommet', 'Zone · sommet', [sommet.at[0], sommet.top + 0.3, sommet.at[1]], [1.6, 0.6, 1.8]),
      // ---- The goal, lit and signed, faces the door: with the first step under it, the first thing seen.
      box('objectif-panneau', 'Panneau « objectif »', [sommet.at[0], sommet.top + 1.25, sommet.at[1] - 0.95], [2.4, 1.1, 0.06], '#1d2730', { solid: false }),
      sign('objectif', '★ OBJECTIF ★', [sommet.at[0], sommet.top + 1.05, sommet.at[1] - 0.987], 'north', [2.3, 0.6], { background: '#f2b632', color: '#1d2730' }),
      // A small plate at the end of the deck, blank from below: its lamp lights with R-01 on the summit, and only then can it be read (greg, 2026-12-27).
      box('plaque-sommet-support', 'Support de la plaque', [sommet.at[0] - 0.94, sommet.top + 0.2, sommet.at[1] + 0.62], [0.04, 0.4, 0.76], '#1d2730', { surface: { material: 'plaster', tint: '#1d2730' } }),
      flat('plaque-sommet', 'Panneau · la porte était ouverte', [sommet.at[0] - 0.913, sommet.top + 0.22, sommet.at[1] + 0.62], 'east', [0.7, 0.32],
        { content: 'text', text: 'BRAVO.\nLA PORTE DU BAS ÉTAIT\nOUVERTE DEPUIS LE DÉBUT.', textStyle: { font: 'condensed', bold: true, align: 'center' }, reveal: 'light', light: 'lampe-sommet' }, { color: '#ffd84d' }),
      { id: 'lampe-sommet', label: 'Lampe de la plaque du sommet', position: [sommet.at[0] - 0.1, sommet.top + 1.6, sommet.at[1] + 0.5], size: [0.12, 0.12, 0.12], color: '#ffe2a8', solid: false,
        mechanism: { type: 'light', kind: 'spot', style: 'spot', intensity: 1, range: 2.5, angle: 0.9, on: false, shadows: false } } as unknown as Entity,
      sign('depart', 'DÉPART', [27.6, 1.15, 13.9], 'north', [1.2, 0.3], { background: '#1e8a4c' }),
      ...ARROWS.map(([id, x, y, z, turn]) => ({ id: `fleche-${id}`, label: 'Flèche vers l’objectif', position: [x, y, z], size: [0.5, 0.01, 0.5], color: '#f2b632', solid: false, yaw: turn,
        mechanism: { type: 'decal', facing: '+y', content: 'symbol', symbol: 'arrow-up', frame: 'none', clue: false, reveal: 'always' } } as Entity)),
      ...WALL_ARROWS.map(([id, x, y, z, way, text]) => sign(`fleche-${id}`, text, [x, y, z], way, [1.6, 0.34], { background: '#f2b632', color: '#1d2730' })),
      { id: 'phare-objectif', label: 'Éclairage de l’objectif', position: [sommet.at[0], sommet.top + 0.9, sommet.at[1] - 2.9], size: [0.12, 0.12, 0.12], color: '#ffe2a8', solid: false,
        mechanism: { type: 'light', kind: 'spot', style: 'spot', intensity: 4, range: 5, angle: 0.8, yaw: Math.PI, pitch: -0.7, on: true, shadows: false } } as unknown as Entity,
    );
    put('kit:trophy-cabinet', 'coupe', 'Vitrine à coupes (vide)', [sommet.at[0] + 0.2, sommet.at[1] - 0.78], { position: [sommet.at[0] + 0.2, sommet.top + 0.3, sommet.at[1] - 0.78], size: [0.7, 0.6, 0.3] });
    // ---- West, a partition before the way out (greg, 2026-12-26): posters and an arcade cabinet on the side of the entrance, two leaves to push behind it, shut like any wall.
    add(box('cloison', 'Cloison', [PARTITION.x, PARTITION.height / 2, (PARTITION.z0 + PARTITION.z1) / 2], [0.12, PARTITION.height, PARTITION.z1 - PARTITION.z0], '#e8dfc8', { surface: { material: 'plaster', tint: '#e8dfc8' } }),
      poster('affiche-idee', 'agir-idee', [PARTITION.x + 0.066, 1.5, 11], 'east', [0.8, 0.8]),
      poster('affiche-equilibre', 'agir-equilibre', [PARTITION.x + 0.066, 1.5, 13.55], 'east', [0.8, 0.8]),
      zone('zone-borne', 'Zone · devant la borne', [23.3, 0.4, 12.3], [0.5, 0.8, 0.7]));
    // The game leads nowhere: it only makes ZIA think aloud. The world goes on while R-01 plays.
    const game = MINI_GAMES.crossing;
    put('kit:arcade-cabinet', 'borne', 'Borne « Traverser la route »', [22.7, 12.3], { color: CABINET_COLORS.crossing,
      mechanism: { type: 'terminal', prompt: 'Traverser la route', answers: [game.label.toLowerCase()], grid: { game: 'crossing', size: 3, seed: 3001, live: true, window: { frame: 'arcade', accent: CABINET_COLORS.crossing } } } }, 1);
    put('kit:exit-sign', 'balise-sortie', 'Bloc « Sortie »', [20.13, 15.9], { position: [20.13, 1.6, 15.9], mechanism: { type: 'lamp' } }, 1);
    add(sign('sortie-discrete', 'pousser', [20.085, 2.3, 15], 'east', [0.36, 0.1], { background: '#1e8a4c' }),
      // The leaves give way when R-01 leans on them, and swing back behind it.
      zone('zone-battants', 'Zone · porte battante', [20, 0.4, 15], [1.1, 0.8, 1]));
    // ---- The jump: a floppy on a yellow square, in the lane right behind the door (greg, 2026-12-26).
    add(box('disquette-saut-tapis', 'Carré jaune de la disquette', [25, 0.006, 11.1], [0.8, 0.012, 0.8], '#f2b632', { solid: false, surface: { material: 'plaster', tint: '#f2b632' } }),
      { ...painted('disquette-saut-mot', 'SAUT', [25, 11.38], [0.6, 0.18], '#1d2730'), position: [25, 0.016, 11.38], yaw: 2 } as Entity,
      { ...piece(structure, 'floppy', 'disquette-saut', 'Disquette « Saut »', [25, 11], { color: '#d8452e', mechanism: { type: 'item', disk: { kind: 'system', label: 'SAUT' } } }) });
    // ---- Around: safety for show, a charger, the rules.
    // On from the door: the landings bring the other tracks of its music in (greg, 2027-01-02).
    add(piece(structure, 'speaker', 'musique-montee', 'Haut-parleur de la montée', [23.5, 27.85], { position: [23.5, 7, 27.85], soundReach: 30, soundGain: MUSIC_GAIN, mechanism: { type: 'speaker', message: '♪ (la montée) ♪', tones: '', seconds: 4, music: MONTEE } }, 2));
    put('capsule-station', 'recharge-mobilite', 'Station de recharge', [20.47, 17.2], {}, 1);
    put('kit:fire-extinguisher', 'extincteur-mobilite', 'Extincteur', [23.6, 10.16], { position: [23.6, 0.75, 10.16] });
    put('kit:first-aid-cabinet', 'boulons', 'Boulons de rechange', [37.85, 26.9], { position: [37.85, 1, 26.9] }, 3);
    add(
      sign('test-2', 'TEST 2 · PRENDRE DE LA HAUTEUR', [28.6, 3.4, 10.085], 'south', [3.8, 0.42]),
      sign('test-2-regle', 'Rejoignez la sortie.', [28.6, 3.02, 10.085], 'south', [3.8, 0.24], { background: '#e6ebee', color: '#22313c' }),
      paper('accidents', 'SÉCURITÉ', ['Jours sans accident : 0', 'Jours sans déclaration', 'd’accident : 4 218'], [26.6, 1.4, 10.085], 'south', [0.46, 0.6]),
      poster('affiche-chemin', 'agir-chemin', [37.915, 1.4, 17.4], 'west', [0.8, 0.8]),
    );
  },
  reactions: [
    { id: 'mobilite-debut', label: 'Test 2 : ZIA montre la disquette de saut', group: '03 Test 2', once: true, when: [{ on: 'turns-on', entity: 'zone-mobilite' }],
      do: [turnOn('musique-montee'), wait(0.8), when([{ memory: 'saut-installe', is: false }], [zia('Test deux : la mobilité. La disquette de saut est devant vous, par terre. C’est notre façon de remettre du matériel.', 'happy'), wait(25),
        when([{ memory: 'saut-installe', is: false }, { entity: 'zone-mobilite', is: true }], [zia('La disquette de saut est toujours à l’entrée, sur le carré jaune. Elle ne sautera pas toute seule.', 'mischief')])])] },
    { id: 'saut-pris', label: 'Disquette : le saut est installé', group: '03 Test 2', once: true, when: [{ on: 'activated', entity: 'disquette-saut' }],
      do: [set('saut-installe', true), { do: 'capability', capability: 'jump', op: 'grant' }, { do: 'sound', cue: 'insert' }, say('Bouton « Saut » ou [Espace]. Restez appuyé pour sauter plus haut.', 7), wait(5),
        zia('La consigne est simple : rejoignez la sortie. Nous n’avons pas précisé laquelle est la plus longue.', 'neutral')] },
    // The cabinet (greg, 2026-12-26): no use but what ZIA makes of it. Stopping before it is needed, not passing by.
    { id: 'borne-approche', label: 'Borne : ZIA la présente', group: '03 Test 2', once: true, when: [{ on: 'held', entity: 'zone-borne', seconds: 1.5 }],
      do: [zia('Cette borne ne fait pas partie du test. Elle mesure le temps que vous ne passez pas à travailler.', 'curious')] },
    // What she thinks of a game waits until R-01 leaves: the window of the game hides her messages.
    { id: 'borne-jeu', label: 'Borne : R-01 y passe du temps', group: '03 Test 2', when: [{ on: 'held', entity: 'zone-borne', seconds: 8 }], do: [set('borne-jouee', true)] },
    { id: 'borne-quittee', label: 'Borne : ce que ZIA en pense', group: '03 Test 2', rerun: 'ignore', when: [{ on: 'turns-off', entity: 'zone-borne' }], if: { mode: 'all', terms: [{ memory: 'borne-jouee', is: true }] },
      do: [set('borne-jouee', false), first([
        [[{ entity: 'borne', is: true }, { memory: 'borne-gagnee', is: false }], [set('borne-gagnee', true), zia('Route traversée. Productivité : nulle. Réflexes : en progrès. L’entreprise garde les réflexes.', 'proud')]],
        [[{ memory: 'borne-parties', compare: 'equal', value: 0 }], [count('borne-parties'), zia('Vous avez traversé une route qui ne mène nulle part. Au moins, cela améliore vos réflexes.', 'mischief')]],
        [[{ memory: 'borne-parties', compare: 'equal', value: 1 }], [count('borne-parties'), zia('Votre productivité reste à zéro. Elle est stable. Nous apprécions la stabilité.', 'concerned')]],
      ])] },
    { id: 'battants-poussee', label: 'Porte battante : R-01 la pousse', group: '03 Test 2', rerun: 'restart', when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ entity: 'zone-battants', is: true }, { memory: 'passage-libre', is: true }] } }],
      do: [turnOn('plan-door-passage-direct'), { do: 'sound', cue: 'door-open' }, set('mobilite-passee', true)] },
    { id: 'battants-retour', label: 'Porte battante : elle revient', group: '03 Test 2', rerun: 'restart', when: [{ on: 'turns-off', entity: 'zone-battants' }],
      do: [wait(0.6), when([{ entity: 'zone-battants', is: false }], [turnOff('plan-door-passage-direct')])] },
    // The slabs that come and go, one half after the other, both there at each change.
    { id: 'rythme', label: 'Dalles intermittentes : une moitié, puis l’autre', group: '03 Test 2', when: [{ on: 'every', seconds: PULSE.period }],
      do: [turnOn('rythme-a'), wait(PULSE.both), turnOff('rythme-b'), wait(PULSE.period / 2 - PULSE.both), turnOn('rythme-b'), wait(PULSE.both), turnOff('rythme-a')] },
    // The bridge: as long as R-01 is on the plate, then a few seconds.
    { id: 'pont-minute', label: 'Plaque du pont : il se lève quelques secondes', group: '03 Test 2', rerun: 'restart', when: [{ on: 'turns-on', entity: 'zone-pont' }],
      do: [turnOn('pont'), { do: 'sound', cue: 'door-open' }, wait(BRIDGE), turnOff('pont')] },
    // A landing keeps the climb: ZIA says so at the first one, a word on the screen at each.
    ...LANDINGS.map(({ id }, k) => ({ id: `reprise-${k + 1}`, label: `Point de reprise ${k + 1}`, group: '03 Test 2', once: true as const, when: [{ on: 'turns-on' as const, entity: `reprise-${id}` }],
      do: [count('paliers-atteints'), { do: 'sound' as const, cue: 'success' as const }, say(`Point de reprise ${k + 1} sur ${LANDINGS.length}`, 4),
        ...(k === 0 ? [zia('Palier enregistré. La fosse vous y ramène à chaque chute. À côté de la fosse aussi, si vous retournez vous y jeter. C’est la procédure.', 'neutral')]
          : k === 2 ? [zia('Troisième palier. Le candidat précédent s’est arrêté ici. Il travaille aujourd’hui au sol, avec beaucoup d’enthousiasme.', 'mischief')]
            : k === 4 ? [zia('La grande roue a été récupérée dans un parc fermé. Nous n’avons pas demandé pourquoi il était fermé.', 'curious')] : [])] })),
    { id: 'fosse-commentee', label: 'Première chute dans la fosse', group: '03 Test 2', once: true, when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ stat: 'pit-falls', compare: 'at-least', value: 1 }] } }],
      do: [wait(1), zia('La fosse vous a rendu. Elle garde rarement les stagiaires.', 'mischief')] },
    // Just before the top, once: the slab lets go; the pit gives R-01 back to the last landing.
    { id: 'effondre', label: 'Le dernier palier cède (une seule fois)', group: '03 Test 2', once: true, when: [{ on: 'turns-on', entity: 'zone-palier' }],
      do: [set('effondrement', true), wait(0.25), turnOn('largage'), { do: 'sound', cue: 'thud' }, wait(2.5),
        zia('Un incident technique vous ramène au palier précédent. Votre progression a été enregistrée. Votre position, à peu près.', 'concerned'), wait(3), turnOff('largage')] },
    { id: 'sommet', label: 'Sommet atteint', group: '03 Test 2', once: true, when: [{ on: 'turns-on', entity: 'zone-sommet' }],
      do: [set('sommet-atteint', true), { do: 'sound', cue: 'success' },
        when([{ memory: 'reponse-fausse', is: true }], [zia('Vous y êtes. D’ici, on aperçoit presque l’accueil. Presque.', 'proud')], [zia('Le sommet. Personne n’y va jamais : la sortie est en bas. Admirez la vue, elle est comprise dans le test.', 'proud')])] },
    { id: 'texte-sommet', label: 'Sommet : son texte se lit d’en haut seulement', group: '03 Test 2', rerun: 'restart', when: [{ on: 'turns-on', entity: 'zone-sommet' }], do: [turnOn('lampe-sommet')] },
    { id: 'texte-sommet-fin', label: 'Sommet quitté : le texte s’efface', group: '03 Test 2', rerun: 'restart', when: [{ on: 'turns-off', entity: 'zone-sommet' }],
      do: [wait(1), when([{ entity: 'zone-sommet', is: false }], [turnOff('lampe-sommet')])] },
    { id: 'sortie-indice', label: 'Trop long, ou batterie faible : ZIA montre la sortie', group: '03 Test 2', once: true,
      when: [{ on: 'memory-reaches', memory: 'temps-mobilite', compare: 'at-least', value: HINT_AFTER }, { on: 'becomes-true', if: { mode: 'all', terms: [{ entity: 'zone-mobilite', is: true }, { memory: 'temps-mobilite', compare: 'at-least', value: 60 }, { stat: 'battery-left', compare: 'at-most', value: HINT_BATTERY }] } }],
      if: { mode: 'all', terms: [{ entity: 'zone-mobilite', is: true }] },
      do: [set('indice-sortie', true), zia('Nous cherchons des employés qui savent prendre de la hauteur, pas qui y passent leur journée.', 'concerned'), wait(5),
        zia('La porte n’a jamais été verrouillée. Derrière la cloison. Il suffisait de pousser. Nous apprécions votre capacité à transformer une tâche simple en projet complexe.', 'mischief'), turnOn('balise-sortie'), wait(90), turnOff('balise-sortie')] },
  ],
  routes: [
    { id: 'ligne-parcours', profile: 'floor-line', color: 'yellow', width: 0.12, arrows: 'forward', points: [[25, 11.6], [25, 12.2]] },
    { id: 'ligne-sortie', profile: 'floor-line', color: 'green', width: 0.05, points: [[21.6, 15], [20.2, 15]] },
    // Round each part of the pit.
    ...PIT.map(([x0, x1, z0, z1], k) => ({ id: `bord-fosse-${k + 1}`, profile: 'floor-line', color: 'yellow', width: 0.1, style: 'hazard', points: [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]] })),
    { id: 'tuyau-mobilite', profile: 'pipe', color: 'blue', radius: 0.08, clamps: true, points: [[37.6, 12.4, 10.4, 4], [37.6, 12.4, 27.6, 4]] },
  ],
  clips: CLIPS,
} satisfies NiveauPart;
