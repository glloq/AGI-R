import type { AiCastId } from '../../content/ai-cast';
import type { Entity, Room } from '../../content/room';
import { rotateEntity } from '../../content/room-edit';
import { inRoom, roomFloorY, roomRects } from '../../content/room-rects';
import type { ZiaNetwork } from '../../content/zia';
import { placeOn, surfaceHit } from '../../runtime/placement';
import { Zia } from '../../runtime/zia';
import { storeyFloors, type Vec3 } from '../../runtime/zia-memory';

/**
 * What « Réseau et haut-parleurs » (lot RESEAU-1, docs/213) says of a place of the level: asked to the
 * game's own rule (`runtime/zia.ts`), never worked out again here.
 */

export type PlanRoom = NonNullable<Room['floorPlan']>['rooms'][number];

/** How the plain words of an AI reach R-01: her notification, a speaker, or not until the network is back. */
export interface VoicePlace {
  readonly network: ZiaNetwork;
  readonly way: 'notify' | 'speaker' | 'waits';
  readonly speaker?: string;
}

export function placeProbe(room: Room) {
  const zia = new Zia(room.floorPlan, room.entities, undefined, room.settings?.voices);
  const floors = room.floorPlan?.rooms.length ? storeyFloors(room.floorPlan) : [0];
  /** The floor of a room of the plan, in the level (m). */
  const floorOf = (item: PlanRoom) => (floors[item.storey ?? 0] ?? 0) + roomFloorY(item);
  const at = (point: Vec3, who: AiCastId): VoicePlace => {
    const network = zia.network(point);
    const speaker = zia.speakerFor(point, who);
    const aloud = room.settings?.voices?.[who]?.speaker === true;
    if (speaker && (network === 0 || aloud)) return { network, way: 'speaker', speaker };
    return { network, way: network ? 'notify' : 'waits' };
  };
  return {
    floorOf,
    at,
    /** The room of the plan an object stands in. */
    roomOf: (entity: Pick<Entity, 'position'>): PlanRoom | undefined => {
      const found = zia.roomAt(entity.position);
      return found && room.floorPlan?.rooms.find(item => item.id === found.id);
    },
    /** Of the ground of a room, the share where the words of `who` wait (0 to 1). */
    silentShare: (item: PlanRoom, who: AiCastId) => {
      let points = 0;
      let silent = 0;
      const y = floorOf(item);
      for (const rect of roomRects(item)) {
        const step = Math.max(0.5, Math.sqrt(rect.width * rect.depth / 300));
        for (let x = rect.x + step / 2; x < rect.x + rect.width; x += step) for (let z = rect.z + step / 2; z < rect.z + rect.depth; z += step) {
          points++;
          if (at([x, y, z], who).way === 'waits') silent++;
        }
      }
      return points ? silent / points : 0;
    },
  };
}
export type PlaceProbe = ReturnType<typeof placeProbe>;

/** A new speaker's height over the floor (m): out of the way, under an ordinary ceiling. */
const SPEAKER_HEIGHT = 1.7;
/** How near a wall a speaker hangs on it (m); farther, it is on a ceiling or a table. */
const ON_WALL = 0.3;

const wallHits = (room: Room, from: Vec3) => {
  const walls = { entities: room.entities.filter(entity => entity.structure === 'wall') };
  return ([[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]] as const)
    .flatMap(way => {
      const hit = surfaceHit(walls, [...from], [...way]);
      return hit ? [{ hit, away: Math.hypot(hit.point[0] - from[0], hit.point[2] - from[2]) }] : [];
    })
    .sort((a, b) => a.away - b.away);
};

/** Where to look when something is in the way at the point asked: around it, nearest first (m). */
const AROUND = [-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap(dx => [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(dz => [dx / 4, dz / 4] as const))
  .sort((a, b) => Math.hypot(...a) - Math.hypot(...b));

/**
 * `speaker` on the wall of `item` nearest the point (x, z) at the height `y`, its face to the room, up to
 * 1 m beside when a shelf or another object is there; undefined when nothing around can hold it.
 */
function onWall(room: Room, item: PlanRoom, speaker: Entity, x: number, z: number, y: number): Entity | undefined {
  const inset = (room.floorPlan?.wall ?? 0.1) / 2 + 0.05;
  // `placeOn` turns the front from +Z: a speaker already turned starts from there again.
  const front = speaker.yaw ? rotateEntity(speaker, 4 - speaker.yaw) : speaker;
  for (const [dx, dz] of AROUND) {
    const [near] = roomRects(item).map(rect => {
      const px = Math.min(rect.x + rect.width - inset, Math.max(rect.x + inset, x + dx));
      const pz = Math.min(rect.z + rect.depth - inset, Math.max(rect.z + inset, z + dz));
      return { px, pz, away: Math.hypot(px - x - dx, pz - z - dz) };
    }).sort((a, b) => a.away - b.away);
    const hit = wallHits(room, [near!.px, y, near!.pz])[0]?.hit;
    const placed = hit && placeOn(room, front, hit, 'any', 0.01);
    if (placed?.valid && inRoom(item, placed.entity.position[0], placed.entity.position[2])) return { ...placed.entity, parent: hit!.entity.id };
  }
  return undefined;
}

/** A new speaker put on the wall of `item` nearest the point. */
export const speakerOnWall = (room: Room, item: PlanRoom, speaker: Entity, x: number, z: number) =>
  onWall(room, item, speaker, x, z, placeProbe(room).floorOf(item) + SPEAKER_HEIGHT);

/** A speaker of the level moved to the point, at its height: from wall to wall when it hangs on one, else straight there. */
export function speakerMoved(room: Room, item: PlanRoom, speaker: Entity, x: number, z: number): Entity | undefined {
  const [px, y, pz] = speaker.position;
  const nearest = wallHits(room, [px, y, pz])[0];
  if (nearest && nearest.away <= ON_WALL) return onWall(room, item, speaker, x, z, y);
  if (!inRoom(item, x, z)) return undefined;
  const { parent: _parent, ...free } = speaker;
  void _parent;
  return { ...free, position: [Math.round(x * 100) / 100, y, Math.round(z * 100) / 100] };
}
