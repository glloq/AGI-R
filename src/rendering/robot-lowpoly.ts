import { Box3, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry, type Object3D, type Vector3Tuple } from 'three';
import { createOverheatLed, disposeLed } from './overheat-led';
import { patchTones } from './bd-tones';
import { patchFeet } from './ink-feet';
import { robotDimensions } from '../runtime/robot';
import { jumpPower } from '../runtime/terrain';
import type { SuspensionPose } from '../runtime/suspension';
import type { MoodPose } from '../runtime/robot-mood';
import { Mesher, rgb } from './kit/mesher';

/** Triangle budget of the default R-01: about an eighth of the detailed GLB (4 777). */
export const LOWPOLY_ROBOT_BUDGET = 600;

const yellow = rgb('#f2b632');
const yellowDark = rgb('#c98b12');
const dark = rgb('#22292e');
const grey = rgb('#5b666d');
const white = rgb('#e9eef0');
const lens = rgb('#7fe8ff');

const rubber = rgb('#1b2125');
const steel = rgb('#4e585e');

/** Track axle height (centre of the end wheels) at rest, and the chassis pivot height. */
const AXLE = 0.068;
const CHASSIS_PIVOT = 0.1;
/**
 * The folded head (ADR 0150), from the feet: the neck's base on the deck, the head's centre just
 * below the eye height of the compact tank (0.24 m) and in front of the centre, past the bumper by
 * 3 cm; the retracted neck reaches its back.
 */
const FOLDED = { neck: 0.255, head: 0.237, ahead: -0.15, length: 0.09 } as const;
/** Height of the visor's lenses in the head's tilt frame (they shut towards it). */
const EYE_MIDDLE = 0.003;
/** How far the hull sinks onto the tracks while a jump charges (m). */
const CROUCH = 0.035;
const TRACK_X = 0.165;
/** Height of a grouser above the belt (m). */
const GROUSER_HEIGHT = 0.008;
/**
 * The belt loop of a track, seen from the side: two straight runs between end wheels set
 * ±`HALF` along Z, wrapped around them with an outer radius `RADIUS`. The grousers of the lower
 * run touch the ground at rest. `WIDTH` across X, `THICKNESS` of rubber.
 */
export const TRACK_LOOP = { HALF: 0.13, RADIUS: AXLE - GROUSER_HEIGHT, WIDTH: 0.07, THICKNESS: 0.012 } as const;
/** Grousers (tread bars) around each loop: they run around it while driving. */
export const GROUSERS = 16;
/** Facets of the belt around each end wheel (half a turn). */
const FACETS = 3;

/**
 * Corners of the belt loop (outer side), as (z, y) from the axle, in the order the belt runs
 * when driving forward: from the top of the rear wheel forwards (−Z) along the top run, down
 * around the front wheel, back along the bottom run and up around the rear wheel. `radius`
 * gives the inner side of the rubber with the same corners.
 */
export function loopCorners(radius: number = TRACK_LOOP.RADIUS): [number, number][] {
  const { HALF } = TRACK_LOOP;
  const corners: [number, number][] = [];
  for (let k = 0; k <= FACETS; k++) {
    const phi = Math.PI / 2 + k * Math.PI / FACETS;
    corners.push([-HALF + radius * Math.cos(phi), radius * Math.sin(phi)]);
  }
  for (let k = 0; k <= FACETS; k++) {
    const phi = -Math.PI / 2 + k * Math.PI / FACETS;
    corners.push([HALF + radius * Math.cos(phi), radius * Math.sin(phi)]);
  }
  return corners;
}

const LOOP = loopCorners();
/** Length of each side of the loop, from corner k to corner k + 1 (the last closes it). */
const SIDES = LOOP.map((corner, k) => {
  const next = LOOP[(k + 1) % LOOP.length]!;
  return Math.hypot(next[0] - corner[0], next[1] - corner[1]);
});
/** Length of the belt loop (m). */
export const TRACK_PERIMETER = SIDES.reduce((sum, length) => sum + length, 0);
const GROUSER_SPACING = TRACK_PERIMETER / GROUSERS;
/**
 * Angle about X that turns +Y onto the outward normal of each side: for a side travelled in
 * direction (dz, dy) the normal is (nz, ny) = (dy, −dz). Constant per side, computed once.
 */
const SIDE_ANGLES = LOOP.map((corner, k) => {
  const next = LOOP[(k + 1) % LOOP.length]!;
  return Math.atan2((next[1] - corner[1]) / SIDES[k]!, -((next[0] - corner[0]) / SIDES[k]!));
});

/**
 * A point of the belt at the distance `s` along it (m, any value: the loop repeats), from the
 * last corner of the loop (top of the rear wheel), on its faceted outline: the grousers lie flat
 * on the facet they are on, like the links of a track. Returns its height and position along Z
 * from the axle, and the angle about X that turns +Y onto the outward normal of the belt there.
 */
export function trackLoopPoint(s: number, out: { y: number; z: number; angle: number } = { y: 0, z: 0, angle: 0 }) {
  let d = ((s % TRACK_PERIMETER) + TRACK_PERIMETER) % TRACK_PERIMETER;
  // The run starts on the side from the last corner (top of the rear wheel) to the first one.
  for (let step = 0; step < LOOP.length; step++) {
    const k = (LOOP.length - 1 + step) % LOOP.length;
    const length = SIDES[k]!;
    if (d <= length || step === LOOP.length - 1) {
      // Read by index and written into `out`: every grouser asks at every image the tracks run.
      const from = LOOP[k]!;
      const to = LOOP[(k + 1) % LOOP.length]!;
      const t = Math.min(1, d / length);
      out.y = from[1] + (to[1] - from[1]) * t;
      out.z = from[0] + (to[0] - from[0]) * t;
      out.angle = SIDE_ANGLES[k]!;
      return out;
    }
    d -= length;
  }
  out.y = TRACK_LOOP.RADIUS;
  out.z = 0;
  out.angle = 0;
  return out;
}

/**
 * Procedural low-poly R-01, the default robot: same silhouette and proportions as the detailed
 * model (38 cm, eyes at 34 cm, two tracks, telescopic neck, visor head, front gripper), drawn
 * from the kit mesher with two materials. No download: it is on screen at the first frame.
 * The two tracks hang from the chassis on their own suspension (`setPose`): each follows its
 * ground, the chassis stays nearly level.
 */
export class LowPolyRobot {
  readonly group = new Group();
  readonly size: Vector3Tuple = [0.4, robotDimensions.height, 0.42];
  readonly triangles: number;
  /** Hull, LEDs, neck, head and gripper: rolls and pitches a little, above the tracks. */
  private readonly chassis = new Group();
  /** Left and right running gear (belt, wheels, backing plate, grousers, suspension arm). */
  private readonly tracks = [new Group(), new Group()] as const;
  private readonly head = new Group();
  private readonly tilt = new Group();
  private readonly neck: Mesh;
  private readonly jaws: Mesh;
  /** The two lenses of the visor: shut by squashing them (`closeEyes`). */
  private readonly eyes: Mesh;
  /** Grousers of each track (one instanced mesh per side, one draw call each). */
  private readonly grousers: InstancedMesh[] = [];
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly at = new Vector3();
  private readonly unit = new Vector3(1, 1, 1);
  private readonly xAxis = new Vector3(1, 0, 0);
  /** Where a grouser goes on the belt, rewritten for each one (nothing made per image). */
  private readonly place = { y: 0, z: 0, angle: 0 };
  private readonly geometries: BufferGeometry[] = [];
  private readonly materials: MeshStandardMaterial[];
  private readonly restHead = robotDimensions.eyeHeight - 0.005;
  private previous: { position: Vector3Tuple; heading: number; spin: number } | undefined;
  /** The head folded down on the front of the tank (compact, ADR 0150). */
  private folded = false;
  private readonly phases = [0, 0];

  constructor() {
    const body = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 });
    patchTones(body);
    // The foot ink too (nothing inked without its attribute): the program of the kit's bodies, shared.
    patchFeet(body);
    const glow = new MeshStandardMaterial({ color: 0x0b2a33, emissive: 0x7fe8ff, emissiveIntensity: 1.2, roughness: 0.3 });
    // The instanced grousers have a material of their own: sharing `body` with plain meshes made
    // the renderer look its program up again twice per frame (instanced, then not), in every room.
    const tread = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 });
    patchTones(tread);
    // The foot ink too (nothing inked without its attribute): the program of the kit's bodies, shared.
    patchFeet(tread);
    this.materials = [body, glow, tread];
    let triangles = 0;
    const add = (parent: Group, build: (m: Mesher) => void, material = body) => {
      const m = new Mesher();
      build(m);
      const geometry = m.geometry(material === body)!;
      this.geometries.push(geometry);
      triangles += m.triangles;
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = material === body;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    this.chassis.position.y = CHASSIS_PIVOT;
    this.group.add(this.chassis);
    // Chassis (coordinates from its pivot): chamfered yellow hull, dark deck, white front
    // bumper, rear pack, the neck base.
    const c = -CHASSIS_PIVOT;
    add(this.chassis, m => {
      m.frustum([0, 0.17 + c, 0], [0.29, 0.13, 0.36], [0.25, 0.3], yellow);
      m.box([0, 0.24 + c, 0.01], [0.22, 0.02, 0.26], yellowDark);
      m.box([0, 0.13 + c, -0.185], [0.24, 0.08, 0.02], white);
      m.box([0, 0.2 + c, 0.19], [0.16, 0.1, 0.04], grey);
      m.prism([0, 0.25 + c, 0.01], 1, 0.245 + c, 0.275 + c, 0.05, 6, dark);
    });
    // Front LEDs.
    add(this.chassis, m => {
      for (let i = 0; i < 4; i++) m.box([-0.045 + i * 0.03, 0.135 + c, -0.197], [0.02, 0.018, 0.006], lens);
    }, glow);
    // Running gear (coordinates from the track axle): a rubber belt wrapped around two end
    // wheels, three road wheels on its closed outer flank, a
    // suspension arm up into the hull, and grousers that run around the belt while driving.
    const { HALF, RADIUS, WIDTH, THICKNESS } = TRACK_LOOP;
    const inner = RADIUS - THICKNESS;
    // The faceted loop, outer and inner side of the rubber (same corners).
    const outer = loopCorners(RADIUS);
    const within = loopCorners(inner);
    const corner = (list: [number, number][], index: number, x: number): [number, number, number] => {
      const [z, y] = list[index % list.length]!;
      return [x, y, z];
    };
    for (const [index, side] of [[0, -1], [1, 1]] as const) {
      const track = this.tracks[index];
      track.position.set(side * TRACK_X, AXLE, 0);
      this.group.add(track);
      add(track, m => {
        const half = WIDTH / 2;
        for (let k = 0; k < outer.length; k++) {
          const [a, b] = [k, k + 1];
          // Outer face of the belt (its normal points away from the loop: from the inner side).
          const [za, ya] = outer[a % outer.length]!;
          const [zb, yb] = outer[b % outer.length]!;
          const [zi, yi] = within[a % within.length]!;
          const [zj, yj] = within[b % within.length]!;
          const outward: [number, number, number] = [0, (ya + yb - yi - yj) / 2, (za + zb - zi - zj) / 2];
          m.quad(corner(outer, a, -half), corner(outer, b, -half), corner(outer, b, half), corner(outer, a, half), rubber, outward);
          // Its rim on the hull side, between the outer and the inner side.
          const x = -side * half;
          m.quad(corner(outer, a, x), corner(outer, b, x), corner(within, b, x), corner(within, a, x), rubber, [x, 0, 0]);
        }
        // The outer flank is one flat face, the shape of the loop: the rim of the belt and, behind
        // the wheels, a closed side (nothing is seen through the loop, and the belt needs no
        // inner face).
        const flank = outer.map(([z, y]) => [side * half, y, z] as [number, number, number]);
        for (let k = 1; k + 2 < flank.length; k += 2) m.quad(flank[0]!, flank[k]!, flank[k + 1]!, flank[k + 2]!, rubber, [side, 0, 0]);
        // Its back, seen from between the tracks through the open hull side of the loop.
        const back = flank.map(([x, y, z]) => [x - side * 0.002, y, z] as [number, number, number]);
        for (let k = 1; k + 2 < back.length; k += 2) m.quad(back[0]!, back[k]!, back[k + 1]!, back[k + 2]!, dark, [-side, 0, 0]);
        // End wheels (drive sprocket at the back, idler at the front) on the flank: a disc and
        // its hub, each a little proud of the one behind (no z-fighting).
        for (const z of [-HALF, HALF]) {
          m.disc([side * (half + 0.002), 0, z], 0, inner - 0.004, 6, grey, side);
          m.disc([side * (half + 0.004), 0, z], 0, 0.02, 6, yellowDark, side);
        }
        // Road wheels on the outer flank, hub coloured.
        for (const z of [-0.065, 0, 0.065]) m.disc([side * (half + 0.002), -0.027, z], 0, 0.02, 6, yellowDark, side);
        // Suspension arm: from the axle up into the hull, it shows when the track drops.
        m.box([-side * 0.045, 0.05, 0], [0.018, 0.1, 0.03], grey);
      });
      // Grousers: a low ridge across the belt, one instanced mesh per side.
      const ridge = new Mesher();
      const half = WIDTH / 2 + 0.002;
      ridge.quad([-half, 0, -0.009], [half, 0, -0.009], [half, GROUSER_HEIGHT, 0], [-half, GROUSER_HEIGHT, 0], steel, [0, 0.7, -0.7]);
      ridge.quad([-half, GROUSER_HEIGHT, 0], [half, GROUSER_HEIGHT, 0], [half, 0, 0.009], [-half, 0, 0.009], steel, [0, 0.7, 0.7]);
      const geometry = ridge.geometry(true)!;
      this.geometries.push(geometry);
      triangles += ridge.triangles * GROUSERS;
      const grousers = new InstancedMesh(geometry, tread, GROUSERS);
      grousers.castShadow = true;
      grousers.receiveShadow = true;
      track.add(grousers);
      this.grousers.push(grousers);
      this.placeGrousers(index);
      grousers.computeBoundingSphere();
    }
    // Telescopic neck: one prism scaled to the head height.
    this.neck = add(this.chassis, m => m.prism([0, 0, 0], 1, 0, 1, 0.022, 6, grey));
    this.neck.position.set(0, 0.28 + c, 0.01);
    // Head: pivot (yaw) and tilt (pitch); visor, two eyes, lamp, side ears.
    this.head.add(this.tilt);
    this.chassis.add(this.head);
    add(this.tilt, m => {
      m.frustum([0, 0, 0], [0.2, 0.085, 0.15], [0.18, 0.13], yellow);
      m.box([0, -0.002, -0.074], [0.16, 0.05, 0.008], dark);
      m.box([0, 0.048, 0.02], [0.05, 0.016, 0.05], white);
      for (const side of [-1, 1]) m.box([side * 0.108, 0, 0.005], [0.016, 0.05, 0.07], yellowDark);
    });
    this.eyes = add(this.tilt, m => {
      for (const side of [-1, 1]) m.box([side * 0.045, 0.003, -0.08], [0.045, 0.022, 0.006], lens);
    }, glow);
    // Gripper jaws, shown while holding an object.
    this.jaws = add(this.chassis, m => {
      for (const side of [-1, 1]) m.box([side * 0.035, 0.12 + c, -0.24], [0.018, 0.03, 0.08], grey);
      m.box([0, 0.12 + c, -0.2], [0.1, 0.025, 0.02], dark);
    });
    this.jaws.visible = false;
    this.triangles = triangles;
    if (triangles > LOWPOLY_ROBOT_BUDGET) throw new Error(`R-01 low poly hors budget : ${triangles} triangles.`);
    this.pointHead(0, 0, 0);
  }

  /**
   * Running gear pose: each track at its height and slope, the chassis lifted, rolled (right
   * side up) and pitched (nose up). Angles in radians, heights in metres above the robot's feet.
   */
  setPose(pose: SuspensionPose) {
    this.tracks[0].position.y = AXLE + pose.left.lift;
    this.tracks[0].rotation.x = pose.left.pitch;
    this.tracks[1].position.y = AXLE + pose.right.lift;
    this.tracks[1].rotation.x = pose.right.pitch;
    this.chassis.position.y = CHASSIS_PIVOT + pose.chassis.lift;
    this.chassis.rotation.set(pose.chassis.pitch, 0, pose.chassis.roll);
  }

  /**
   * Charging a jump (`seconds` Space has been held, after `setPose`): the hull sinks down onto the
   * tracks in a third of a second, then sways from side to side, wider as the charge grows.
   */
  crouch(seconds: number) {
    if (!(seconds > 0)) {
      this.chassis.position.x = 0;
      return;
    }
    const down = Math.min(1, seconds / 0.3);
    const sway = Math.sin(Math.max(0, seconds - 0.3) * Math.PI * 2 * 1.6) * down * (0.035 + 0.05 * jumpPower(seconds));
    this.chassis.position.y -= CROUCH * down;
    this.chassis.position.x = sway * 0.12;
    this.chassis.rotation.z += sway;
  }

  /**
   * A mood (runtime/robot-mood.ts, after `setPose` and `crouch`): offsets on the existing joints
   * of the chassis and the tracks. The neck and the head take theirs through `pointHead`.
   */
  express(mood: Pick<MoodPose, 'lift' | 'pitch' | 'roll' | 'shift' | 'tracks'>) {
    this.tracks[0].position.y += mood.tracks[0].lift;
    this.tracks[0].rotation.x += mood.tracks[0].pitch;
    this.tracks[1].position.y += mood.tracks[1].lift;
    this.tracks[1].rotation.x += mood.tracks[1].pitch;
    this.chassis.position.y += mood.lift;
    this.chassis.position.x += mood.shift;
    this.chassis.rotation.x += mood.pitch;
    this.chassis.rotation.z += mood.roll;
  }

  /**
   * Eyes from open (0) to shut (1): the lenses squashed about their own middle (2.2 cm high,
   * 3 mm left at 1 so that a lit visor still reads as a robot asleep, not as a broken one).
   */
  closeEyes(closed: number) {
    const open = 1 - 0.85 * Math.max(0, Math.min(1, closed));
    if (this.eyes.scale.y === open) return;
    this.eyes.scale.y = open;
    this.eyes.position.y = EYE_MIDDLE * (1 - open);
  }

  /**
   * Folds the head down on the front of the tank (compact, ADR 0150), or raises it on its neck:
   * the telescopic neck retracted, its base at the centre of the deck, turned 90° forwards.
   */
  fold(folded: boolean) {
    if (folded === this.folded) return;
    this.folded = folded;
    this.neck.position.y = (folded ? FOLDED.neck : 0.28) - CHASSIS_PIVOT;
    this.neck.rotation.x = folded ? -Math.PI / 2 : 0;
  }

  /** Neck height offset (metres, from the rest pose), head yaw, pitch and lean to the right (radians). */
  pointHead(lift: number, yaw: number, pitch: number, roll = 0) {
    if (this.folded) {
      // Folded: the head lies on the front, the neck does not slide (its lift is the fixed one).
      this.head.position.set(0, FOLDED.head - CHASSIS_PIVOT, FOLDED.ahead);
      this.neck.scale.y = FOLDED.length;
    } else {
      // Heights in the chassis frame (its pivot is CHASSIS_PIVOT above the feet).
      const height = this.restHead + lift - CHASSIS_PIVOT;
      this.head.position.set(0, height, 0.01);
      this.neck.scale.y = Math.max(0.01, height - 0.04 - this.neck.position.y);
    }
    this.head.rotation.y = yaw;
    // Pitch about the head's own side axis, then the lean about its line of sight.
    this.tilt.rotation.set(pitch, 0, -roll, 'XYZ');
  }

  holdObject(held: boolean) {
    this.jaws.visible = held;
  }

  /** Grousers of one side at their place along the belt (its phase: the distance it ran). */
  private placeGrousers(side: number) {
    const mesh = this.grousers[side]!;
    for (let i = 0; i < GROUSERS; i++) {
      const place = trackLoopPoint(i * GROUSER_SPACING + this.phases[side]!, this.place);
      this.turn.setFromAxisAngle(this.xAxis, place.angle);
      this.matrix.compose(this.at.set(0, place.y, place.z), this.turn, this.unit);
      mesh.setMatrixAt(i, this.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Runs the grousers around each belt with the distance driven: each side follows its own track
   * speed (they run in opposite directions when turning on the spot). The top run moves forward
   * while the robot drives forward, the bottom run stays still on the ground.
   */
  update(position: Vector3Tuple, heading: number, spin = 0) {
    const last = this.previous;
    if (!last) {
      this.previous = { position: [position[0], position[1], position[2]], heading, spin };
      return;
    }
    // `spin` (ADR 0132): the way the tracks ran without the robot following (slipping, pressing on a wall).
    const forward = -Math.sin(heading) * (position[0] - last.position[0]) - Math.cos(heading) * (position[2] - last.position[2]) + (spin - last.spin);
    const turn = Math.atan2(Math.sin(heading - last.heading), Math.cos(heading - last.heading));
    // The pose kept for the next image, in the same object.
    last.position[0] = position[0]; last.position[1] = position[1]; last.position[2] = position[2];
    last.heading = heading;
    last.spin = spin;
    if (!forward && !turn) return;
    // Relative to the hull, each belt runs at its own ground speed (top run forward, bottom back).
    this.phases[0] = ((this.phases[0]! + forward - turn * 0.17) % TRACK_PERIMETER + TRACK_PERIMETER) % TRACK_PERIMETER;
    this.phases[1] = ((this.phases[1]! + forward + turn * 0.17) % TRACK_PERIMETER + TRACK_PERIMETER) % TRACK_PERIMETER;
    this.placeGrousers(0);
    this.placeGrousers(1);
  }

  /**
   * The silhouette of the robot as it stands now (after `setPose`, `express`, `pointHead`): an
   * oriented box around the hull, the head and each track, as line segments in world space
   * (x, y, z of each end). The « pelure d'oignon » of « Animer » draws it for the keys around the
   * one shown (docs/36 § 12.7); it costs a few matrix products, no draw call of its own.
   */
  outline(points: number[] = []) {
    this.group.updateWorldMatrix(true, true);
    for (const [part, box] of this.outlineBoxes()) {
      const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(index => new Vector3(
        index & 1 ? box.max.x : box.min.x, index & 2 ? box.max.y : box.min.y, index & 4 ? box.max.z : box.min.z,
      ).applyMatrix4(part.matrixWorld));
      for (let index = 0; index < 8; index++) {
        for (const bit of [1, 2, 4]) {
          if (index & bit) continue;
          const a = corners[index]!;
          const b = corners[index | bit]!;
          points.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
      }
    }
    return points;
  }

  /** The boxes of `outline`, each in its part's own frame, measured once at rest. */
  private boxes: [Object3D, Box3][] | undefined;
  private outlineBoxes() {
    if (this.boxes) return this.boxes;
    // The hull's own meshes (not the neck, the head or the gripper, which move apart), the head
    // with its tilt, and each running gear.
    const measure = (part: Object3D, skip: readonly Object3D[]) => {
      const box = new Box3();
      const inverse = new Matrix4().copy(part.matrixWorld).invert();
      part.traverse(child => {
        if (!(child instanceof Mesh) || child instanceof InstancedMesh || skip.some(other => other !== part && isUnder(child, other))) return;
        child.geometry.computeBoundingBox();
        box.union(child.geometry.boundingBox!.clone().applyMatrix4(new Matrix4().multiplyMatrices(inverse, child.matrixWorld)));
      });
      return box;
    };
    this.group.updateWorldMatrix(true, true);
    const hullSkip = [this.head, this.neck, this.jaws];
    this.boxes = [
      [this.chassis, measure(this.chassis, hullSkip)],
      [this.tilt, measure(this.tilt, [])],
      [this.tracks[0], measure(this.tracks[0], [])],
      [this.tracks[1], measure(this.tracks[1], [])],
    ];
    return this.boxes;
  }

  /** How far each belt has run (m, modulo its length): for tests and diagnostics. */
  get beltPhases(): readonly number[] {
    return this.phases;
  }

  /**
   * The LED behind the head (lot ROBOT): lit while the lamp overheated, as the view blinks it.
   * Made at the first overheat only: a level that never overheats draws no object more.
   */
  private led: Mesh | undefined;

  get headSide() {
    return { node: this.tilt, at: [0.117, 0, 0.005] as Vector3Tuple };
  }

  warn(lit: boolean) {
    if (!lit && !this.led) return;
    if (!this.led) {
      this.led = createOverheatLed();
      this.led.position.set(0, 0.02, 0.078);
      this.tilt.add(this.led);
    }
    this.led.visible = lit;
  }

  /**
   * Its shapes leave the graphics memory: the imported robot took its place. The materials stay
   * until `dispose`, so the programs they hold are still kept for the next visit of the room.
   */
  freeShapes() {
    // An instanced mesh owns its matrices on the GPU: only its own `dispose` frees that buffer
    // (two of 1 KiB stayed per session, found by tools/engine-audit/room-cycles.mjs).
    for (const grousers of this.grousers) grousers.dispose();
    for (const geometry of this.geometries) geometry.dispose();
  }

  dispose() {
    if (this.led) disposeLed(this.led);
    this.freeShapes();
    for (const material of this.materials) material.dispose();
    this.group.removeFromParent();
  }
}

function isUnder(child: Object3D, parent: Object3D) {
  for (let node: Object3D | null = child; node; node = node.parent) if (node === parent) return true;
  return false;
}
