import * as T from 'three';
import type { Entity } from '../content/room';
import { lampFalloff } from '../content/light-shape';

/**
 * The line of light under a shut door (GRAPHISME-13, docs/257): when the room behind is brighter
 * than this one, a thin line shines under the leaf and spills a little on the floor. The light of
 * the rooms is not touched: this is a drawing laid on the floor, worked out from the lamps lit on
 * each side. It goes out with them, and as the door opens. One mesh for the whole level.
 * The line is what one would see of the floor behind, never more (FILET-1, greg 2027-01-02): a weak
 * lamp makes a weak line.
 */

/** A lamp as the line reads it: its place, its colour, its light now (`candela`: 0 for a spot, aimed elsewhere, as in door-spill.ts), and how far it reaches. */
export interface DoorLamp {
  readonly position: { readonly x: number; readonly y: number; readonly z: number };
  readonly color: { readonly r: number; readonly g: number; readonly b: number };
  readonly candela: number;
  readonly range: number;
  /** Room of the plan it lights (0: none known). */
  readonly room: number;
}

/** How far the light spills on the floor (m), and how high the line is under the leaf. */
const SPILL = 0.55, LINE = 0.022;
/** Where the light of a room is read, on the floor in front of its side of the door (m). */
const PROBE = 0.4;
/** The room behind must be this many times brighter than this one. */
export const BRIGHTER = 1.6;
/** Light a floor sends back of what it gets: a concrete floor, over π. */
const FLOOR = 0.27 / Math.PI;

/** What the screen shows (sRGB, 0 to 1) of a floor lit by `light`: the toe and the top of the neutral tone mapping of the view. */
export function seen([r, g, b]: readonly [number, number, number]): [number, number, number] {
  const low = Math.min(r, g, b) * FLOOR, toe = low < 0.08 ? low - 6.25 * low * low : 0.04;
  const shown = (light: number) => {
    const value = Math.min(0.8, Math.max(0, light * FLOOR - toe));
    return value < 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
  };
  return [shown(r), shown(g), shown(b)];
}
/** The linear value the screen shows as `value`. */
const linear = (value: number) => value < 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;

/** How bright each vertex of a side is: the four of the line, then the spill, near and far, soft at both ends. */
const SHINE = [1, 1, 1, 1, 0.02, 0, 0.2, 0, 0.2, 0, 0.02, 0];

interface Side {
  readonly door: string;
  /** Lamps that reach this side, and how much of each. */
  readonly lamps: readonly (readonly [DoorLamp, number])[];
  /** Its room of the plan. */
  readonly room: number;
  /** The other side of the same door. */
  other?: Side;
  /** First of its vertices ({@link SHINE}). */
  readonly at: number;
}

/** A standing leaf of a doorway: neither a hatch nor a trapdoor. The thin axis tells its two sides. */
const standing = (entity: Entity) => entity.mechanism?.type === 'door' && !entity.tilt && !entity.angle && entity.size[1] > 1.4 && Math.min(entity.size[0], entity.size[2]) < 0.4;

export class DoorLight {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private readonly sides: Side[] = [];
  private shown: number[] = [];

  /** `roomAt`: the room of the plan at a place (0 outside or without a plan). */
  constructor(entities: readonly Entity[], lamps: readonly DoorLamp[], roomAt: (x: number, y: number, z: number) => number) {
    const positions: number[] = [], index: number[] = [];
    for (const entity of entities) {
      if (!standing(entity)) continue;
      const alongX = entity.size[0] >= entity.size[2], width = Math.max(entity.size[0], entity.size[2]) / 2 - 0.01, thick = Math.min(entity.size[0], entity.size[2]) / 2;
      const [x, y, z] = entity.position, foot = y - entity.size[1] / 2;
      const pair = [1, -1].map(way => {
        const probe = alongX ? [x, foot, z + way * (thick + PROBE)] as const : [x + way * (thick + PROBE), foot, z] as const;
        const room = roomAt(probe[0], foot + 1, probe[2]), at = positions.length / 3;
        const put = (along: number, up: number, out: number) => positions.push(...(alongX ? [x + along * width, foot + up, z + way * (thick + out)] : [x + way * (thick + out), foot + up, z + along * width]));
        // The line up the foot of the leaf, then the spill on the floor, which fades outwards.
        for (const along of [-1, 1]) { put(along, 0.004, 0.006); put(along, LINE, 0.006); }
        for (const along of [-1, -0.7, 0.7, 1]) { put(along, 0.007, 0.006); put(along * 1.12, 0.007, SPILL); }
        for (const from of [at, at + 4, at + 6, at + 8]) index.push(from, from + 2, from + 1, from + 2, from + 3, from + 1);
        const reaching = lamps.flatMap(lamp => {
          const behind = alongX ? (lamp.position.z - z) * way : (lamp.position.x - x) * way;
          // A lamp lights its own room, from its own side of the door.
          if (behind <= 0 || (lamp.room && room && lamp.room !== room)) return [];
          const far = Math.hypot(lamp.position.x - probe[0], lamp.position.y - probe[1], lamp.position.z - probe[2]);
          // The law of the decor, on a flat floor.
          const share = far < lamp.range ? lampFalloff(far, lamp.range) * Math.max(0, lamp.position.y - foot) / far : 0;
          return share > 0 ? [[lamp, share] as const] : [];
        });
        return { door: entity.id, lamps: reaching, room, at } as Side;
      });
      pair[0]!.other = pair[1]!;
      pair[1]!.other = pair[0]!;
      this.sides.push(...pair);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(positions.length), 3));
    geometry.setIndex(index);
    this.mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, blending: T.AdditiveBlending, fog: false, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    this.mesh.name = 'door-light';
    this.mesh.raycast = () => undefined;
    this.mesh.visible = false;
  }

  get count() { return this.sides.length / 2; }

  /** `open`: how far a door is drawn open (0 to 1); `ambience`: the light a room has without its lamps; `exposure`: the player's brightness. */
  update(open: (door: string) => number, on: boolean, ambience: (room: number) => number = () => 0, exposure = 1) {
    if (!on) { this.mesh.visible = false; return; }
    const lit = this.sides.map(({ lamps, room }) => {
      const base = ambience(room) * exposure, sum: [number, number, number] = [base, base, base];
      for (const [{ color, candela }, share] of lamps) for (const [k, part] of [color.r, color.g, color.b].entries()) sum[k]! += part * candela * share * exposure;
      return sum;
    });
    const next: number[] = [];
    this.sides.forEach((side, k) => {
      const here = Math.max(...lit[k]!), behind = lit[this.sides.indexOf(side.other!)]!, there = Math.max(...behind);
      // Nothing between two rooms alike. The drawing is added on the screen: only what is missing to look like the floor behind.
      const force = there > 0 ? Math.max(0, Math.min(1, (there / (here * BRIGHTER + 0.001) - 1) * 0.7)) * Math.max(0, 1 - open(side.door) * 4) : 0;
      if (!force) { next.push(0, 0, 0); return; }
      const own = seen(lit[k]!);
      for (const [c, part] of seen(behind).entries()) next.push(Math.round(Math.max(0, part - own[c]!) * force * 100) / 100);
    });
    this.mesh.visible = next.some(value => value > 0);
    if (next.every((value, k) => value === this.shown[k])) return;
    this.shown = next;
    const color = this.mesh.geometry.attributes.color as T.BufferAttribute;
    this.sides.forEach(({ at }, k) => {
      const [r, g, b] = next.slice(k * 3, k * 3 + 3) as [number, number, number];
      SHINE.forEach((share, corner) => color.setXYZ(at + corner, linear(r * share), linear(g * share), linear(b * share)));
    });
    color.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
