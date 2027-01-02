import { withStopper } from '../line-stopper';
import { withConveyorLine, type ConveyorLine } from '../conveyor-line';
import { board, content, cue, demoRoom, say } from '../demos/demo-kit';
import { dressedEntities } from '../dressed-prefabs';
import { usualFittings } from '../fitting-usual';
import { isPort, plug, type Fitting, type PortKind } from '../fittings';
import { withCounter, withSensor } from '../part-sensors';
import type { PartShape } from '../parts';
import { STANDARD_LIGHTING, type Entity, type FloorPlanInput, type Room, type RouteData } from '../room';
import { baseContent, BASE_DOORS, BASE_DUCTS, BASE_ROOMS, withArcade } from './usine/base';

/*
 * The hall (34 m by 11 m) is read from north to south, everything along its length: the arrivals and
 * the line against the north wall, the lane of the small robots, the walkway of the humans, and
 * against the south wall the tools, the cabinets and the standing meetings, between the doors of the
 * other rooms of the building. The east end is the bay of the truck, whose way back is a tunnel
 * closed to R-01.
 */
const WEST = -14;
const EAST = 20;
/** The south wall (z). */
const WALL = 4;
const HEIGHT = 5.5;
/** Top of the belts (m): the collecting belt and the line, and where the pieces land. */
const BELT = 0.5;
const HIGH = 1.3;
/** Top of the belt that climbs over the hopper of the grinder, and where that grinder is (x). */
const TOP = 2.5;
const GRINDER = -1.75;
/** Rows of the hall (z). */
const LINE = -4;
const ROBOTS = -2.5;
const HUMANS = 0.1;
/** End of the line (x), the pallet being built, the big arm: side by side, up to the truck. */
const END = 12.5;
const ARMS = -2.65;
const PLACE = 13.9;
const FORKS = 15.9;
/** The truck: its lane in the bay, where it stops there, its lane in the tunnel and the ends of its round (z). */
const TRUCK = 18;
const STOP = ARMS - 0.47;
const TUNNEL = 23.2;
const NORTH = -9.6;
/** The AGV of the empty pallets (z): where the big arm unloads it, and the store behind the north wall where it loads. */
const DOCK = -4.4;
const STORE = -9.3;
const SOUTH = 6.8;

const COLOURS = ['#ff3424', '#e1a555', '#5be36b', '#4cd9ff', '#f2c230', '#c58cff'];
const PAINT = '#f4f5f3';

/** The shapes one tells apart at a glance (greg 2026-12-23), in line along the north wall: one arrival and one belt each. */
const ARRIVALS: readonly (readonly [PartShape, string])[] = [
  ['cube', 'Cubes'], ['cylinder', 'Cylindres'], ['prism', 'Prismes'], ['icosphere', 'Icosphères'], ['polygon', 'Polygones'],
];
/** The arrivals, twice the size of the Lab's: they touch one another under the ceiling. */
const HOPPER: [number, number, number] = [1.4, 2.4, 1.4];
const arrivalX = (index: number) => Number((-12.8 + index * 1.5).toFixed(2));
/** Pieces of each arrival, going round for ever: a full truck, the next pallet and the line. */
const PIECES = 20;

/** The doors of the other rooms on the south wall, where the plan of the whole base has them: id, sign, x, width. */
const ROOMS = [
  ['couloir', 'COULOIR', -10.7, 1], ['wc-femmes', 'WC FEMMES', -6.75, 0.9], ['wc-hommes', 'WC HOMMES', -5.45, 0.9], ['open-space', 'OPEN SPACE', -1.1, 1], ['rh', 'RH', 3.3, 1], ['direction', 'DIRECTION', 12.7, 1],
] as const;

const LINES: readonly ConveyorLine[] = [
  // It collects the pieces, climbs and lets them fall into the grinder.
  { id: 'montee', points: [[-13.6, BELT, LINE], [-5.95, BELT, LINE], [-2.6, TOP, LINE], [GRINDER - 0.25, TOP, LINE]], width: 0.6, speed: 0.6, sides: 'guide' },
  // From under the grinder to the pallets. In lengths: one bed would be over the triangles of one object.
  { id: 'chaine', points: [[GRINDER - 0.55, BELT, LINE], [4.8, BELT, LINE], [END, BELT, LINE]], width: 0.6, speed: 0.6, sides: 'guide' },
  // Each comes down from its arrival to the common belt.
  ...ARRIVALS.map(([shape], index): ConveyorLine => {
    const x = arrivalX(index);
    return { id: `tapis-${shape}`, points: [[x, HIGH, -6.6], [x, HIGH, -5.9], [x, BELT, -4.55], [x, BELT, LINE + 0.25 - 0.45]], width: 0.6, speed: 0.6, sides: 'guide' };
  }),
];

/** Colour of a cube that comes out of the oven. */
const HOT = '#ff9a5a';
/** The machines of the line, in greg's order (2026-12-23): id, name, sign, model, x, what it does. */
const STATIONS = [
  ['broyage', 'Broyeur', 'BROYAGE', 'part-grinder', GRINDER, { seconds: 2.4, passage: 'top', shape: 'granules' }],
  ['presse', 'Presse à cubes', 'PRESSE', 'cube-press', 0.9, { seconds: 2.4, shape: 'cube' }],
  ['peinture', 'Cabine de peinture', 'PEINTURE', 'paint-booth', 3.4, { seconds: 3, color: PAINT }],
  ['four', 'Four', 'FOUR', 'heat-tunnel', 6.9, { seconds: 8, passage: 'through', color: HOT }],
  ['refroidissement', 'Tunnel de refroidissement', 'FROID', 'cool-tunnel', 9.8, { seconds: 4.5, passage: 'through', color: PAINT }],
  ['marquage', 'Marqueur laser', 'MARQUAGE', 'laser-marker', 11.55, { seconds: 2.4, mark: 'engraving' }],
] as const;
/** Their cabinets, and what each is plugged to, on the posts against the north wall (docs/172). */
const OPTIONS: Readonly<Record<(typeof STATIONS)[number][0], readonly Fitting[]>> = {
  broyage: [{ kind: 'cabinet', side: 'front' }, { kind: 'power' }, { kind: 'extract', side: 'back' }, { kind: 'oil' }, { kind: 'beacon' }],
  presse: [{ kind: 'power' }, { kind: 'air' }, { kind: 'oil' }, { kind: 'beacon' }],
  peinture: [{ kind: 'power' }, { kind: 'extract' }, { kind: 'air' }],
  four: [{ kind: 'cabinet', side: 'front' }, { kind: 'power' }, { kind: 'gas' }, { kind: 'extract' }, { kind: 'beacon' }],
  refroidissement: [{ kind: 'power' }, { kind: 'water' }, { kind: 'drain' }],
  marquage: [{ kind: 'power' }, { kind: 'data' }],
};
/** Those of the two arms, low on their feet; the cable of the big one goes by the ground. */
const ARM_OPTIONS = { bras: [{ kind: 'cabinet', side: 'front' }], fourches: [{ kind: 'cabinet', side: 'front' }, { kind: 'power' }] } satisfies Record<string, Fitting[]>;
const POSTS = [['borne-1', -0.4, ['broyage', 'presse']], ['borne-2', 5.2, ['peinture', 'four']], ['borne-3', 10.9, ['refroidissement', 'marquage']]] as const;
const MOTORS = ['montee-1', 'montee-2', 'chaine-1', 'chaine-2'];
/** Laid with its machine, at the end of the room's making. */
const SENSOR = 'capteur-sortie-marquage';
/** The lamps of the control desk, one for each step of its panel: what lights it, its name. */
const LAMPS = [['arrivees-actives', 'Arrivées'], ...STATIONS.map(([id, label]) => [id, label] as const), [SENSOR, 'Palettisation'], ['camion-charge', 'Camion']] as const;
/** The control desk of the line (x, z), its back to the belt that climbs. */
const DESK = [-4.3, -3.33] as const;

export function usinePlan(): FloorPlanInput {
  return {
    version: 1, height: HEIGHT, wall: 0.15,
    ambience: { level: 1.7, shadows: false },
    rooms: [
      { id: 'halle', label: 'Halle de production', x: WEST, z: -7, width: EAST - WEST, depth: WALL + 7, theme: 'technical', fixtures: { kind: 'pendant', look: 'batten', density: 25, drop: 1.1 },
        floor: { material: 'concrete', tint: '#c3c4bf' }, ceiling: { material: 'ceiling-tiles', tint: '#e8eef0' }, walls: { material: 'panels', tint: '#dcdcd2' }, skirting: 'painted' },
      // Behind the two openings of the robots, on the lane they share: nothing but the dark.
      { id: 'acces-robots', label: 'Accès des robots', x: WEST - 1.2, z: -3.5, width: 1.2, depth: 2.4, height: 2, theme: 'technical', light: 'dark',
        floor: { material: 'concrete', tint: '#59636a' }, ceiling: { material: 'panels', tint: '#2c343a' }, walls: { material: 'panels', tint: '#2c343a' } },
      // Closed for R-01: the AGV loads its empty pallets there, just after the cooling.
      { id: 'reserve', label: 'Réserve de palettes', x: 12.4, z: -10.4, width: 2.6, depth: 3.4, height: 2, theme: 'technical', light: 'dark',
        floor: { material: 'concrete', tint: '#7c8382' }, ceiling: { material: 'panels', tint: '#59636a' }, walls: { material: 'panels', tint: '#59636a' } },
      // Closed for R-01: the truck is emptied there, out of sight.
      { id: 'tunnel', label: 'Tunnel du camion', x: EAST, z: -12, width: 6, depth: 21.2, height: 2.6, theme: 'technical', light: 'dark',
        parts: [{ x: EAST - 5, z: -12, width: 5, depth: 5 }, { x: EAST - 5, z: WALL, width: 5, depth: 5.2 }],
        floor: { material: 'concrete', tint: '#7c8382' }, ceiling: { material: 'panels', tint: '#59636a' }, walls: { material: 'panels', tint: '#59636a' } },
      ...BASE_ROOMS,
    ],
    ducts: [...BASE_DUCTS],
    doors: [
      { id: 'porte-nord', x: TRUCK, z: -7, kind: 'door', width: 2.6, height: 2.2, auto: false, look: 'rollup', frame: 'metal' },
      { id: 'porte-sud', x: TRUCK, z: WALL, kind: 'door', width: 2.6, height: 2.2, auto: false, look: 'rollup', frame: 'metal' },
      { id: 'acces-petit', x: WEST, z: -2.98, kind: 'crawl', width: 0.6, height: 0.55, frame: 'metal' },
      { id: 'acces-grand', x: WEST, z: -1.95, kind: 'crawl', width: 1.1, height: 1.25, frame: 'metal' },
      { id: 'porte-palettes', x: PLACE, z: -7, kind: 'door', width: 1.3, height: 1.4, auto: false, look: 'rollup', frame: 'metal' },
      // The doors of the other rooms of the base, which open for R-01.
      ...ROOMS.map(([id, , x, width]) => ({ id: `porte-${id}`, x, z: WALL, kind: 'door' as const, width, look: 'office' as const, frame: 'metal' as const })),
      ...BASE_DOORS,
    ],
  };
}

type Leg = { at: readonly [number, number]; wait?: number; on?: string };
/** A robot of the kit and its round, from its place through `legs` and back to it. */
function vehicle(model: string, id: string, label: string, [x, z]: readonly [number, number], size: [number, number, number], legs: readonly Leg[], yaw: number, speed: number, color: string): Entity {
  return {
    id, label, model, position: [x, size[1] / 2, z], size, color, solid: true, yaw,
    route: {
      points: legs.map(({ at }) => [Number((at[0] - x).toFixed(3)), 0, Number((at[1] - z).toFixed(3))]), mode: 'cycle', closed: true, speed, dwell: 0,
      legs: legs.map(({ wait = 0, on }) => ({ wait, ...(on ? { on } : {}) })),
    },
  } as unknown as Entity;
}
/** Height of the sprinklers' pipes, and one head every three metres along a row (z). */
const SPRINKLERS = HEIGHT - 0.25;
const heads = (z: number) => Array.from({ length: 11 }, (_, k) => [WEST + 1.9 + k * 3, SPRINKLERS, z]);
/** Paint and wear of the ground: one colour for each kind of traffic, the zones, the crossings, the tracks. */
function routes(): RouteData[] {
  const line = (id: string, points: [number, number][], look: object): RouteData => ({ id, profile: 'floor-line', points, ...look }) as RouteData;
  const frame = (id: string, x0: number, z0: number, x1: number, z1: number, look: object = { style: 'hazard', color: 'yellow', width: 0.12 }) =>
    line(id, [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], look);
  /** Bars side by side, along the way of the robots, for who walks across it. */
  const crossing = (id: string, x: number) =>
    [-2.95, -2.5, -2.05].map((z, k) => line(`${id}-${k + 1}`, [[x - 0.6, z], [x + 0.6, z]], { color: 'white', width: 0.2 }));
  return [
    line('usure-robots', [[-13.8, ROBOTS], [10.4, ROBOTS]], { style: 'tracks', width: 0.34, strength: 0.6 }),
    line('usure-passage', [[-12.6, HUMANS], [14.6, HUMANS]], { style: 'steps', width: 0.8 }),
    line('usure-camion', [[TRUCK, -6.8], [TRUCK, WALL - 0.2]], { style: 'tracks', width: 1.2, strength: 0.7 }),
    ...ROOMS.map(([id, , x]) => line(`usure-${id}`, [[x, HUMANS], [x, WALL - 0.1]], { style: 'steps', width: 0.6 })),
    // Yellow: the truck, which follows this very line.
    line('guide-camion', [[TRUCK, WALL - 0.1], [TRUCK, -6.9]], { color: 'yellow', width: 0.1, arrows: 'forward' }),
    line('guide-agv', [[PLACE, -6.9], [PLACE, DOCK]], { color: 'yellow', width: 0.08, style: 'dashed' }),
    // Blue: R-01 and the small robots, along the machines.
    line('voie-robots-nord', [[-13.9, ROBOTS - 0.45], [10.6, ROBOTS - 0.45]], { color: 'blue', width: 0.08 }),
    line('voie-robots-sud', [[-13.9, ROBOTS + 0.45], [10.6, ROBOTS + 0.45]], { color: 'blue', width: 0.08, style: 'dashed' }),
    // Green: the humans.
    line('voie-humains-nord', [[-13.2, HUMANS - 0.6], [14.7, HUMANS - 0.6]], { color: 'green', width: 0.1 }),
    line('voie-humains-sud', [[-13.2, HUMANS + 0.6], [14.7, HUMANS + 0.6]], { color: 'green', width: 0.1 }),
    ...crossing('passage-pupitre', DESK[0]),
    ...crossing('passage-est', 9),
    frame('zone-broyeur-presse', -2.6, -4.85, 1.8, -3.15),
    frame('zone-bras', 11.75, -3.4, 14.6, -1.9),
    frame('zone-quai', 14.8, -5.4, 19.4, 0.2),
    // Open along the wall, where the shelves stand.
    line('zone-pieces', [[-9.9, WALL - 0.15], [-9.9, 1.6], [-7.35, 1.6], [-7.35, WALL - 0.15]], { color: 'white', width: 0.08 }),
    frame('zone-outils', -4.95, 1.6, -1.72, WALL - 0.15, { color: 'white', width: 0.08 }),
    frame('zone-reunion-debout', 4.1, 1.6, 7.3, WALL - 0.15, { color: 'white', width: 0.08 }),
    // The fire pipe comes up the west wall and runs down the middle; a branch on each side of it.
    { id: 'incendie', profile: 'pipe', color: 'red', radius: 0.045, points: [[WEST + 0.14, 0.05, 1.3], [WEST + 0.14, SPRINKLERS, 1.3], [WEST + 0.14, SPRINKLERS, -1.4], [EAST - 0.6, SPRINKLERS, -1.4]], heads: heads(-1.4) },
    ...([-4.5, 1.7] as const).map((z, k) => ({ id: `incendie-${k + 1}`, profile: 'pipe', color: 'red', radius: 0.025, from: 'incendie', points: [[WEST + 0.8, SPRINKLERS, -1.4], [WEST + 0.8, SPRINKLERS, z], [EAST - 0.6, SPRINKLERS, z]], heads: heads(z) })),
  ];
}

/**
 * « Usine » (lot USINE-1, greg 2026-12-22, docs/161): the hall of Zindustriel, where waste is made into
 * new cubes, an automated factory in one long hall. Five
 * arrivals in the ceiling, one for each shape, each on its own belt; all come together on one belt
 * that climbs and lets them fall into the grinder. Under it the line goes on (USINE-2, greg
 * 2026-12-23): pressed into cubes, painted by three arms, baked in a long oven and cooled by fans.
 * A first arm stacks them on a pallet; right beside it, a big arm with forks lifts the whole pallet
 * onto a truck, that leaves with six of them through a gate R-01 cannot open. A small vehicle brings the
 * empty pallets from their store, which the same arm takes off. Opposite, the place of the humans. Every rule is a setting of
 * the Lab, listed by Orchestrer. The visitor starts the line; the first pallet on the truck opens the
 * exit.
 */
export function usineRoom(): Room {
  const belts = LINES.flatMap(line => line.points.slice(1).map((_, k) => `${line.id}-${k + 1}`));
  const machines = [...STATIONS.map(([id]) => id), 'bras', 'fourches'];
  const room = demoRoom(usinePlan(), 'carte-usine', 'Usine', {
    spawn: [-11.7, 0, 2.4],
    settings: {
      capabilities: { lamp: 'start', jump: 'start', camera: 'off', projector: 'off', gripper: 'off' },
      loading: { title: 'Usine', mode: 'mix', transmissions: [{ id: 'usine-1', text: 'Vert : les humains. Bleu : les robots. Jaune : le camion, laissez-le passer.' }] },
    },
    entities: structure => {
      const { entities, add, put } = content(structure);
      put('capsule', 'capsule-depart', 'Capsule de départ', [-13.2, 2.4], { mechanism: { type: 'capsule', start: true, opening: 'facade' } }, 1);

      // The distribution: the pieces of each shape fall on a belt of their own, that comes down to the line.
      ARRIVALS.forEach(([shape, label], index) => {
        const x = arrivalX(index);
        add({ id: `arrivee-${shape}`, label: `Arrivée · ${label}`, model: 'part-chute', position: [x, HEIGHT - HOPPER[1] / 2, -6.22], size: HOPPER, color: '#5b8bb0', solid: false,
          mechanism: { type: 'part-source', shape, colors: COLOURS, count: PIECES, every: 24 + (index % 3) * 1.5, size: 0.3 } } as unknown as Entity);
        add({ id: `croisement-${shape}`, label: `Priorité · ${label}`, position: [x, 0.75, LINE], size: [0.6, 0.5, 0.6], color: '#4cd9ff', solid: false, mechanism: { type: 'part-merge', mode: 'alternate' } } as Entity);
      });

      // The line, straight along the wall.
      for (const [id, label, , model, x, work] of STATIONS) put(`kit:${model}`, id, label, [x, LINE], { mechanism: { type: 'part-station', ...work }, ...usualFittings({ model, mechanism: { type: 'part-station', ...work } } as Entity, OPTIONS[id]) });
      for (const [id, x] of [...POSTS, ['borne-4', 16.3] as const]) put('kit:utility-post', id, 'Borne de branchement', [x, -6.72]);
      add({ id: 'butee', label: 'Butée de fin de tapis', position: [END + 0.03, 0.58, LINE], size: [0.06, 0.2, 0.6], color: '#e2b13c', solid: true } as Entity);
      put('kit:stacker-arm', 'bras', 'Bras de palettisation', [END, ARMS], { mechanism: { type: 'part-arm', onto: ['emplacement'], seconds: 2.6, reach: 1.6, columns: 2, rows: 2, layers: 2 }, fittings: ARM_OPTIONS.bras });
      put('kit:pallet-place', 'emplacement', 'Emplacement de palette', [PLACE, ARMS]);

      // The bay: the big arm between the pallet being built and the truck, and the pile of the empty pallets.
      put('kit:fork-arm', 'fourches', 'Gros bras à fourches', [FORKS, ARMS], { mechanism: { type: 'part-arm', onto: ['camion'], from: ['emplacement'], empties: ['agv-palettes'], stock: 'palettes', seconds: 5.5, reach: 2.8, columns: 2, rows: 3, layers: 1 }, fittings: ARM_OPTIONS.fourches });
      put('kit:pallet-stand', 'palettes', 'Pile de palettes vides', [FORKS, ARMS + 2.05], { position: [FORKS, 0.56, ARMS + 2.05], size: [0.86, 1.12, 0.86], mechanism: { type: 'part-stock', count: 8, low: 2 } });
      add(vehicle('pallet-truck', 'camion', 'Camion autonome', [TRUCK, 1], [2, 1.6, 3.9],
        [{ at: [TRUCK, STOP], on: 'camion-plein' }, { at: [TRUCK, NORTH] }, { at: [TUNNEL, NORTH] }, { at: [TUNNEL, -1], wait: 5 }, { at: [TUNNEL, SOUTH] }, { at: [TRUCK, SOUTH], wait: 2 }], 2, 1.2, '#e2a91c'));
      add(vehicle('pallet-agv', 'agv-palettes', 'AGV des palettes vides', [PLACE, -8.2], [0.9, 0.3, 0.9], [{ at: [PLACE, STORE], wait: 2, on: 'palettes' }, { at: [PLACE, DOCK], wait: 16 }], 0, 0.6, '#e8792b'));
      const zone = (id: string, label: string, position: [number, number, number], size: [number, number, number], mechanism: object) => add({ id, label, position, size, color: '#4cd9ff', solid: false, mechanism } as Entity);
      zone('camion-plein', 'Camion plein, du quai à la porte nord', [TRUCK, 0.8, -5.8], [1.4, 1.4, 6.8], { type: 'zone', vehicle: 'full' });
      zone('camion-revient', 'Camion vide devant la porte sud', [TRUCK, 0.8, 4.5], [1.4, 1.4, 5.4], { type: 'zone', vehicle: 'empty' });
      zone('camion-charge', 'Une palette pleine sur le camion', [TRUCK, 0.8, STOP], [1.4, 1.4, 1], { type: 'zone', vehicle: 'loaded' });
      zone('r01-tunnel', 'R-01 dans le tunnel', [23.05, 1, -1.4], [5.8, 2, 20.8], { type: 'zone' });
      zone('r01-sas-nord', 'R-01 derrière la porte nord', [17.6, 1, -9.6], [4.8, 2, 4.6], { type: 'zone' });
      zone('r01-sas-sud', 'R-01 derrière la porte sud', [17.6, 1, 6.7], [4.8, 2, 4.8], { type: 'zone' });
      zone('enlevement', 'Déchargement du camion', [TUNNEL, 1, -1], [2.4, 1.9, 5], { type: 'part-exit' });
      // It charges where it waits for its pallets, against the wall of the store.
      put('kit:agv-dock', 'charge-agv', 'Station de charge de l’AGV', [PLACE, STORE - 0.66]);
      put('kit:utility-post', 'borne-5', 'Borne de branchement', [14.76, STORE - 0.55], {}, 3);
      zone('chargement-agv', 'Chargement de l’AGV en palettes vides', [PLACE, 0.8, STORE], [1.6, 1.4, 1.4], { type: 'part-exit', stock: 'palettes' });
      zone('agv-passe', 'AGV à la porte des palettes', [PLACE, 0.7, -6.9], [1.1, 1.2, 1.7], { type: 'zone', vehicle: 'any' });
      zone('r01-reserve', 'R-01 dans la réserve de palettes', [13.7, 0.9, -8.75], [2.4, 1.6, 3.2], { type: 'zone' });
      const logic = (type: string, id: string, label: string, x: number, mechanism: object) => put(type, id, label, [x, -6.6], { backstage: true, mechanism });
      logic('or', 'r01-derriere', 'R-01 est derrière les portes', 12.4, {});
      logic('or', 'r01-enferme', 'R-01 est du côté du camion', 12.7, {});
      logic('or', 'ouvre-nord', 'Ouvre la porte nord', 13, {});
      logic('or', 'ouvre-sud', 'Ouvre la porte sud', 13.3, {});
      logic('or', 'ouvre-palettes', 'Ouvre la porte des palettes', 13.9, {});
      logic('latch', 'livraison', 'Première palette chargée', 13.6, {});

      // The control desk of the whole line, on the lane of the robots: the line runs when it is started
      // and not stopped by the emergency button; the arrivals can be shut alone, to empty the line.
      const [deskX, deskZ] = DESK;
      put('kit:line-console', 'terminal-ligne', 'Terminal de la ligne', [deskX, deskZ]);
      logic('not', 'sans-arret', 'Pas d’arrêt d’urgence', 14.2, {});
      logic('and', 'ligne-active', 'La ligne tourne', 14.5, {});
      logic('and', 'arrivees-actives', 'Les arrivées tournent', 14.8, {});
      const control = (id: string, label: string, model: string, x: number, size: [number, number, number], color: string, initial: boolean) => add({ id, label, model, position: [deskX + x, 0.53, deskZ + 0.341 + size[2] / 2], size, color, solid: false, mechanism: { type: 'switch', initial } } as Entity);
      control('marche', 'Marche de la ligne', 'button-square', -0.6, [0.24, 0.24, 0.07], '#35c46a', false);
      control('arret-urgence', 'Arrêt d’urgence', 'emergency-stop', 0, [0.22, 0.26, 0.14], '#c0392b', false);
      control('arrivees', 'Arrivées ouvertes', 'toggle-switch', 0.6, [0.16, 0.24, 0.1], '#3a8fd8', true);
      ([['MARCHE', -0.6, '#1f7a45'], ['ARRÊT D’URGENCE', 0, '#b8321f'], ['ARRIVÉES', 0.6, '#1f6f9a']] as const).forEach(([text, x, background], k) => add({ id: `terminal-texte-${k + 1}`, label: `Étiquette · ${text}`, position: [deskX + x, 0.3, deskZ + 0.347], size: [0.56, 0.1, 0.01], color: '#f4f5f3', solid: false,
        mechanism: { type: 'decal', facing: '+z', content: 'text', text, textStyle: { font: 'condensed', bold: true, align: 'center', background }, frame: 'none', clue: false, reveal: 'always' } } as Entity));
      // Under each machine of its panel, the lamp of that machine.
      LAMPS.forEach(([id, label], index) => add({ id: `voyant-${id}`, label: `Voyant · ${label}`, model: 'panel-lamp', position: [deskX + (index - 4) * 0.23, 1.065, deskZ - 0.04], size: [0.09, 0.05, 0.09], color: '#35c46a', solid: false, castShadow: false, mesh: { outline: false }, mechanism: { type: 'lamp' } } as Entity));
      add(board('panneau-usine', 'Zindustriel · hall de revalorisation', ['Terminal : bouton vert, la ligne démarre.', 'Vert : humains. Bleu : robots.', 'Jaune : laissez passer le camion.', 'La sortie s’ouvre à la 1re palette sur le camion.'], [WEST + 0.085, 1.5, 0.3], '+x', 1.7));
      // What each place is, readable from across the hall; what each lane is for, on the ground.
      const sign = (id: string, text: string, x: number, width: number, facing: '+z' | '-z' = '+z', background = '#1c2a33', y = 2.75) => add({ id: `panneau-${id}`, label: `Panneau · ${text}`, position: [x, y, facing === '+z' ? -6.915 : WALL - 0.085], size: [width, 0.42, 0.01], color: '#f4f5f3', solid: false,
        mechanism: { type: 'decal', facing, content: 'text', text, textStyle: { font: 'condensed', bold: true, align: 'center', background }, frame: 'none', clue: false, reveal: 'always' } } as Entity);
      // Higher than the machines: read above them from the lanes.
      STATIONS.forEach(([id, , text, , x], index) => sign(id, `${index + 2} · ${text}`, x, Math.max(1.7, text.length * 0.17), '+z', id === 'presse' ? '#b8321f' : '#1c2a33', 3.3));
      sign('arrivees', '1 · ARRIVÉES', -7.5, 2.4);
      sign('palettes', '8 · PALETTES', 13.4, 1.7, '+z', '#1c2a33', 3.3);
      sign('camion', '9 · CAMION', 15.6, 1.5, '+z', '#1c2a33', 3.3);
      sign('outils', 'MAINTENANCE', -3.4, 1.9, '-z', '#6b4a1f');
      sign('debout', 'POINT DEBOUT', 5.7, 1.9, '-z');
      ROOMS.forEach(([id, text, x]) => sign(id, text, x, Math.max(0.9, text.length * 0.125), '-z', '#1f6f9a'));
      const ground = (id: string, text: string, x: number, z: number, width: number, color: string) => add({ id: `sol-${id}`, label: `Marquage · ${text}`, position: [x, 0.006, z], size: [width, 0.004, 0.42], color, solid: false,
        mechanism: { type: 'decal', facing: '+y', content: 'text', text, textStyle: { font: 'condensed', bold: true, align: 'center' }, frame: 'none', clue: false, reveal: 'always' } } as Entity);
      ground('robots', 'ROBOTS', -5, ROBOTS, 1.5, '#2f7fe0');
      ground('humains', 'HUMAINS', -5, HUMANS, 1.7, '#1f9a55');
      ground('camion', 'CAMION', TRUCK, 1.6, 1.2, '#e2b13c');
      put('exit', 'sortie', 'Trappe de sortie', [15.7, WALL - 0.25], { model: 'exit-hatch', mechanism: { type: 'exit', locked: true } }, 2);
      put('kit:quadruped', 'ronde', 'Robot de ronde', [-12, ROBOTS], { route: { points: [[9, 0, 0]], mode: 'cycle', speed: 0.6, dwell: 3 } });

      // The place of the humans, along the south wall, between the doors: what is against it looks north.
      const place = (kind: string, id: string, label: string, x: number, z: number, turns = 2, y?: number) => {
        const made = put(`kit:${kind}`, id, label, [x, z], {}, turns);
        if (y !== undefined) made.position[1] = y;
      };
      const face = WALL - 0.11;
      const dressed = (key: string, id: string, label: string, x: number, height: number, depth: number, arrangement: number) =>
        add(...dressedEntities(key, { prefix: id, baseId: id, label, position: [x, height / 2, WALL - 0.12 - depth / 2], yaw: 2, assembly: `${id}-garni`, arrangement }));
      /** A poster of the game's library, on the south wall. */
      const poster = (name: string, label: string, x: number, height = 0.8) => add({ id: `affiche-${name}`, label: `Affiche · ${label}`, position: [x, 1.65, WALL - 0.085], size: [0.8, height, 0.01], color: '#ffffff', solid: false,
        mechanism: { type: 'decal', facing: '-z', content: 'texture', texture: `img-poster-agir-${name}`, frame: 'none', clue: false, reveal: 'always' } } as Entity);

      // Cabinets, tools and repairs.
      dressed('dressed-storage-rack', 'pieces-rechange', 'Rayonnage de pièces de rechange', -8.9, 2, 0.6, 1);
      place('tambour-cabinet', 'armoire-outils', 'Armoire à outils', 8.15, WALL - 0.35);
      dressed('dressed-workbench', 'etabli-mecanique', 'Établi de mécanique', -4.25, 0.9, 0.6, 0);
      dressed('dressed-workbench', 'etabli-robots', 'Établi de réparation des robots', -2.97, 0.9, 0.6, 2);
      place('tool-pegboard', 'outils-1', 'Panneau à outils', -4.25, face, 2, 1.7);
      place('tool-pegboard', 'outils-2', 'Panneau à outils', -2.97, face, 2, 1.7);
      place('drill-press', 'perceuse', 'Perceuse à colonne', -2, WALL - 0.45);
      place('diagnostic-station', 'diagnostic', 'Poste de diagnostic', 0.1, WALL - 0.45);
      place('welding-cart', 'soudure', 'Chariot de soudure', 0.95, WALL - 0.45);
      place('waste-sorting', 'poubelles', 'Poubelles de tri', 2.1, WALL - 0.36);
      place('pallet', 'palette-reparation', 'Palette de réparation', -8.4, 2.2);
      place('wreck-opened', 'robot-a-reparer', 'Robot à réparer', -8.4, 2.2, 2, 0.15 + 0.2215);
      place('toolbox', 'caisse-outils', 'Caisse à outils', -7.65, 3.1, 1);

      // Meetings on one's feet: the figures of the day on the wall, a high table.
      put('kit:video-conference-screen', 'television', 'Télévision', [4.95, WALL - 0.15], { screen: { show: 'clip', clip: 'results' } }, 2).position[1] = 1.65;
      place('whiteboard', 'tableau-blanc', 'Tableau blanc', 6.45, face, 2, 1.65);
      add({ id: 'table-haute', label: 'Table haute', position: [5.7, 0.55, 2.7], size: [1.2, 1.1, 0.6], color: '#8a6a4a', solid: true, model: 'table' } as Entity);
      place('planning-board', 'planning', 'Planning', 9.1, face, 2, 1.65);
      place('mimic-board', 'synoptique', 'Tableau synoptique', 10.7, WALL - 0.14, 2, 1.7);
      place('water-cooler', 'fontaine', 'Fontaine à eau', 9.05, WALL - 0.3);
      place('chemical-cabinet', 'armoire-peintures', 'Armoire à peintures', 13.9, WALL - 0.37);
      place('trash-bin', 'corbeille-1', 'Corbeille', 7.5, WALL - 0.32);
      place('trash-bin', 'corbeille-2', 'Corbeille', 9.5, WALL - 0.32);
      // The other neons hang in two rows beside the lamps that light the hall: the same tube (greg 2026-12-23), with no light of its own to compute.
      ([-4, 1.4] as const).forEach((z, row) => [-11.6, -6.6, -1.6, 3.4, 8.4, ...(row ? [13.4] : [])].forEach((x, k) => add({ id: `neon-${row + 1}-${k + 1}`, label: 'Néon suspendu', model: 'pendant-batten', position: [x, HEIGHT - 0.55, z], size: [1.2, 1.1, 0.12], color: '#e8f2ff', solid: false, castShadow: false } as Entity)));
      // Fire: an extinguisher under its sign in each part of the hall, the way out in green, the plan.
      const plate = (id: string, label: string, symbol: 'exit' | 'fire', position: [number, number, number], facing: '+z' | '-z' | '+x', size: [number, number], background: string) => add({ id, label, position,
        size: facing === '+x' ? [0.01, size[1], size[0]] : [size[0], size[1], 0.01], color: '#ffffff', solid: false,
        mechanism: { type: 'decal', facing, content: 'symbol', symbol, textStyle: { font: 'sans', bold: true, align: 'center', background }, frame: 'none', clue: false, reveal: 'always' } } as Entity);
      ([[14.6, '-z'], [-9.75, '-z'], [6.05, '-z'], [3.55, '+z'], [12, '+z']] as const).forEach(([x, facing], k) => {
        const south = facing === '-z';
        place('fire-extinguisher', `extincteur-${k + 1}`, 'Extincteur', x, south ? WALL - 0.17 : -6.84, south ? 2 : 0, 0.75);
        plate(`signe-extincteur-${k + 1}`, 'Panneau Extincteur', 'fire', [x, 1.45, south ? WALL - 0.085 : -6.915], facing, [0.3, 0.3], '#c42a22');
      });
      plate('secours-trappe', 'Panneau Sortie de secours', 'exit', [15.7, 2.5, WALL - 0.085], '-z', [1, 0.5], '#1e8a4c');
      plate('secours-couloir', 'Panneau Sortie de secours', 'exit', [-9.55, 2.5, WALL - 0.085], '-z', [0.7, 0.35], '#1e8a4c');
      plate('secours-ouest', 'Panneau Sortie de secours', 'exit', [WEST + 0.085, 2.6, 0.3], '+x', [1, 0.5], '#1e8a4c');
      place('evacuation-plan', 'plan-evacuation', 'Plan d’évacuation', -12.8, WALL - 0.09, 2, 1.6);
      poster('performances', 'Surperformance', -11.9);
      poster('cadence-jaune', 'Idées validées', 1.05);
      poster('vite', 'Plus vite, plus loin', 2.1, 0.88);
      poster('qualite', 'Ça passe', 13.95);
      poster('eco', 'Éco-responsable', 8.15);
      // The name of the place across the west wall, and its green message (greg 2026-12-22).
      const west = (id: string, label: string, [y, z]: readonly [number, number], [width, height]: readonly [number, number], mechanism: object) => add({ id, label, position: [WEST + 0.085, y, z], size: [0.01, height, width], color: '#f4f5f3', solid: false,
        mechanism: { type: 'decal', facing: '+x', frame: 'none', clue: false, reveal: 'always', ...mechanism } } as Entity);
      const words = (text: string, background: string) => ({ content: 'text', text, textStyle: { font: 'condensed', bold: true, align: 'center', background } });
      west('enseigne-zindustriel', 'Enseigne · Zindustriel', [4.4, -1.4], [5, 0.75], words('ZINDUSTRIEL', '#1f7a45'));
      west('enseigne-metier', 'Enseigne · Revalorisation des déchets', [3.8, -1.4], [5, 0.4], words('REVALORISATION DES DÉCHETS', '#1c2a33'));
      west('grande-affiche-eco', 'Grande affiche · Éco-responsable', [2.75, 2.5], [1.5, 1.48], { content: 'texture', texture: 'img-poster-agir-eco' });
      west('slogan-eco', 'Affiche · Nos engagements', [1.75, 2.5], [1.5, 0.4], words('100 % REVALORISÉ\n0 % JETÉ', '#1f7a45'));

      // Around the arms.
      place('robot-controller', 'armoire-bras', 'Armoire de commande du bras', 12.6, -6.6, 0);
      place('robot-controller', 'armoire-fourches', 'Armoire de commande du gros bras', 15.3, -6.6, 0);
      place('traffic-cone', 'cone-1', 'Cône', 11.4, -1.6);
      ([1.4, 2.6] as const).forEach((z, k) => place('safety-fence', `barriere-${k + 1}`, 'Barrière du quai', 16.6, z, 1));
      add(...baseContent({ entities: [...structure.entities, ...entities] }));
      return entities;
    },
    links: [
      { from: 'r01-sas-nord', to: 'r01-derriere', input: 'a' }, { from: 'r01-sas-sud', to: 'r01-derriere', input: 'b' },
      { from: 'r01-derriere', to: 'r01-enferme', input: 'a' }, { from: 'r01-tunnel', to: 'r01-enferme', input: 'b' },
      { from: 'camion-plein', to: 'ouvre-nord', input: 'a' }, { from: 'r01-enferme', to: 'ouvre-nord', input: 'b' }, { from: 'ouvre-nord', to: 'plan-door-porte-nord' },
      { from: 'camion-revient', to: 'ouvre-sud', input: 'a' }, { from: 'r01-enferme', to: 'ouvre-sud', input: 'b' }, { from: 'ouvre-sud', to: 'plan-door-porte-sud' },
      { from: 'palettes', to: 'chargement-agv' },
      { from: 'agv-passe', to: 'ouvre-palettes', input: 'a' }, { from: 'r01-reserve', to: 'ouvre-palettes', input: 'b' }, { from: 'ouvre-palettes', to: 'plan-door-porte-palettes' },
      { from: 'camion-charge', to: 'livraison', input: 'set' }, { from: 'livraison', to: 'sortie' },
      { from: 'arret-urgence', to: 'sans-arret' },
      { from: 'marche', to: 'ligne-active', input: 'a' }, { from: 'sans-arret', to: 'ligne-active', input: 'b' },
      { from: 'ligne-active', to: 'arrivees-actives', input: 'a' }, { from: 'arrivees', to: 'arrivees-actives', input: 'b' },
      ...ARRIVALS.map(([shape]) => ({ from: 'arrivees-actives', to: `arrivee-${shape}` })),
      ...machines.map(to => ({ from: 'ligne-active', to })),
      ...LAMPS.filter(([from]) => from !== SENSOR).map(([from]) => ({ from, to: `voyant-${from}` })),
    ],
    reactions: [
      { id: 'intro', label: 'Arrivée', when: [{ on: 'level-starts' }], do: [say('Hall de revalorisation des déchets. La ligne est à l’arrêt. Le bouton vert du terminal, devant le tapis qui monte, la met en marche.', 5)] },
      { id: 'livre', label: 'Première palette chargée', once: true, when: [{ on: 'turns-on', entity: 'livraison' }], do: [cue('success'), say('Première palette sur le camion : la sortie est ouverte.')] },
    ],
    objectives: { order: 'sequence', steps: [
      { id: 'marche', label: 'Mettre la ligne en marche', signal: 'marche', expected: true },
      { id: 'livraison', label: 'Attendre la première palette sur le camion', signal: 'livraison', expected: true },
    ] },
    // The pale floor sends its light back up to the ceiling.
    lighting: { ...STANDARD_LIGHTING, ambient: 2.25, ground: '#aeb6ba', fill: { ...STANDARD_LIGHTING.fill, intensity: 2 } },
    routes: routes(),
  });
  // The belts are laid as the Lab lays them, by points, then wired to the console.
  const laid = LINES.reduce((made, line) => {
    const next = withConveyorLine(made, line);
    if ('reason' in next) throw new Error(`Usine : ${next.reason}`);
    return next.room;
  }, room);
  // A stopper before the press and the paint: one piece at a time, when they call for it (docs/177).
  const spaced = (['presse', 'peinture'] as const).reduce((made: Room, machine) => {
    const next = withStopper(made, machine);
    if (typeof next === 'string') throw new Error(`Usine : ${next}`);
    return next.room;
  }, laid);
  // The sensor that lights the last lamp of the desk, then the cables and pipes, from each point to its post.
  const sensed = withSensor(spaced, 'marquage', 'out');
  if (typeof sensed === 'string') throw new Error(`Usine : ${sensed}`);
  const counted = withCounter(sensed.room, 'marquage');
  if (typeof counted === 'string') throw new Error(`Usine : ${counted}`);
  const plugged = POSTS.reduce((made, [post, , machines]) => machines.reduce((one, machine) => OPTIONS[machine].filter(item => isPort(item.kind)).reduce((now, { kind }) => {
    const next = plug(now, machine, kind as PortKind, post);
    if (typeof next === 'string') throw new Error(`Usine : ${next}`);
    return next;
  }, one), made), counted.room);
  // The motors of the belts of the line, its control desk and the big arm.
  const driven = { ...plugged, entities: plugged.entities.map(entity => (MOTORS.includes(entity.id) ? { ...entity, fittings: [{ kind: 'power' }] } as Entity : entity)) };
  const wired = ([['montee-1', 'power', 'borne-1', 'high'], ['montee-2', 'power', 'borne-1', 'high'], ['chaine-1', 'power', 'borne-2', 'high'], ['chaine-2', 'power', 'borne-3', 'high'], ['terminal-ligne', 'power', 'borne-1', 'floor'], ['terminal-ligne', 'data', 'borne-1', 'floor'], ['fourches', 'power', 'borne-4', 'floor'], ['charge-agv', 'power', 'borne-5', 'floor'], ['charge-agv', 'data', 'borne-5', 'floor']] as const).reduce((now, [machine, kind, post, way]) => {
    const next = plug(now, machine, kind, post, way);
    if (typeof next === 'string') throw new Error(`Usine : ${machine} ${next}`);
    return next;
  }, driven as Room);
  return withArcade({ ...wired, links: [...wired.links, { from: SENSOR, to: `voyant-${SENSOR}` } as Room['links'][number], ...belts.map(to => ({ from: 'ligne-active', to, input: 'in' as const }))] });
}
