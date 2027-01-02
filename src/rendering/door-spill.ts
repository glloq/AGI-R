import * as T from 'three';
import type { Entity, FloorPlan } from '../content/room';
import { isWindow, sillOf, throughGlass } from '../content/windows';
import { lampFalloff } from '../content/light-shape';
import { roomCeilingY } from '../content/room-rects';
import type { FixedLight } from './fixed-lights';
import { storeyFloor } from './room-mask';

/**
 * The light of the lamps that comes through an open door (lot SEUIL-2, greg 2027-01-02): lamps stop
 * at the walls of their room (room-mask.ts), so a room lit by lamps alone gave nothing to the dark
 * room next door. Each opening of the plan that leads from a lamp to a dim room gets a small lamp of
 * the fixed path (fixed-lights.ts), in that room, just past the opening: as bright as a share of what
 * the lamps behind shed there now, as open as its leaf. No shader, no light of Three.js, no shadow.
 * The ambience of a lit room spills on its own (`spills`, room-mask.ts).
 */

/** A lamp as the openings read it: its room, and its light now (`candela` follows its switch and animations; 0 for a spot, aimed elsewhere). */
export interface SpillLamp {
  readonly position: { readonly x: number; readonly y: number; readonly z: number };
  readonly color: { readonly r: number; readonly g: number; readonly b: number };
  readonly candela: number;
  readonly range: number;
  readonly room: number;
}

/** Share of the light at the opening that the dim room gets round it. */
export const DOOR_SHARE = 0.3;
/** How far past the opening the small lamp stands (m): its own wall is lit too. */
const PAST = 0.45;

interface Opening {
  readonly still: FixedLight;
  readonly leaf: string | undefined;
  /** How much of a neighbour's light shows in this room: 1 black, 0 lit as the level. */
  readonly dim: number;
  /** What its glass leaves of each colour (1: none in it). */
  readonly glass: readonly [number, number, number];
  /** The lamps behind it, and the share of each that reaches the opening. */
  readonly lamps: readonly (readonly [SpillLamp, number])[];
  /** The lamps of its own room, the same way. */
  readonly own: readonly (readonly [SpillLamp, number])[];
}

const sum = (lamps: Opening['lamps']) => lamps.reduce((total, [lamp, share]) => total + Math.max(lamp.color.r, lamp.color.g, lamp.color.b) * lamp.candela * share, 0);

export class DoorSpill {
  private readonly openings: readonly Opening[];

  /** `roomAt`: the room of the plan at a place (index + 1); `ambienceOf`: how bright its ambience is (1: that of the level). */
  constructor(plan: FloorPlan, entities: readonly Entity[], lamps: readonly SpillLamp[], roomAt: (x: number, y: number, z: number) => number, ambienceOf: (room: number) => number) {
    const ids = new Set(entities.map(entity => entity.id));
    this.openings = plan.doors.flatMap(door => {
      const { storey = 0 } = door;
      const ends = ([[1, 0], [0, 1]] as const).map(([dx, dz]) => ([1, -1] as const).map(way => ({ dx: dx * way, dz: dz * way, room: roomAt(door.x + dx * way * 0.3, storeyFloor(plan, storey) + 0.5, door.z + dz * way * 0.3) })));
      const sides = ends.find(([a, b]) => a!.room && b!.room && a!.room !== b!.room);
      if (!sides) return [];
      const both = sides.map(side => plan.rooms[side.room - 1]!);
      const height = Math.min(door.height ?? 2.1, ...both.map(room => roomCeilingY(plan, room)));
      const y = storeyFloor(plan, storey) + Math.max(...both.map(room => room.elevation ?? 0)) + sillOf(door) + height / 2;
      const reaching = (room: number): Opening['lamps'] => lamps.flatMap(lamp => {
        const share = lamp.room === room ? lampFalloff(Math.hypot(lamp.position.x - door.x, lamp.position.y - y, lamp.position.z - door.z), lamp.range) : 0;
        return share > 0 && Math.hypot(lamp.position.x - door.x, lamp.position.y - y, lamp.position.z - door.z) < lamp.range ? [[lamp, share] as const] : [];
      });
      const leaf = `plan-door-${door.id}`;
      // A door is shut until its leaf is drawn open, even with no leaf in the level (as `spills`); a passage is open.
      // A window lets the light through, in the colour of its glass (docs/259).
      const shuts = !isWindow(door) && (door.kind === 'door' || door.kind === 'sliding' || ids.has(leaf));
      const glass = throughGlass([1, 1, 1], isWindow(door) ? door.tint : undefined);
      return sides.flatMap(({ dx, dz, room }, side): Opening[] => {
        const dim = Math.max(0, 1 - ambienceOf(room));
        const behind = reaching(sides[1 - side]!.room);
        if (!behind.length || dim < 0.05) return [];
        const still: FixedLight = { position: new T.Vector3(door.x + dx * PAST, y, door.z + dz * PAST), color: new T.Color(0), range: 1.6 + 0.9 * Math.max(door.width, height), room, up: 0.6 };
        return [{ still, leaf: shuts ? leaf : undefined, dim, glass, lamps: behind, own: reaching(room) }];
      });
    });
  }

  /** The small lamps: the decor is cut for them, and the table of the fixed path holds them. */
  get stills(): readonly FixedLight[] { return this.openings.map(item => item.still); }

  /** `open`: how far a leaf is drawn open (0 to 1). Returns whether a small lamp changed. */
  update(open: (leaf: string) => number) {
    let changed = false;
    for (const { still, leaf, dim, glass, lamps, own } of this.openings) {
      const way = leaf === undefined ? 1 : open(leaf);
      const there = way > 0 ? sum(lamps) : 0;
      // A room as bright by its own lamps shows nothing of its neighbour's.
      const force = there > 0 ? DOOR_SHARE * way * dim * Math.max(0, 1 - sum(own) / there) : 0;
      let r = 0, g = 0, b = 0;
      if (force > 0) for (const [lamp, share] of lamps) {
        const part = lamp.candela * share * force;
        r += lamp.color.r * part * glass[0];
        g += lamp.color.g * part * glass[1];
        b += lamp.color.b * part * glass[2];
      }
      if (Math.abs(still.color.r - r) + Math.abs(still.color.g - g) + Math.abs(still.color.b - b) < 0.002 && (r + g + b > 0 || still.color.r + still.color.g + still.color.b === 0)) continue;
      still.color.setRGB(r, g, b);
      changed = true;
    }
    return changed;
  }
}
