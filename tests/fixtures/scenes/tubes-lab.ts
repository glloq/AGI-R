import { board, content, demoRoom } from '../../../src/content/demos/demo-kit';
import { ROOM_THEMES } from '../../../src/content/floor-plan-data';
import type { Entity, FloorPlanInput, Room } from '../../../src/content/room';
import type { Cable, Pipe, TubePoint } from '../../../src/content/route-schema';
import { withSolidBodies } from '../../../src/content/tube-solid';

type Box = [number, number];

/** A box given by its extents on X, Y and Z. */
const box = (id: string, label: string, x: Box, y: Box, z: Box, color: string, extra: Partial<Entity> = {}): Entity => ({
  id, label, position: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], size: [x[1] - x[0], y[1] - y[0], z[1] - z[0]], color, solid: true, ...extra,
} as Entity);

/** The room: 8 × 6 m, 2.8 m high, walls of 15 cm centred on its edges. */
const HEIGHT = 2.8;
const WALL = 0.15;
const ROOM = { x: [-4, 4] as Box, z: [-3, 3] as Box };
/** Inner faces of the walls. */
const INNER = { west: ROOM.x[0] + WALL / 2, east: ROOM.x[1] - WALL / 2, north: ROOM.z[0] + WALL / 2, south: ROOM.z[1] - WALL / 2 };

/**
 * Points of a tube laid on a surface: its centre a radius off the surface, and the face (the
 * outward normal: 1 +x, 2 −x, 3 +y, 4 −y, 5 +z, 6 −z, docs/55 § 3).
 */
const on = {
  floor: (x: number, z: number, r: number): TubePoint => [x, r, z, 3],
  ceiling: (x: number, z: number, r: number): TubePoint => [x, HEIGHT - r, z, 4],
  north: (x: number, y: number, r: number): TubePoint => [x, y, INNER.north + r, 5],
  south: (x: number, y: number, r: number): TubePoint => [x, y, INNER.south - r, 6],
  west: (y: number, z: number, r: number): TubePoint => [INNER.west + r, y, z, 1],
  east: (y: number, z: number, r: number): TubePoint => [INNER.east - r, y, z, 2],
  top: (x: number, y: number, z: number, r: number): TubePoint => [x, y + r, z, 3],
};

function plan(): FloorPlanInput {
  const theme = ROOM_THEMES.technical;
  return {
    version: 1, height: HEIGHT, wall: WALL,
    rooms: [{ id: 'serveurs', label: 'Salle serveur', x: ROOM.x[0], z: ROOM.z[0], width: 8, depth: 6, theme: 'technical', floor: theme.floor, ceiling: theme.ceiling, walls: theme.walls, lights: true }],
    doors: [],
  };
}

const RACKS = [-3.2, -2.5, -1.8, -1.1];
const RACK_TOP = 2;
/** A cable as written here: bare unless said otherwise. */
type CableData = Omit<Cable, 'look'> & { look?: Cable['look'] };
const CABLE_COLOURS: Cable['color'][] = ['black', 'grey', 'red', 'blue', 'yellow', 'earth', 'black', 'grey'];

/** 17 cables: 8 from the racks over the ceiling to the patch panel, 3 slung across, 4 on the floor, a busbar trunk and a conduit. */
function cables(): CableData[] {
  const r = 0.008;
  const list: CableData[] = [];
  // From the top of each rack up to the ceiling, along it, then down the east wall to the panel.
  RACKS.forEach((x, rack) => {
    for (const side of [0, 1]) {
      const index = rack * 2 + side;
      const z = -2.55 + side * 0.25 + rack * 0.03;
      list.push({
        id: `baie-${index + 1}`, profile: 'cable', color: CABLE_COLOURS[index]!, radius: r, sag: 0.15,
        // The red one leads to the switch and glows with it (signal cable, docs/55 § 8.2).
        ...(index === 2 ? { signal: 'interrupteur-baie' } : {}),
        points: [on.top(x + 0.15 - side * 0.3, RACK_TOP, z, r), on.ceiling(x + 0.15 - side * 0.3, z, r), on.ceiling(INNER.east - 0.05 - index * 0.025, z, r), on.ceiling(INNER.east - 0.05 - index * 0.025, -1.4 + index * 0.03, r), on.east(HEIGHT - 0.3, -1.4 + index * 0.03, r), on.east(1.55, -1.4 + index * 0.03, r)],
      });
    }
  });
  // Slung from the west wall to the east wall: they sag in the air.
  (['red', 'blue', 'yellow'] as const).forEach((color, index) => {
    list.push({ id: `travers-${index + 1}`, profile: 'cable', color, radius: 0.01, sag: 0.04 + index * 0.02, points: [on.west(2.3, 0.2 + index * 0.5, 0.01), on.east(2.3, 0.2 + index * 0.5, 0.01)] });
  });
  // On the floor, from the desk to the racks and to the panel.
  list.push(
    { id: 'sol-1', profile: 'cable', color: 'black', radius: 0.01, sag: 0, points: [on.floor(1.5, 1.2, 0.01), on.floor(-1.5, 1.2, 0.01), on.floor(-1.5, -1.7, 0.01)] },
    { id: 'sol-2', profile: 'cable', color: 'grey', radius: 0.01, sag: 0, points: [on.floor(1.5, 1.3, 0.01), on.floor(-1.6, 1.3, 0.01), on.floor(-1.6, -1.7, 0.01)] },
    { id: 'sol-3', profile: 'cable', color: 'blue', radius: 0.006, sag: 0, points: [on.floor(1.8, 1.0, 0.006), on.floor(3.2, 1.0, 0.006), on.floor(3.2, -1.2, 0.006)] },
    { id: 'sol-4', profile: 'cable', color: 'earth', radius: 0.008, sag: 0, points: [on.floor(-3.6, 0.6, 0.008), on.floor(-3.6, -1.7, 0.008)] },
  );
  // A busbar trunk high on the north wall (docs/55 § 3.2), and a cable in a conduit down from it.
  list.push(
    { id: 'canalisation', profile: 'cable', look: 'busbar', color: 'grey', radius: 0.025, sag: 0, points: [on.north(-0.6, 2.45, 0.025), on.north(3.6, 2.45, 0.025)] },
    { id: 'gaine', profile: 'cable', look: 'conduit', color: 'grey', radius: 0.01, sag: 0, points: [on.north(3.0, 2.4, 0.01), on.north(3.0, 0.9, 0.01), on.north(3.6, 0.9, 0.01)] },
  );
  return list;
}

/** 7 pipes: two along the west wall, two along the south wall, one in the air, one big on the ceiling, one solid on the floor. */
function pipes(): Pipe[] {
  const list: Pipe[] = [];
  // West wall: along it at 60 and 90 cm, then up the wall at its south end.
  (['green', 'blue'] as const).forEach((color, index) => {
    const r = 0.035;
    const y = 0.6 + index * 0.3;
    const z = 2.0 + index * 0.15;
    list.push({ id: `ouest-${index + 1}`, profile: 'pipe', color, radius: r, clamps: true, points: [on.west(y, -1.0, r), on.west(y, z, r), on.west(HEIGHT - 0.25, z, r)] });
  });
  // South wall: from the west to the tank, the last part down into the floor.
  (['red', 'yellow'] as const).forEach((color, index) => {
    const r = 0.03;
    const y = 0.35 + index * 0.3;
    const x = 1.6 + index * 0.2;
    list.push({ id: `sud-${index + 1}`, profile: 'pipe', color, radius: r, clamps: true, points: [on.south(-3.0, y, r), on.south(x, y, r), [x, r, INNER.south - r, 3]] });
  });
  // From the top of the tank up, across the room in the air, then down to the desk.
  list.push({ id: 'cuve', profile: 'pipe', color: 'orange', radius: 0.04, clamps: false, points: [on.top(3, 1.6, 2.3, 0.04), [3, 2.4, 2.3], [0.5, 2.4, 2.3], [0.5, 2.4, 0.6]] });
  // A big pipe along the ceiling, from wall to wall, between the ceiling lights.
  const big = 0.08;
  list.push({ id: 'collecteur', profile: 'pipe', color: 'metal', radius: big, clamps: true, points: [on.north(1.0, HEIGHT - big, big), on.ceiling(1.0, -2.6, big), on.ceiling(1.0, 2.6, big), on.south(1.0, HEIGHT - big, big)] });
  // A solid pipe on the floor (lot T3c), from the west wall: 12 cm high, the robot cannot cross it.
  const low = 0.06;
  list.push({ id: 'solide', profile: 'pipe', color: 'yellow', radius: low, clamps: true, solid: true, points: [on.floor(INNER.west + low, 1.8, low), on.floor(-2.2, 1.8, low)] });
  return list;
}

/**
 * « Câbles et tuyaux » (docs/55, lot T0): the qualification scene of tubes, the loaded room of
 * the study (15 cables and 6 pipes), and since T2 a busbar trunk and a conduit. Cables from the racks over the ceiling down to the patch
 * panel, three slung across the room, four on the floor; pipes along the walls with clamps, one
 * in the air with three bends, a big one along the ceiling. One draw for every tube, one more for the signal cable. The red
 * cable from the racks leads to the switch under the panel, which lights its lamp: the objective.
 */
export function tubesLabRoom(): Room {
  return demoRoom(plan(), 'tubes-lab', 'Câbles et tuyaux', {
    spawn: [0, 0, 1.6],
    entities: room => {
      const { entities, add, put } = content(room);
      put('switch', 'interrupteur-baie', 'Interrupteur sous le panneau de brassage', [3.75, -1.0]);
      put('lamp', 'voyant-baie', 'Voyant', [3.75, -0.4]);
      add(
        ...RACKS.map((x, index) => box(`baie-${index + 1}`, 'Baie serveur', [x - 0.3, x + 0.3], [0, RACK_TOP], [-2.9, -1.9], '#2c343a')),
        box('brassage', 'Panneau de brassage', [INNER.east - 0.08, INNER.east], [1.5, 2.3], [-1.5, -1.1], '#1b1f23'),
        box('cuve', 'Cuve', [2.5, 3.5], [0, 1.6], [1.8, 2.8], '#7d8a8f'),
        box('bureau', 'Bureau', [1.2, 2.6], [0, 0.75], [0.6, 1.4], '#8a6440'),
        board('panneau-tubes', 'Câbles et tuyaux', [
          'Câbles des baies : plafond, puis panneau.',
          'Trois câbles pendent d’un mur à l’autre.',
          'Tuyaux : murs avec colliers, un en l’air.',
          'Le câble rouge mène à l’interrupteur.',
        ], [0.8, 1.3, INNER.north + 0.01], '+z', 1.8),
      );
      return entities;
    },
    links: [{ from: 'interrupteur-baie', to: 'voyant-baie' }],
    // The low pipe across the west of the floor is solid (lot T3c): the robot runs into it.
    routes: withSolidBodies({ routes: [...cables(), ...pipes()] }).routes,
  });
}
