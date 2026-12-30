import { Euler, Quaternion, type Object3D } from 'three';
import type { Entity } from '../../content/room';
import { SLIME_TRAVELS, type SlimeJoint } from '../../content/slime-joints';
import { SLIME_TREAD_TILES } from './model';
import { within } from '../kit/joint-drive';
import type { SlimeRenderState } from './batch';

/** How far its pupils go before they touch the rim. */
const GAZE = 0.42;
const RAD = Math.PI / 180;
export type SlimeShares = ReadonlyMap<string, number>;

/** What an animation wants of a joint, in its unit, within the travel its author gave it; undefined: nothing. */
export function slimeJoint(shares: SlimeShares, limits: Entity['limits'], id: SlimeJoint) {
  const share = shares.get(id);
  if (share === undefined) return undefined;
  const [from, to] = SLIME_TRAVELS[id];
  return within(limits, id, from + (to - from) * share);
}

/** How high the top of its body is over its middle, times its radius: an ellipsoid turned as it is. */
const extentOf = (state: SlimeRenderState) => Math.sqrt((state.sy * Math.cos(state.lean) * Math.cos(state.pitch ?? 0)) ** 2 + (state.sx * Math.sin(state.lean)) ** 2 + (state.sx * Math.cos(state.lean) * Math.sin(state.pitch ?? 0)) ** 2);

const base = new Quaternion(), turn = new Quaternion(), angles = new Euler(0, 0, 0, 'YXZ');
/** The rotation and the width an animation of the whole object gives it, over the way it faces by itself (`front`: as placed); it stays on its feet. */
export function turnSlime(state: SlimeRenderState, object: Pick<Object3D, 'quaternion' | 'scale'>, front: number, radius: number) {
  const wide = object.scale.x / object.scale.y;
  base.setFromEuler(angles.set(0, front, 0, 'YXZ'));
  const turned = Math.abs(base.dot(object.quaternion)) < 1 - 1e-9;
  if (!turned && Math.abs(wide - 1) < 1e-6) return;
  const foot = state.y - radius * 1.038 * extentOf(state);
  state.sx *= wide;
  if (turned) {
    angles.setFromQuaternion(turn.copy(base).invert().multiply(object.quaternion), 'YXZ');
    state.yaw += angles.y;
    state.pitch = (state.pitch ?? 0) + angles.x;
    state.lean += angles.z;
  }
  state.y = foot + radius * 1.038 * extentOf(state);
}

/** Lays the joints an animation drives over the pose the slime has by itself (docs/238 § 6). */
export function driveSlime(state: SlimeRenderState, shares: SlimeShares, limits: Entity['limits'], radius: number, eyes: boolean) {
  const of = (id: SlimeJoint) => slimeJoint(shares, limits, id);
  const foot = state.y - radius * 1.038 * extentOf(state);
  const high = of('corps-hauteur'), wide = of('corps-largeur');
  if (high !== undefined) state.sy = high / 100;
  if (wide !== undefined) state.sx = wide / 100;
  state.pitch = (of('corps-bascule') ?? 0) * RAD;
  state.lean += (of('corps-penche') ?? 0) * RAD;
  state.yaw += (of('corps-tourne') ?? 0) * RAD;
  // It stands on the ground whatever its shape, unless it is told to leave it.
  state.y = foot + radius * 1.038 * extentOf(state) + (of('corps-monte') ?? 0);
  state.turned = (of('chenille') ?? 0) / 360 * SLIME_TREAD_TILES;
  if (!eyes) return;
  const lids = of('paupieres'), aside = of('regard-cote'), up = of('regard-haut');
  if (lids !== undefined) state.blink = 1 - lids / 100;
  if (aside !== undefined) state.gazeX = aside / 100 * GAZE;
  if (up !== undefined) state.gazeY = up / 100 * GAZE;
}
