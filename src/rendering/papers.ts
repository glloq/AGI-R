import * as T from 'three';
import type { Entity } from '../content/room';

/**
 * Loose sheets that fly up when R-01 passes fast (GRAPHISME-22, docs/257): those of « Papiers
 * éparpillés », in its own shape: the vertices of a sheet are moved, nothing is added to the
 * picture. On demand; what lies under (the folder, the balls) stays. For the eye only, and at rest
 * nothing is computed.
 */
/** The quads of the kit's shape (kit/assets-decor-12.ts), sheet by sheet in its order; the first ones stay (the folder and the sheet in it). `corners`: the whole shape, its two balls included. */
export const SHEETS = { kept: 9, quads: [7, 6, 7, 5, 6, 7, 5, 6], corners: 528 } as const;
const REACH = 0.3, FAST = 0.45;

interface Sheet {
  /** Its vertices, from its middle. */
  readonly rest: Float32Array; readonly first: number;
  /** Where it lies now (own frame), how far it has turned, and its movement. */
  readonly at: T.Vector3; readonly speed: T.Vector3; readonly floor: number;
  turned: number; spin: number; flying: number; readonly phase: number;
}
interface Pile { readonly object: T.Object3D; readonly mesh: T.Mesh; readonly sheets: readonly Sheet[]; flying: boolean }
export interface Passing { readonly at: readonly [number, number, number]; readonly heading: number; readonly wheel: number; readonly scale: number; readonly onFloor: boolean }

const chance = (seed: number) => { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); };
const loose = (entity: Entity) => entity.model === 'scattered-papers' && !entity.mechanism && !entity.surface && !entity.tilt && !entity.grippable && !entity.route && entity.mount === undefined;

export class Papers {
  private readonly piles: Pile[] = [];
  private seconds = 0;
  private gust = 0;
  /** Sheets in the air. */
  flying = 0;

  readonly loose = loose;

  /** Takes the object of a pile: its shape becomes its own. */
  take(object: T.Object3D) {
    object.traverse(node => {
      const mesh = node as T.Mesh, { quads, kept, corners } = SHEETS;
      if (!mesh.isMesh || mesh.geometry.index || mesh.geometry.attributes.position!.count !== corners) return;
      mesh.geometry = mesh.geometry.clone();
      const points = mesh.geometry.attributes.position!.array as Float32Array;
      let first = kept * 6;
      const sheets = quads.map((count, rank): Sheet => {
        const rest = points.slice(first * 3, (first + count * 6) * 3), at = new T.Vector3();
        // The paper itself comes first: its middle is that of the sheet.
        for (let k = 0; k < 18; k++) at.setComponent(k % 3, at.getComponent(k % 3) + rest[k]! / 6);
        for (let k = 0; k < rest.length; k++) rest[k]! -= at.getComponent(k % 3);
        const sheet = { rest, first, at, speed: new T.Vector3(), floor: at.y, turned: 0, spin: 0, flying: 0, phase: rank * 1.7 };
        first += count * 6;
        return sheet;
      });
      this.piles.push({ object, mesh, sheets, flying: false });
    });
  }

  /** `clear`: how much of a way is free of walls and furniture (0 to 1). True when a sheet moved. */
  update(seconds: number, robot: Passing | undefined, clear: (from: [number, number, number], to: [number, number, number]) => number) {
    const step = Math.min(0.05, Math.max(0, seconds - this.seconds));
    this.seconds = seconds;
    const fast = robot?.onFloor && Math.abs(robot.wheel) > FAST ? robot : undefined;
    let moved = false;
    this.flying = 0;
    for (const pile of this.piles) {
      const { position } = pile.object;
      if (fast && Math.abs(fast.at[1] - position.y) < 0.15 && Math.hypot(fast.at[0] - position.x, fast.at[2] - position.z) < 1.5) this.blow(pile, fast, clear);
      if (!pile.flying) continue;
      pile.flying = false;
      for (const sheet of pile.sheets) if (sheet.flying) {
        this.fly(sheet, step, pile);
        if (!sheet.flying) continue;
        pile.flying = true;
        this.flying++;
      }
      pile.mesh.geometry.attributes.position!.needsUpdate = true;
      moved = true;
    }
    return moved;
  }

  private blow(pile: Pile, robot: Passing, clear: (from: [number, number, number], to: [number, number, number]) => number) {
    const ahead = new T.Vector3(-Math.sin(robot.heading), 0, -Math.cos(robot.heading)).multiplyScalar(Math.sign(robot.wheel));
    const place = new T.Vector3(), away = new T.Vector3(), { object } = pile;
    object.updateWorldMatrix(true, false);
    for (const sheet of pile.sheets) {
      if (sheet.flying) continue;
      pile.mesh.localToWorld(place.copy(sheet.at));
      away.set(place.x - robot.at[0], 0, place.z - robot.at[2]);
      if (away.length() > REACH * robot.scale) continue;
      const seed = ++this.gust, pace = Math.min(1.6, Math.abs(robot.wheel));
      const side = away.addScaledVector(ahead, -away.dot(ahead)).normalize();
      const push = side.multiplyScalar(0.35 + 0.35 * chance(seed)).addScaledVector(ahead, 0.25 + 0.45 * chance(seed * 3)).multiplyScalar(0.5 + 0.5 * pace);
      // It slows down in half a second: where it will be, short of any wall.
      const from: [number, number, number] = [place.x, place.y + 0.1, place.z], far = push.length() * 0.5 + 0.15;
      const free = clear(from, [from[0] + push.x / push.length() * far, from[1], from[2] + push.z / push.length() * far]);
      push.multiplyScalar(Math.max(0, free - 0.15 / far) / (1 - 0.15 / far));
      const turn = pile.mesh.getWorldQuaternion(new T.Quaternion()).invert();
      sheet.speed.set(push.x, 0.7 + 0.7 * chance(seed * 5) * (0.5 + 0.5 * pace), push.z).applyQuaternion(turn);
      sheet.spin = (chance(seed * 7) - 0.5) * 9;
      sheet.flying = 1e-6;
      pile.flying = true;
    }
  }

  private fly(sheet: Sheet, step: number, pile: Pile) {
    const { speed, at, rest, first } = sheet;
    sheet.flying += step;
    speed.x *= Math.exp(-2 * step);
    speed.z *= Math.exp(-2 * step);
    // Paper: it falls slowly, rocking.
    speed.y = Math.max(-0.35 - 0.15 * Math.sin(sheet.flying * 9 + sheet.phase), speed.y - 3.2 * step);
    at.addScaledVector(speed, step);
    sheet.turned += sheet.spin * step * Math.min(1, (at.y - sheet.floor) * 8);
    if (at.y <= sheet.floor && speed.y < 0) {
      at.y = sheet.floor;
      speed.set(0, 0, 0);
      sheet.flying = 0;
    }
    const high = Math.min(1, (at.y - sheet.floor) * 7), pose = new T.Matrix4().makeRotationFromEuler(new T.Euler(0.75 * high * Math.sin(sheet.flying * 9 + sheet.phase), sheet.turned, 0.6 * high * Math.cos(sheet.flying * 7 + sheet.phase), 'YXZ'));
    const attributes = pile.mesh.geometry.attributes as Record<'position' | 'normal', T.BufferAttribute>, point = new T.Vector3(), up = new T.Vector3(0, 1, 0).transformDirection(pose);
    for (let k = 0; k < rest.length / 3; k++) {
      point.fromArray(rest, k * 3).applyMatrix4(pose);
      attributes.position.setXYZ(first + k, at.x + point.x, at.y + point.y, at.z + point.z);
      attributes.normal.setXYZ(first + k, up.x, up.y, up.z);
    }
    attributes.normal.needsUpdate = true;
  }

  dispose() {
    for (const { mesh } of this.piles) mesh.geometry.dispose();
  }
}
