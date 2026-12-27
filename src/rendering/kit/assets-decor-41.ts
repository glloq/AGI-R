import { Matrix4, type Object3D } from 'three';
import type { KitAssetId } from '../../content/asset-kit';
import { MACHINE_JOINTS } from '../../content/machine-joints';
import { JointDrive } from './joint-drive';
import { Mesher, type Vec3 } from './mesher';
import { black, darkSteel, hazard, rod, shades, steel, type Builder } from './parts';
import { PosedParts } from './posed';
import type { KitRig, KitRigSpec } from './rigs';

/*
 * Lot 41 of the kit: the orange arm of the workshop, apart from the still objects of lot 4 since an
 * animation moves its joints (lot JOINTS-1, docs/201 § 7). It does nothing by itself.
 */

/** The pieces of the workshop robot arm, from the floor to the fingers (lot AR-2: one mesh each in Meshs). */
export const robotArmSegments = ['socle', 'tourelle', 'epaule', 'coude', 'poignet', 'pince-gauche', 'pince-droite'] as const;
export type RobotArmSegment = typeof robotArmSegments[number];

/**
 * Draws the workshop robot arm, each piece on the mesher `on` gives it (the kit gives one body
 * for all; the articulated arm of Meshs, lot AR-2, one per piece). Returns its joints in the
 * entity's box: the turret's foot, the shoulder, the elbow, the wrist, and the joints' radius.
 */
export function robotArmPieces(on: (segment: RobotArmSegment) => Mesher, { size: [w, h, d], color }: { size: readonly [number, number, number]; color: string }, reach = 1) {
  const c = shades(color);
  const y0 = -h / 2;
  const ra = Math.min(0.06 * w, 0.035 * h, 0.16 * d);
  const rb = Math.min(0.2 * w, 0.4 * d);
  const xb = -0.5 * w + rb;
  on('socle').prism([xb, 0, 0], 1, y0, y0 + 0.06 * h, rb, 10, darkSteel);
  on('socle').prism([xb, 0, 0], 1, y0 + 0.06 * h, y0 + 0.08 * h, rb, 10, hazard);
  on('tourelle').prism([xb, 0, 0], 1, y0 + 0.08 * h, y0 + 0.2 * h, 0.7 * rb, 10, c.base);
  const turret: Vec3 = [xb, y0 + 0.08 * h, 0];
  const shoulder: Vec3 = [xb, y0 + 0.24 * h, 0];
  // `reach` shortens the upper arm, the forearm keeps its length (articulated arm: 2/3, greg 2026-12-18).
  const elbow: Vec3 = [shoulder[0] + (0.05 * w - shoulder[0]) * reach, shoulder[1] + 0.56 * h * reach, 0];
  const wrist: Vec3 = [elbow[0] + 0.25 * w, elbow[1] - 0.24 * h, 0];
  on('epaule').tube(shoulder, elbow, ra, 6, c.base);
  on('coude').tube(elbow, wrist, 0.8 * ra, 6, c.base);
  for (const [segment, at, r] of [['epaule', shoulder, 1.4 * ra], ['coude', elbow, 1.2 * ra], ['poignet', wrist, ra]] as const) on(segment).prism([at[0], at[1], 0], 2, -1.6 * ra, 1.6 * ra, r, 8, darkSteel);
  on('poignet').box([wrist[0], wrist[1] - 1.6 * ra, 0], [1.8 * ra, 2 * ra, 1.8 * ra], darkSteel);
  for (const [segment, z] of [['pince-gauche', -0.6], ['pince-droite', 0.6]] as const) on(segment).box([wrist[0], wrist[1] - 3.8 * ra, z * ra], [0.5 * ra, 2.6 * ra, 0.35 * ra], steel);
  const cable = 0.25 * ra;
  rod(on('tourelle'), [xb + 0.7 * rb, y0 + 0.14 * h, 0], [shoulder[0] + 0.4 * ra, shoulder[1] + 2.2 * ra, 1.2 * ra], cable, black);
  return { turret, shoulder, elbow, wrist, ra };
}

/** Workshop robot arm frozen mid-gesture: base, turret, upper arm and forearm, wrist and two fingers. */
const robotArm: Builder = ({ body }, spec) => {
  robotArmPieces(() => body, spec);
};

/** The arm in an animation: its pieces, each about its joint. */
class ArmRig implements KitRig {
  readonly geometry;
  private readonly body: PosedParts;
  private readonly rest: readonly Matrix4[];
  private readonly frames: readonly Matrix4[];
  private readonly held: JointDrive;
  private last = 0;

  constructor({ size, color }: KitRigSpec) {
    const pieces = new Map(robotArmSegments.map(segment => [segment, new Mesher()]));
    const { turret, shoulder, elbow, wrist } = robotArmPieces(segment => pieces.get(segment)!, { size, color });
    const pivots: readonly Vec3[] = [[0, 0, 0], turret, shoulder, elbow, wrist, wrist, wrist];
    const parts = [...pieces.values()];
    parts.forEach((part, index) => { for (let k = 0; k < part.positions.length; k++) part.positions[k]! -= pivots[index]![k % 3]!; });
    this.rest = pivots.map(pivot => new Matrix4().setPosition(...pivot));
    this.frames = this.rest.map(frame => frame.clone());
    this.held = new JointDrive(MACHINE_JOINTS['robot-arm'], this.rest);
    this.body = new PosedParts(parts, this.frames, size[1]);
    this.geometry = this.body.geometry;
    // Stretched out, it goes far from its foot.
    this.geometry.boundingSphere!.radius = 1.6 * Math.max(...size);
  }

  pose(id: string, share: number) { this.held.drive(id, share); }
  release(id: string) { this.held.drive(id); }

  update(_object: Object3D, seconds: number) {
    const passed = Math.max(0, Math.min(0.2, seconds - this.last));
    this.last = seconds;
    if (!this.held.step(passed)) return false;
    this.body.settle();
    this.frames.forEach((frame, index) => frame.copy(this.rest[index]!));
    this.held.apply(this.frames);
    this.body.draw();
    return true;
  }

  dispose() { this.geometry.dispose(); }
}

export const decorLot41Builders = { 'robot-arm': robotArm } satisfies Partial<Record<KitAssetId, Builder>>;
export const decorLot41Rigs = { 'robot-arm': (spec: KitRigSpec): KitRig => new ArmRig(spec) };
