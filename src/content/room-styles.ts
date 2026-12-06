import { currentRoomSchema, type Entity, type Room } from './room';
import { isPictureId } from './surface-materials';

type Surface = NonNullable<Entity['surface']>;
type Lighting = NonNullable<Room['lighting']>;

/**
 * Room styles (E6): one command dresses the shell of a room (floor, walls, ceiling), its light
 * and the colour of its lamps. Logic never changes: entities keep their ids, positions, sizes,
 * mechanisms and links; markings and faces that carry a picture (possible clues) are kept.
 */
export interface RoomStyle {
  readonly label: string;
  readonly floor: Surface;
  readonly walls: Surface;
  readonly ceiling: Surface;
  readonly lighting: Lighting;
  /** Colour of every room lamp (point lights and spots). */
  readonly lamps: string;
}

const key = (intensity: number, color: string, azimuth = -38.7, elevation = 51.3) => ({ intensity, color, azimuth, elevation });

export const roomStyles = {
  workshop: {
    label: 'Atelier industriel',
    floor: { material: 'concrete', tint: '#9a9d9b' }, walls: { material: 'panels', tint: '#a9b4b9' }, ceiling: { material: 'grating', tint: '#7c8589' },
    lighting: { ambient: 1.4, ambientColor: '#e8f0ff', ground: '#4a4f52', sun: true, key: key(2.2, '#fff1db'), contact: true, reflections: 0.15 },
    lamps: '#ffe9c4',
  },
  'clean-lab': {
    label: 'Laboratoire propre',
    floor: { material: 'tiles', tint: '#e9eef0' }, walls: { material: 'painted', tint: '#f1f4f5' }, ceiling: { material: 'ceiling-tiles' },
    lighting: { ambient: 2.2, ambientColor: '#f4fbff', ground: '#9aa7ad', sun: true, key: key(2.6, '#ffffff', -20, 70), contact: true, reflections: 0.3 },
    lamps: '#f2f8ff',
  },
  'boiler-room': {
    label: 'Chaufferie',
    floor: { material: 'tread-plate', tint: '#7a746a' }, walls: { material: 'brick', tint: '#9a6048' }, ceiling: { material: 'concrete', tint: '#5a5550' },
    lighting: { ambient: 0.8, ambientColor: '#ffd9b0', ground: '#3a2a20', sun: true, key: key(1.4, '#ffc98a', 30, 40), contact: true, reflections: 0.2 },
    lamps: '#ffb870',
  },
  archives: {
    label: 'Archives',
    floor: { material: 'carpet', tint: '#7a5a48' }, walls: { material: 'wallpaper', tint: '#cbb99a' }, ceiling: { material: 'plaster', tint: '#e8e0d0' },
    lighting: { ambient: 1.1, ambientColor: '#fff0d8', ground: '#4a3a30', sun: true, key: key(1.6, '#ffe2b8', -60, 60), contact: true },
    lamps: '#ffd9a0',
  },
  'night-watch': {
    label: 'Veille de nuit',
    floor: { material: 'concrete', tint: '#4a5158' }, walls: { material: 'panels', tint: '#56626c' }, ceiling: { material: 'concrete', tint: '#3e454b' },
    lighting: { ambient: 0.35, ambientColor: '#9fb8ff', ground: '#20252a', sun: true, key: key(0.5, '#a8c4ff', 0, 35), contact: true },
    lamps: '#b8d0ff',
  },
} as const satisfies Record<string, RoomStyle>;

export type RoomStyleId = keyof typeof roomStyles;

/**
 * The shell of a room: named by its floor plan when it has one, else found from geometry (rooms of
 * any origin) — the slabs that cover most of the footprint at the bottom (floor) and top
 * (ceiling), and the tall thin boxes on its edges. Mechanisms, kit models and markings are never
 * part of the shell.
 */
export function roomShell(room: Pick<Room, 'entities'>) {
  // Built from a floor plan: every part of every room, partitions and lintels with the walls.
  if (room.entities.some(entity => entity.structure === 'floor')) {
    const of = (...kinds: string[]) => room.entities.filter(entity => entity.structure !== undefined && kinds.includes(entity.structure));
    return { floor: of('floor'), ceiling: of('ceiling'), walls: of('wall', 'lintel') };
  }
  const candidates = room.entities.filter(entity => !entity.mechanism && !entity.model && entity.shape !== 'ramp' && entity.shape !== 'stairs');
  const slabs = candidates.filter(entity => entity.size[1] <= 0.35);
  const area = (entity: Entity) => entity.size[0] * entity.size[2];
  const largest = Math.max(0, ...slabs.map(area));
  const covering = slabs.filter(entity => area(entity) >= largest * 0.8);
  const bottom = Math.min(...covering.map(entity => entity.position[1]));
  const floor = covering.filter(entity => entity.position[1] <= bottom + 0.5);
  const ceiling = covering.filter(entity => entity.position[1] > bottom + 1.5);
  const reference = floor[0];
  const walls = reference ? candidates.filter(entity => {
    if (entity.size[1] < 1.8) return false;
    const thin = Math.min(entity.size[0], entity.size[2]);
    const long = Math.max(entity.size[0], entity.size[2]);
    if (thin > 0.4 || long < 1.5) return false;
    // On an edge of the floor (inside or outside), not a partition in the middle.
    const edge = (k: 0 | 2) => Math.abs(Math.abs(entity.position[k] - reference.position[k]) - reference.size[k] / 2) <= 0.4;
    return entity.size[0] <= entity.size[2] ? edge(0) : edge(2);
  }) : [];
  return { floor, ceiling, walls };
}

/** Keeps the faces that show a picture (imported texture or bundled image): they may be clues. */
function restyle(entity: Entity, surface: Surface): Entity {
  const kept = Object.fromEntries(Object.entries(entity.surface?.faces ?? {}).filter(([, face]) => face && isPictureId(face.material)));
  const { finish: _finish, ...rest } = entity;
  void _finish;
  return { ...rest, surface: { ...surface, ...(Object.keys(kept).length ? { faces: kept } : {}) } };
}

/** Applies a style to a room (one document change: undo restores everything). */
export function applyRoomStyle(room: Room, style: RoomStyleId): Room {
  const preset: RoomStyle = roomStyles[style];
  const shell = roomShell(room);
  const role = new Map<string, Surface>([
    ...shell.walls.map(entity => [entity.id, preset.walls] as const),
    ...shell.floor.map(entity => [entity.id, preset.floor] as const),
    ...shell.ceiling.map(entity => [entity.id, preset.ceiling] as const),
  ]);
  const entities = room.entities.map(entity => {
    const surface = role.get(entity.id);
    if (surface) return restyle(entity, surface);
    if (entity.mechanism?.type === 'light') return { ...entity, color: preset.lamps };
    return entity;
  });
  // The style sets the mood; the author's fill suns stay (they are not part of a style).
  return currentRoomSchema.parse({ ...room, lighting: { ...preset.lighting, ...(room.lighting?.fill ? { fill: room.lighting.fill } : {}) }, entities });
}
