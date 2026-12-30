import { BufferGeometry, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import { kitPartsIn, partShareOf, partValueOf } from '../../content/clerk-parts';
import { jointValue, Z_PET_JOINTS } from '../../content/kit-joints';
import { Z_PET_GESTURES, zPetPose } from '../../content/z-pet-gestures';
import type { ZPetGesture } from '../../content/z-pet';
import { Z_PET_GAZE, Z_PET_LIDS, Z_PET_PARTS, Z_PET_UNIT } from '../../content/z-pet-parts';
import { place, smooth, X, Z } from './machine-rig';
import { Mesher, rgb, type RGB, type Vec3 } from './mesher';
import type { Builder } from './parts';
import { bake, PosedParts } from './posed';
import { within } from './joint-drive';
import type { KitModel, KitRig, KitRigSpec, RigWork } from './rigs';
import { Z_PET_BODY, type ZPetColor, type ZPetPiece } from './z-pet-body';

/*
 * Lot 41 of the kit (lot Z-PET-1, docs/199): the Z-PET R7 of greg, a toy 30 cm high. Its ears, its
 * lids, its eyes, its beak and its body move, one geometry and one draw call. A pose is a value per
 * joint (content/kit-joints.ts): its own gestures, an animation of « Animer » and a copy made in
 * Meshs all speak the same way.
 */

export type ZPetPieceId = keyof typeof Z_PET_BODY;
const PIECES = Object.keys(Z_PET_BODY) as ZPetPieceId[];
const FUR = '#465267';
/** What the colour of the object does not change. */
const FIXED: Readonly<Record<Exclude<ZPetColor, 'fur' | 'tuft' | 'dark'>, RGB>> = {
  crest: rgb('#e0ddd4'), belly: rgb('#ede1cc'), brow: rgb('#cab89f'), face: rgb('#fff0cf'), white: rgb('#fffcf0'), beak: rgb('#ffb434'), under: rgb('#ec772c'), feet: rgb('#df9051'),
  pink: rgb('#f18c86'), iris: rgb('#23868c'), pupil: rgb('#101428'), shine: rgb('#ffffff'), lid: rgb('#c79f78'), lash: rgb('#ebcc9d'),
};

/** Its pieces, each in the frame of what it turns about, in metres. */
export function zPetPieces(color: string): Record<ZPetPieceId, Mesher> {
  const fur = rgb(color), was = rgb(FUR);
  // Its tufts and its shadows keep their distance from its fur.
  const next = (hex: string): RGB => { const own = rgb(hex); return fur.map((value, k) => Math.min(1, value * own[k]! / was[k]!)) as unknown as RGB; };
  const colors: Record<ZPetColor, RGB> = { ...FIXED, fur, tuft: next('#63738b'), dark: next('#202034') };
  const scale = Z_PET_UNIT / 1000;
  return Object.fromEntries(PIECES.map(id => {
    const { points, faces }: ZPetPiece = Z_PET_BODY[id], mesh = new Mesher();
    for (const [name, corners] of Object.entries(faces) as [ZPetColor, readonly number[]][]) {
      mesh.facets(corners.flatMap(k => points.slice(3 * k, 3 * k + 3)), (x, y, z) => [x * scale, y * scale, z * scale], colors[name]);
    }
    return [id, mesh];
  })) as Record<ZPetPieceId, Mesher>;
}
/** Where a piece is on the toy at rest (m), from the ground. */
export const zPetAt = (id: ZPetPieceId) => Z_PET_BODY[id].at.map(value => value * Z_PET_UNIT / 1000) as unknown as Vec3;

type Values = ReadonlyMap<string, number>;
const DEGREE = Math.PI / 180;
const body = new Matrix4();
/** Puts the frame of every piece where the joints say. */
function frame(values: Values, frames: readonly Matrix4[]) {
  const value = (id: string) => values.get(id)!, [bx, by, bz] = zPetAt('body');
  place(body, bx, by, bz, X, value('bascule') * DEGREE);
  PIECES.forEach((id, k) => {
    const out = frames[k]!, side = id.endsWith('Right') ? 'droite' : 'gauche';
    let [x, y, z] = zPetAt(id);
    if (id === 'feet') { place(out, x, y, z); return; }
    if (id === 'body') { out.copy(body); return; }
    x -= bx; y -= by; z -= bz;
    if (id.startsWith('ear')) place(out, x, y, z, Z, (side === 'droite' ? -1 : 1) * value(`oreille-${side}`) * DEGREE);
    else if (id.startsWith('eye')) place(out, x + value('regard-cote') / 100 * Z_PET_GAZE.side * Z_PET_UNIT, y + value('regard-haut') / 100 * Z_PET_GAZE.up * Z_PET_UNIT, z);
    else if (id === 'beak') place(out, x, y, z, X, value('bec') * DEGREE);
    else {
      const open = 1 - value(`paupiere-${side}`) / 100;
      place(out, x, y, z, X, (id.startsWith('upper') ? -Z_PET_LIDS.upper : Z_PET_LIDS.lower) * open * DEGREE);
    }
    out.premultiply(body);
  });
}
const rest = () => new Map(Z_PET_JOINTS.map(joint => [joint.id, joint.rest]));

/** The model at its own size (m), from its feet to the tip of its ears. */
const SIZE: Vec3 = [0.3624, 0.3048, 0.227];
/** What brings the middle of its depth to the middle of the box. */
export const Z_PET_BACK = -0.0245;
const fit = (size: Readonly<Vec3>) => {
  const scale = Math.min(size[0] / SIZE[0], size[1] / SIZE[1], size[2] / SIZE[2]);
  return new Matrix4().makeScale(scale, scale, scale).setPosition(0, -size[1] / 2, Z_PET_BACK * scale);
};

const toy: Builder = ({ body: out }, { size, color }) => {
  const pieces = zPetPieces(color), frames = PIECES.map(() => new Matrix4()), matrix = fit(size);
  frame(rest(), frames);
  PIECES.forEach((id, k) => bake(out, pieces[id], frames[k]!.premultiply(matrix)));
};

/** Seconds from one pose to the next; between two pictures from afar, and while it only breathes. */
const PASS = 0.2, FAR = 0.1, BREATH = 0.05;
/** By itself it blinks at these instants of a round (s), each for this long. */
const BLINKS = [1.3, 4.9, 9.4, 9.75, 13.2], ROUND = 16, BLINK = 0.2;
/** Its eyes, where they look from (m); how far aside and up they follow (rad). */
const EYES: Vec3 = [0, 0.18, 0.1];
const ASIDE = 0.7, UP = 0.6, BEHIND = 1.9;
const clamp = (x: number) => Math.min(1, Math.max(-1, x));

class ZPetRig implements KitRig {
  readonly geometry: BufferGeometry;
  private readonly frames = PIECES.map(() => new Matrix4());
  /** Absent for a copy, which has its own body: the game draws nothing more. */
  private readonly body: PosedParts | undefined;
  private readonly matrix: Matrix4;
  /** The joints as drawn, and those of the pose they leave. */
  private readonly values = rest();
  private readonly from = rest();
  private readonly wanted = new Map<string, number>();
  private readonly seen = { seconds: -Infinity, doing: '' };
  private passing = -Infinity;
  /** What an animation wants of its joints, in their own units. */
  private readonly driven = new Map<string, number>();
  private touched = true;
  private readonly model: KitModel | undefined;
  private readonly parts;
  /** The shares an animation gives the parts of a copy. */
  private readonly held = new Map<string, number>();
  private readonly turned = new Quaternion();
  private readonly robot = new Vector3();

  constructor(private readonly spec: KitRigSpec) {
    this.model = spec.model;
    this.parts = spec.model && kitPartsIn(Z_PET_PARTS, spec.model.parts);
    this.matrix = spec.model ? spec.model.matrix.clone().multiply(new Matrix4().makeTranslation(0, 0, Z_PET_BACK)) : fit(spec.size);
    this.place();
    if (!spec.model) {
      const pieces = zPetPieces(spec.color);
      this.body = new PosedParts(PIECES.map(id => pieces[id]), this.frames, spec.size[1]);
    }
    this.geometry = this.body?.geometry ?? new BufferGeometry();
  }

  private place() {
    frame(this.values, this.frames);
    for (const each of this.frames) each.premultiply(this.matrix);
  }

  pose(id: string, share: number) {
    const own = this.parts?.find(({ part }) => part.id === id);
    if (own) {
      this.held.set(id, share);
      // Two lids, two eyes: the first of the pair says it for the joint.
      if (own.kit.id === own.kit.joint.id) this.driven.set(id, partValueOf(own.kit, own.part, share));
    } else if (this.model) {
      if (this.model.parts.some(part => part.id === id)) this.model.pose(id, share);
    } else {
      const joint = Z_PET_JOINTS.find(item => item.id === id);
      if (joint) this.driven.set(id, jointValue(joint, share));
    }
    this.touched = true;
  }

  release(id: string) {
    this.held.delete(id);
    if (this.driven.delete(id)) this.leave();
    else if (this.model && !this.parts?.some(({ part }) => part.id === id)) this.model.pose(id, this.model.parts.find(part => part.id === id)?.rest ?? 0);
    this.touched = true;
  }

  /** From the pose it has now to the next one. */
  private leave() {
    for (const [id, value] of this.values) this.from.set(id, value);
    this.passing = this.seen.seconds;
  }

  /** What it does by itself, awake: it blinks, its eyes follow R-01 when it is there. */
  private idle(object: Object3D, seconds: number, pet: RigWork['pet']) {
    for (const [id, value] of rest()) this.wanted.set(id, value);
    if (pet?.still) return;
    const t = seconds % ROUND, blink = BLINKS.find(at => t >= at && t < at + BLINK);
    if (blink !== undefined) {
      const shut = 100 * smooth(1 - Math.abs((t - blink) / BLINK * 2 - 1));
      this.wanted.set('paupiere-droite', shut).set('paupiere-gauche', shut);
    }
    if (!pet?.near) return;
    const { robot } = this;
    robot.fromArray(pet.robot).sub(object.position).applyQuaternion(this.turned.copy(object.quaternion).invert());
    robot.x -= EYES[0];
    robot.y -= EYES[1] - SIZE[1] / 2;
    robot.z -= EYES[2];
    const aside = Math.atan2(robot.x, robot.z);
    if (Math.abs(aside) > BEHIND) return;
    const reach = 100 * Math.min(1, (pet.reach ?? 90) * DEGREE / ASIDE);
    this.wanted.set('regard-cote', Math.min(reach, Math.max(-reach, 100 * aside / ASIDE))).set('regard-haut', 100 * clamp(Math.atan2(robot.y, Math.hypot(robot.x, robot.z)) / UP));
  }

  update(object: Object3D, seconds: number, work?: RigWork) {
    const { seen, driven, wanted, values } = this, pet = work?.pet;
    // The world went back (a restart, a save): from there again.
    if (seconds < seen.seconds) { seen.seconds = -Infinity; this.passing = -Infinity; }
    const gesture: { readonly id: ZPetGesture; readonly seconds: number } | undefined = pet?.gesture ?? (pet && !pet.awake && !pet.still ? { id: 'sleep', seconds: seconds % Z_PET_GESTURES.sleep.seconds } : undefined);
    const doing = gesture?.id ?? (pet?.near ? 'watch' : 'wait'), changed = doing !== seen.doing;
    const pace = this.touched || changed ? 0 : pet?.far ? FAR : doing === 'sleep' ? BREATH : 0;
    if (seconds - seen.seconds < pace - 1e-6 || (pet?.hidden && !pet.still)) return false;
    if (changed && Number.isFinite(seen.seconds)) this.leave();
    Object.assign(seen, { seconds, doing });
    if (gesture) zPetPose(gesture.id, gesture.seconds, wanted);
    else this.idle(object, seconds, pet);
    const share = pet?.still ? 1 : smooth((seconds - this.passing) / PASS);
    let moved = this.touched;
    this.touched = false;
    const { limits } = this.spec;
    for (const [id, value] of wanted) {
      const next = within(limits, id, driven.get(id) ?? this.from.get(id)! + (value - this.from.get(id)!) * share);
      if (Math.abs(next - values.get(id)!) > 0.05) { values.set(id, next); moved = true; }
    }
    if (!moved) return false;
    if (this.model) for (const { part, kit } of this.parts ?? []) this.model.pose(part.id, this.held.get(part.id) ?? partShareOf(kit, part, values.get(kit.joint.id)!, true));
    else {
      this.body?.settle();
      this.place();
      this.body?.draw();
    }
    return true;
  }

  dispose() {
    this.geometry.dispose();
  }
}

export const decorLot41Builders = { 'z-pet': toy } as const;
export const decorLot41Rigs = { 'z-pet': (spec: KitRigSpec): KitRig => new ZPetRig(spec) };
