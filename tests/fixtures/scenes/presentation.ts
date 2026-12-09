import { createClosedRoom } from '../../../src/content/room-builder';
import { insertPrefab, type Prefab } from '../../../src/content/prefabs';
import { type Entity, type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';
import { applyRoomStyle, roomStyles, type RoomStyleId } from '../../../src/content/room-styles';

type Vec3 = [number, number, number];

/**
 * Presentation rooms: closed rooms (ceiling, full-height walls) that gather the examples of one
 * family. Each example (« station ») is taken from its tested setup, without its old shell:
 * - a station with a door gets its own cell along the north wall: full-height front wall, the door
 *   in an opening and a lintel above it (the door slides up into the lintel);
 * - a station without door gets a bay: full-height side walls, open on the hall, so beams and
 *   lamps never reach the neighbouring station.
 * The logic of each station is unchanged (same entities and links, ids scoped by station).
 */
export interface StationSpec {
  /** Stable key (also the old scene key, kept as an alias). */
  readonly key: string;
  readonly label: string;
  /** Short instructions painted on the station's panel. */
  readonly guide: string;
  readonly source: () => Promise<unknown> | unknown;
  /** Door of the station (cell); none for a bay. */
  readonly door?: string;
  /** Extra entities of the source to leave out (old low walls replaced by the cell). */
  readonly drop?: readonly string[];
  /**
   * Bay as large as the old room: its walls stand where the old ones stood (lamps and marks
   * fixed to them stay on a wall). By default a bay fits the parts with a margin.
   */
  readonly fullBay?: boolean;
}

export interface PresentationSpec {
  readonly id: string;
  readonly title: string;
  readonly style: RoomStyleId;
  readonly lighting?: Room['lighting'];
  /** Free space on each side of a station (0.4 m by default). */
  readonly margin?: number;
  readonly stations: readonly StationSpec[];
}

export interface PresentationRoom {
  readonly room: Room;
  /** Where the robot starts to try each station (its original start, moved with it). */
  readonly spawns: Readonly<Record<string, Vec3>>;
}

export const PRESENTATION_HEIGHT = 2.4;
const WALL = 0.2;
const CELL_DEPTH = 1.4;
const MARGIN = 0.4;
/** Wall on each side of a door, inside its closet. */
const CLOSET_SIDE = 0.3;
const SHELL_ID = /^(floor|ceiling)$|^partition(-|$)/;

const box = (entity: Pick<Entity, 'position' | 'size'>, axis: 0 | 1 | 2) =>
  [entity.position[axis] - entity.size[axis] / 2, entity.position[axis] + entity.size[axis] / 2] as const;

/** The setup of a station: its parts (without the old shell), door, start and source bounds. */
function extract(spec: StationSpec, input: unknown) {
  const source = roomSchema.parse(input);
  const floor = source.entities.find(entity => entity.id === 'floor');
  if (!floor) throw new Error(`Station ${spec.key} : sol introuvable.`);
  const [west, east] = box(floor, 0);
  const [north, south] = box(floor, 2);
  // Inner faces of the old walls (where wall-mounted parts were fixed).
  const tall = source.entities.filter(entity => entity.solid && !entity.mechanism && entity.size[1] >= 1.5 && entity.id !== 'floor');
  const face = (axis: 0 | 2, side: -1 | 1, edge: number) => {
    const faces = tall.filter(entity => entity.size[axis] <= 0.3 && Math.abs(box(entity, axis)[side < 0 ? 0 : 1] - edge) <= 0.35)
      .map(entity => box(entity, axis)[side < 0 ? 1 : 0]);
    return faces.length ? (side < 0 ? Math.max(...faces) : Math.min(...faces)) : edge;
  };
  const interior = { west: face(0, -1, west), east: face(0, 1, east), north: face(2, -1, north) };
  // Old shell: floor, ceiling, partitions, and every plain solid box standing on the room edge.
  const onEdge = (entity: Entity) => {
    const [x0, x1] = box(entity, 0);
    const [z0, z1] = box(entity, 2);
    return x0 <= west + 0.35 || x1 >= east - 0.35 || z0 <= north + 0.35 || z1 >= south - 0.35;
  };
  const dropped = (entity: Entity) => SHELL_ID.test(entity.id) || spec.drop?.includes(entity.id) ||
    (entity.solid && !entity.mechanism && !entity.model && Math.max(entity.size[0], entity.size[2]) >= 1.5 && onEdge(entity));
  // Ids from a prefab (« cipher-1-door ») are scoped again by the insertion: keep them readable.
  const prefix = `${spec.key}-1-`;
  const strip = (id: string) => id.startsWith(prefix) ? id.slice(prefix.length) : id;
  const ids = new Set(source.entities.filter(entity => !dropped(entity)).map(entity => entity.id));
  const parts = source.entities.filter(entity => ids.has(entity.id)).map(entity => {
    const copy = structuredClone(entity);
    copy.id = strip(copy.id);
    if (copy.parent) copy.parent = ids.has(copy.parent) ? strip(copy.parent) : undefined;
    if (copy.parent === undefined) delete copy.parent;
    if (copy.mount) copy.mount = strip(copy.mount);
    const mechanism = copy.mechanism;
    if (mechanism?.type === 'socket') mechanism.item = strip(mechanism.item);
    if (mechanism?.type === 'printer') mechanism.sheet = strip(mechanism.sheet);
    if (mechanism?.type === 'decal' && mechanism.light) mechanism.light = strip(mechanism.light);
    if (mechanism?.type === 'ai-console') mechanism.accepts = mechanism.accepts.map(strip);
    return copy;
  });
  const links = source.links.filter(link => ids.has(link.from) && ids.has(link.to)).map(link => ({ ...link, from: strip(link.from), to: strip(link.to) }));
  const door = spec.door ? parts.find(entity => entity.id === strip(spec.door!)) : undefined;
  // A door, or a sliding gate driven by an angle (coulisse).
  if (spec.door && door?.mechanism?.type !== 'door' && door?.mechanism?.type !== 'slider') throw new Error(`Station ${spec.key} : porte ${spec.door} introuvable.`);
  return { source, parts, links, door, north: interior.north, interior, spawn: source.spawn as Vec3 };
}

/** A painted control board (dark sign, keys drawn as key caps), facing the hall. */
function panel(id: string, title: string, guide: string, position: Vec3, width: number): Entity {
  const words = guide.split(/\s+/);
  const lines: string[] = [];
  const perLine = Math.max(24, Math.round(width * 26));
  for (const word of words) {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= perLine) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  const shown = lines.length > 6 ? [...lines.slice(0, 5), `${lines[5]!.slice(0, perLine - 1)}…`] : lines;
  return {
    id, label: `Panneau · ${title}`, position, size: [width, 0.62, 0.01], color: '#15222c', solid: false,
    mechanism: { type: 'decal', facing: '+z', content: 'document', document: { title: title.slice(0, 40), lines: shown.map(line => line.slice(0, 60)), style: 'panel' }, frame: 'none', clue: true, reveal: 'always' },
  } as Entity;
}

const wallBox = (id: string, label: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Entity => ({
  id, label, position: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0], color: '#536a76', solid: true,
} as Entity);

/** Builds a presentation room from its stations (laid out west to east along the north wall). */
export async function buildPresentation(spec: PresentationSpec): Promise<PresentationRoom> {
  const height = PRESENTATION_HEIGHT;
  const stations = await Promise.all(spec.stations.map(async station => {
    const setup = extract(station, await station.source());
    // Local frame: the door (cells) or the middle of the parts on the old north wall (bays).
    const xs = setup.parts.flatMap(entity => box(entity, 0));
    const full = !setup.door && station.fullBay;
    const origin: Vec3 = setup.door
      ? [setup.door.position[0], 0, setup.door.position[2]]
      : full ? [(setup.interior.west + setup.interior.east) / 2, 0, setup.north] : [(Math.min(...xs) + Math.max(...xs)) / 2, 0, setup.north];
    const local = (point: readonly number[]): Vec3 => [point[0]! - origin[0], point[1]!, point[2]! - origin[2]];
    const margin = full ? 0 : spec.margin ?? MARGIN;
    const left = (full ? setup.interior.west : Math.min(...xs, setup.spawn[0])) - origin[0];
    const right = (full ? setup.interior.east : Math.max(...xs, setup.spawn[0])) - origin[0];
    const front = Math.max(...setup.parts.flatMap(entity => box(entity, 2)), setup.spawn[2]) - origin[2];
    const width = Math.max(right - left + 2 * margin, (setup.door?.size[0] ?? 0) + 0.8);
    // Cells: the setup stands in front of the door; bays: on the north wall.
    const depth = (setup.door ? CELL_DEPTH + WALL / 2 : 0) + front;
    return { station, setup, local, left, right, width, depth, margin };
  }));
  const width = stations.reduce((sum, item) => sum + item.width, 0);
  if (width > 12) throw new Error(`${spec.id} : ${width.toFixed(1)} m de stations, 12 m au plus.`);
  const depth = Math.min(12, Math.max(5, Math.max(...stations.map(item => item.depth)) + 1.6));
  const roomDepth = Math.ceil(depth * 10) / 10;
  const shell = createClosedRoom(spec.id, spec.title, { width: Math.max(4, Math.ceil(width * 10) / 10), depth: Math.ceil(depth * 10) / 10, height });
  const roomWidth = Math.max(4, Math.ceil(width * 10) / 10);
  const northFace = -Math.ceil(depth * 10) / 20;
  let room: Room = { ...shell, entities: shell.entities.map(entity => {
    const { finish: _finish, ...rest } = entity;
    void _finish;
    return rest as Entity;
  }) };
  const walls: Entity[] = [];
  const spawns: Record<string, Vec3> = {};
  let cursor = -roomWidth / 2 + (roomWidth - width) / 2;
  const enclosure: number[] = [];
  for (const [index, item] of stations.entries()) {
    const { station, setup, local } = item;
    const cellLeft = cursor;
    const cellRight = cursor + item.width;
    const x = cellLeft + item.margin - item.left + (item.width - (item.right - item.left) - 2 * item.margin) / 2;
    const doorZ = northFace + CELL_DEPTH + WALL / 2;
    const anchor: Vec3 = [x, 0, setup.door ? doorZ : northFace];
    // Lamps of a taller old room come down under the ceiling.
    const parts: Entity[] = setup.parts.map(entity => {
      const position = local(entity.position);
      if (position[1] + entity.size[1] / 2 > height - 0.01) position[1] = height - 0.01 - entity.size[1] / 2;
      return { ...entity, position };
    });
    if (setup.door) {
      const door = setup.door;
      const doorTop = door.position[1] + door.size[1] / 2;
      const half = door.size[0] / 2;
      // What stood in the old partition (lamps, logic boxes, a stand and its picture) moves onto
      // the wall face, all by the same distance so that parts stay together.
      const inWall = parts.filter(part => part.id !== door.id && box(part, 2)[0] < WALL / 2 && box(part, 2)[1] > -WALL / 2);
      const shift = Math.max(0, ...inWall.map(part => WALL / 2 + 0.005 - box(part, 2)[0]));
      for (const part of inWall) part.position = [part.position[0], part.position[1], part.position[2] + shift];
      const z0 = doorZ - WALL / 2;
      const z1 = doorZ + WALL / 2;
      // A closet just around the door: full-height sides and front, lintel above the opening.
      // The rest of the setup (even parts beside the closet, like a console) stays in the hall.
      const left = Math.max(cellLeft + 0.075, x - half - CLOSET_SIDE);
      const right = Math.min(cellRight - 0.075, x + half + CLOSET_SIDE);
      walls.push(
        wallBox(`${station.key}-front-west`, `Mur de la cellule ${station.label}`, left, x - half, 0, height, z0, z1),
        wallBox(`${station.key}-front-east`, `Mur de la cellule ${station.label}`, x + half, right, 0, height, z0, z1),
        wallBox(`${station.key}-lintel`, `Linteau ${station.label}`, x - half, x + half, doorTop, height, z0, z1),
        wallBox(`${station.key}-closet-west`, `Mur de la cellule ${station.label}`, left - 0.15, left, 0, height, northFace, z1),
        wallBox(`${station.key}-closet-east`, `Mur de la cellule ${station.label}`, right, right + 0.15, 0, height, northFace, z1),
        panel(`${station.key}-panel`, station.label, station.guide, [x, Math.min(height - 0.36, doorTop + 0.75), z1 + 0.006], Math.min(1.6, right - left - 0.1)),
      );
      enclosure.push(0);
    } else {
      walls.push(panel(`${station.key}-panel`, station.label, station.guide, [x, 1.85, northFace + 0.006], Math.min(1.6, item.width - 0.2)));
      enclosure.push(Math.min(item.depth + 0.3, roomDepth - 1.4));
    }
    // Full-height wall beside a bay: beams and lamps never reach the neighbouring station.
    if (index < stations.length - 1) {
      const reach = Math.max(enclosure[index]!, stations[index + 1]!.setup.door ? 0 : Math.min(stations[index + 1]!.depth + 0.3, roomDepth - 1.4));
      if (reach > 0) walls.push(wallBox(`${station.key}-side`, 'Mur de séparation', cellRight - 0.075, cellRight + 0.075, 0, height, northFace, northFace + reach));
    }
    const prefab: Prefab = { label: station.label, entities: parts, links: setup.links };
    room = insertPrefab(room, station.key, anchor, prefab);
    const spawn = local(setup.spawn);
    spawns[station.key] = [anchor[0] + spawn[0], 0, anchor[2] + spawn[2]];
    cursor = cellRight;
  }
  const styled = applyRoomStyle({ ...room, entities: [...room.entities, ...walls], spawn: [0, 0, -northFace - 1] }, spec.style);
  // Inner walls take the style of the room walls; the lighting may be tuned per room.
  const inner = new Set(walls.filter(wall => !wall.mechanism).map(wall => wall.id));
  const result = roomSchema.parse({
    ...styled,
    lighting: spec.lighting ?? styled.lighting,
    entities: styled.entities.map(entity => inner.has(entity.id) ? { ...entity, surface: roomStyles[spec.style].walls } : entity),
  });
  return { room: result, spawns };
}
