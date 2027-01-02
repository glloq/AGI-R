import { Vector3, type Object3D } from 'three';

/**
 * What R-01 carries swings a little in its hands (GRAPHISME-34, docs/257): left behind when it
 * pulls away, thrown ahead when it brakes, out in a turn. A light thing shakes short and quick, a
 * heavy one slow and far. Its drawing alone: where the game says it is does not change.
 */
/** Heavier than this (kg), it swings no more than that. */
const HEAVY = 20;
const MOST = 0.16;

interface Hung { /** It stood upright: a thing lying down is left as it is. */ readonly free: boolean; readonly hand: Vector3; readonly speed: Vector3; readonly lean: Vector3; readonly pace: Vector3; at: number }

export class Sway {
  private readonly hung = new Map<string, Hung>();

  /** Leans `object`, held at `hand`; true while it moves. Called once a picture, with its own turn already given. */
  update(id: string, object: Object3D, hand: readonly [number, number, number], mass: number, seconds: number) {
    const hung = this.hung.get(id);
    if (!hung) {
      this.hung.set(id, { free: Math.abs(object.rotation.x) + Math.abs(object.rotation.z) < 1e-4, hand: new Vector3(...hand), speed: new Vector3(), lean: new Vector3(), pace: new Vector3(), at: seconds });
      return false;
    }
    if (!hung.free) return false;
    const step = seconds - hung.at;
    if (step > 0) {
      hung.at = seconds;
      const way = new Vector3(...hand).sub(hung.hand).divideScalar(step);
      hung.hand.set(...hand);
      // Taken up again after a while, or put elsewhere at once: nothing to swing from.
      if (step > 0.2 || way.length() > 6) hung.speed.set(0, 0, 0);
      else {
        const load = Math.min(1, Math.max(0, mass) / HEAVY), stiff = 150 - 95 * load, slow = 9 - 4.5 * load, pull = 2 + 2.5 * load;
        // Smoothed: a hand drawn by steps does not shake what it holds.
        const push = way.sub(hung.speed).multiplyScalar(1 - Math.exp(-step * 14));
        hung.speed.add(push);
        // Small steps: it stays calm whatever the pace of the pictures.
        for (let k = 0; k < 4; k++) {
          hung.pace.addScaledVector(hung.lean, -stiff * step / 4).multiplyScalar(Math.exp(-slow * step / 4)).addScaledVector(push, -pull / 4);
          hung.lean.addScaledVector(hung.pace, step / 4);
        }
        hung.lean.setY(0).clampLength(0, MOST);
      }
      if (hung.lean.lengthSq() < 1e-7 && hung.pace.lengthSq() < 1e-5) { hung.lean.set(0, 0, 0); hung.pace.set(0, 0, 0); }
    }
    this.lean(object, hung.lean);
    return hung.lean.lengthSq() > 0;
  }

  /** About the top of the thing, in the frame of the room, over its own turn. */
  private lean(object: Object3D, { x, z }: Vector3) {
    object.rotation.order = 'ZXY';
    object.rotation.x = -z;
    object.rotation.z = x;
  }

  /** Put down: upright again. */
  drop(id: string, object?: Object3D) {
    const free = this.hung.get(id)?.free;
    if (this.hung.delete(id) && free && object) object.rotation.x = object.rotation.z = 0;
  }
}
