import { floorPlanRoom, ROOM_THEMES } from '../../../src/content/floor-plan';
import { type Entity, type FloorPlanInput, type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';
import type { GallerySpec, GalleryWing } from '../../../src/content/asset-gallery-specs';

export { OBJECT_GALLERY, VOICE_GALLERY, type GallerySpec, type GalleryWing } from '../../../src/content/asset-gallery-specs';

/** Thickness of the plan walls between the wings (m): each wing keeps its own interior. */
const WALL = 0.15;

/** Ids of the closed shell each wing was built in: the floor plan replaces it. */
const SHELL = new Set(['floor', 'ceiling', 'north', 'south', 'east', 'west']);

const roomOf = (wing: GalleryWing, x: number) => {
  const look = ROOM_THEMES[wing.theme];
  return {
    id: wing.key, label: wing.label, x: x - WALL / 2, z: -wing.depth / 2 - WALL / 2, width: wing.width + WALL, depth: wing.depth + WALL,
    theme: wing.theme, lights: wing.lights, floor: look.floor, ceiling: look.ceiling, walls: look.walls,
  };
};

/** West edge (m) of each wing's interior: side by side along x, the first one centred on x = 0. */
export function wingOffsets(spec: GallerySpec): number[] {
  const offsets: number[] = [];
  let x = -spec.wings[0]!.width / 2;
  for (const wing of spec.wings) {
    offsets.push(x);
    x += wing.width + WALL;
  }
  return offsets;
}

/** The floor plan of a merged gallery: one room per wing, a passage between two neighbours. */
export function galleryPlan(spec: GallerySpec): FloorPlanInput {
  const west = wingOffsets(spec);
  return {
    version: 1, height: spec.height, wall: WALL,
    ambience: { level: 1.1, shadows: false },
    rooms: spec.wings.map((wing, k) => roomOf(wing, west[k]!)),
    doors: spec.doorways.map((z, k) => ({ id: `passage-${k + 1}`, x: west[k + 1]! - WALL / 2, z, kind: 'passage' as const, width: 0.9 })),
  };
}

/**
 * A merged gallery (ADR 0080): the former galleries become the wings of one floor plan, side by
 * side, each with its own content moved as it was. The station places the robot at the start of
 * its wing and carries that wing's objectives (sandbox-objectives).
 */
export async function galleryRoom(spec: GallerySpec, station?: string): Promise<Room> {
  const structure = floorPlanRoom(galleryPlan(spec), spec.id, spec.title);
  const west = wingOffsets(spec);
  const wings = await Promise.all(spec.wings.map(wing => wing.build()));
  const entities: Entity[] = [];
  const links: Room['links'] = [];
  let spawn = structure.spawn;
  wings.forEach((room, k) => {
    const wing = spec.wings[k]!;
    // Interior x of the former room ran from −width/2: it now starts at the wing's west edge.
    const dx = west[k]! + wing.width / 2;
    const rename = (id: string) => wing.prefix && isShared(id) ? `${wing.prefix}${id}` : id;
    for (const entity of room.entities) {
      if (SHELL.has(entity.id)) continue;
      const [x, y, z] = entity.position;
      entities.push({ ...entity, id: rename(entity.id), ...(entity.parent ? { parent: rename(entity.parent) } : {}), position: [x + dx, y, z] });
    }
    for (const link of room.links) links.push({ ...link, from: rename(link.from), to: rename(link.to) });
    if (wing.key === (station ?? spec.wings[0]!.key)) spawn = [room.spawn[0] + dx, room.spawn[1], room.spawn[2]];
  });
  const { withLabObjectives } = await import('./sandbox-objectives');
  const merged = roomSchema.parse({
    ...structure,
    spawn,
    lighting: { ...structure.lighting, ambient: 1.1, sun: false },
    entities: [...structure.entities, ...entities],
    links: [...structure.links, ...links],
  });
  return roomSchema.parse(withLabObjectives(station ?? spec.wings[0]!.key, merged));
}

/** Generic ids the galleries share (partition walls, ceiling lights). */
const isShared = (id: string) => /^(wall|ceiling)-\d+$/.test(id);
