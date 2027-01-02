import * as T from 'three';
import type { Entity } from '../content/room';

/**
 * The line of light under a shut door (GRAPHISME-13, docs/257): when the room behind is brighter
 * than this one, a thin line shines under the leaf and spills a little on the floor. The light of
 * the rooms is not touched: this is a drawing laid on the floor, worked out from the lamps lit on
 * each side. It goes out with them, and as the door opens. One mesh for the whole level.
 */

/** A lamp as the line reads it: its place, its colour, how lit it is now, and how far it reaches. */
export interface DoorLamp {
  readonly position: { readonly x: number; readonly y: number; readonly z: number };
  readonly color: { readonly r: number; readonly g: number; readonly b: number };
  readonly power: number;
  readonly level: number;
  readonly range: number;
  /** Room of the plan it lights (0: none known). */
  readonly room: number;
}

/** How far the light spills on the floor (m), and how high the line is under the leaf. */
const SPILL = 0.55, LINE = 0.022;
/** Where the light of a room is read, in front of its side of the door (m). */
const PROBE = 0.6;
/** The room behind must be this many times brighter than this one. */
export const BRIGHTER = 1.6;

/** How bright each vertex of a side is: the four of the line, then the spill, near and far, soft at both ends. */
const SHINE = [0.95, 0.95, 0.95, 0.95, 0.03, 0, 0.3, 0, 0.3, 0, 0.03, 0];

interface Side {
  readonly door: string;
  /** Lamps that reach this side, and how much of each. */
  readonly lamps: readonly (readonly [DoorLamp, number])[];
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
        const probe = alongX ? [x, foot + 1, z + way * (thick + PROBE)] as const : [x + way * (thick + PROBE), foot + 1, z] as const;
        const room = roomAt(...probe), at = positions.length / 3;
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
          const share = Math.max(0, 1 - far / lamp.range) ** 2 * lamp.power;
          return share > 0.002 ? [[lamp, share] as const] : [];
        });
        return { door: entity.id, lamps: reaching, at } as Side;
      });
      pair[0]!.other = pair[1]!;
      pair[1]!.other = pair[0]!;
      this.sides.push(...pair);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(positions.length), 3));
    geometry.setIndex(index);
    this.mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, fog: false, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    this.mesh.name = 'door-light';
    this.mesh.raycast = () => undefined;
    this.mesh.visible = false;
  }

  get count() { return this.sides.length / 2; }

  /** `open`: how far a door is drawn open (0 to 1). */
  update(open: (door: string) => number, on: boolean) {
    if (!on) { this.mesh.visible = false; return; }
    const lit = this.sides.map(({ lamps }) => {
      const sum: [number, number, number] = [0, 0, 0];
      for (const [{ color, level }, share] of lamps) for (const [k, part] of [color.r, color.g, color.b].entries()) sum[k]! += part * level * share;
      return sum;
    });
    const next: number[] = [];
    this.sides.forEach((side, k) => {
      const here = Math.max(...lit[k]!), behind = lit[this.sides.indexOf(side.other!)]!, there = Math.max(...behind);
      // Full when the other side is well lit and this one dark, faint on a floor already lit, nothing between two rooms alike.
      const force = there > 0 ? Math.min(1, there * 1.5) * Math.max(0, Math.min(1, (there / (here * BRIGHTER + 0.02) - 1) * 0.7)) * Math.max(0.2, 1 - here * 1.2) * Math.max(0, 1 - open(side.door) * 4) : 0;
      for (const part of behind) next.push(there > 0 ? Math.round(part / there * force * 100) / 100 : 0);
    });
    this.mesh.visible = next.some(value => value > 0);
    if (next.every((value, k) => value === this.shown[k])) return;
    this.shown = next;
    const color = this.mesh.geometry.attributes.color as T.BufferAttribute;
    this.sides.forEach(({ at }, k) => {
      const [r, g, b] = next.slice(k * 3, k * 3 + 3) as [number, number, number];
      SHINE.forEach((share, corner) => color.setXYZ(at + corner, r * share, g * share, b * share));
    });
    color.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
