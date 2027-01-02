import { Box3, Matrix4, Mesh, Vector3, type Object3D } from 'three';
import { TURNING_PART, type Indicator } from './kit/scene';

/**
 * A control R-01 works (GRAPHISME-26, docs/257): its button goes in and comes back, its lamp
 * answers at once (on a moment, or off a moment before it stays lit), a lever trembles at the end
 * of its way. Parts already drawn are moved: nothing more on the graphics card. After the press
 * only: nothing tells beforehand what can be worked.
 */
const LASTS = 0.4, DOWN = 0.05, UP = 0.16;
export interface Worked { readonly object: Object3D; readonly indicator?: Indicator | undefined; lit?: boolean | undefined }

/** How far in a button is, `age` seconds after the press (0 to 1). */
export const pressedAt = (age: number) => age < 0 || age >= LASTS ? 0 : age < DOWN ? age / DOWN : age < UP ? 1 : (1 - (age - UP) / (LASTS - UP)) ** 2;

export class Presses {
  private seen: number | undefined;
  private now: { readonly item: Worked; readonly since: number; readonly cap?: Object3D | undefined; readonly way: Vector3; readonly rest: Vector3; readonly handle?: Object3D | undefined } | undefined;

  /** `strikes`: presses counted by the world. True while one is drawn. */
  update(seconds: number, strikes: number, find: () => Worked | undefined, on: boolean) {
    if (this.seen !== strikes) {
      const item = this.seen === undefined || !on ? undefined : find();
      this.seen = strikes;
      this.stop();
      if (item) this.start(item, seconds);
    }
    if (!this.now) return false;
    const { item, since, cap, way, rest, handle } = this.now, age = seconds - since;
    if (age >= LASTS || age < 0 || !on) {
      this.stop();
      return true;
    }
    cap?.position.copy(rest).addScaledVector(way, pressedAt(age));
    item.indicator?.(item.lit ? age > 0.09 : age > 0.03 && age < 0.3);
    if (handle) {
      const shake = 0.11 * Math.exp(-age * 11) * Math.cos(age * 55);
      handle.updateMatrix();
      handle.matrixAutoUpdate = false;
      const { x, y, z } = handle.rotation, axis = Math.abs(x) >= Math.max(Math.abs(y), Math.abs(z)) ? 'X' : Math.abs(y) > Math.abs(z) ? 'Y' : 'Z';
      handle.matrix.multiply(new Matrix4()[`makeRotation${axis}`](shake));
      handle.matrixWorldNeedsUpdate = true;
    }
    return true;
  }

  private start(item: Worked, seconds: number) {
    const { object } = item, handle = object.userData[TURNING_PART] as Object3D | undefined;
    const cap = object.children.find(child => child.userData.agirIndicator) as Mesh | undefined;
    const body = object.children.find((child): child is Mesh => child instanceof Mesh && child !== cap && child !== handle);
    const way = new Vector3();
    if (cap && body) {
      // Out of its body along one side: in the other way.
      const box = (mesh: Mesh) => { mesh.geometry.computeBoundingBox(); return mesh.geometry.boundingBox ?? new Box3(); };
      const out = box(cap).getCenter(new Vector3()).sub(box(body).getCenter(new Vector3())), deep = box(cap).getSize(new Vector3());
      const axis = [0, 1, 2].reduce((best, k) => Math.abs(out.getComponent(k)) > Math.abs(out.getComponent(best)) ? k : best, 0);
      way.setComponent(axis, -Math.sign(out.getComponent(axis)) * Math.min(0.014, deep.getComponent(axis) * 0.6));
    }
    this.now = { item, since: seconds, cap: way.lengthSq() ? cap : undefined, way, rest: cap?.position.clone() ?? new Vector3(), handle };
  }

  private stop() {
    if (!this.now) return;
    const { item, cap, rest, handle } = this.now;
    cap?.position.copy(rest);
    if (handle) handle.matrixAutoUpdate = true;
    item.indicator?.(item.lit === true);
    this.now = undefined;
  }
}
