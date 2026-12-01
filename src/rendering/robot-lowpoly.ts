import { Group, Mesh, MeshStandardMaterial, type BufferGeometry, type Vector3Tuple } from 'three';
import { robotDimensions } from '../runtime/robot';
import { Mesher, rgb } from './kit/mesher';

/** Triangle budget of the default R-01: about an eighth of the detailed GLB (4 777). */
export const LOWPOLY_ROBOT_BUDGET = 600;

const yellow = rgb('#f2b632');
const yellowDark = rgb('#c98b12');
const dark = rgb('#22292e');
const grey = rgb('#5b666d');
const white = rgb('#e9eef0');
const lens = rgb('#7fe8ff');

const TREAD_SPACING = 0.05;

/**
 * Procedural low-poly R-01, the default robot: same silhouette and proportions as the detailed
 * model (38 cm, eyes at 34 cm, two tracks, telescopic neck, visor head, front gripper), drawn
 * from the kit mesher with two materials. No download: it is on screen at the first frame.
 */
export class LowPolyRobot {
  readonly group = new Group();
  readonly size: Vector3Tuple = [0.4, robotDimensions.height, 0.42];
  readonly triangles: number;
  private readonly head = new Group();
  private readonly tilt = new Group();
  private readonly neck: Mesh;
  private readonly jaws: Mesh;
  private readonly treads: Group[] = [];
  private readonly geometries: BufferGeometry[] = [];
  private readonly materials: MeshStandardMaterial[];
  private readonly restHead = robotDimensions.eyeHeight - 0.005;
  private previous: { position: Vector3Tuple; heading: number } | undefined;
  private readonly phases = [0, 0];

  constructor() {
    const body = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 });
    const glow = new MeshStandardMaterial({ color: 0x0b2a33, emissive: 0x7fe8ff, emissiveIntensity: 1.2, roughness: 0.3 });
    this.materials = [body, glow];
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

    // Chassis: chamfered yellow hull, dark deck, white front bumper, rear pack.
    add(this.group, m => {
      m.frustum([0, 0.17, 0], [0.29, 0.13, 0.36], [0.25, 0.3], yellow);
      m.box([0, 0.24, 0.01], [0.22, 0.02, 0.26], yellowDark);
      m.box([0, 0.13, -0.185], [0.24, 0.08, 0.02], white);
      m.box([0, 0.2, 0.19], [0.16, 0.1, 0.04], grey);
      for (const side of [-1, 1]) {
        const x = side * 0.165;
        // Track loop: two end wheels joined by an upper and a lower belt, a side plate with hubs.
        for (const z of [-0.145, 0.145]) m.prism([x, 0.068, z], 0, x - 0.034, x + 0.034, 0.068, 6, dark);
        m.box([x, 0.128, 0], [0.068, 0.016, 0.29], dark);
        m.box([x, 0.008, 0], [0.068, 0.016, 0.29], dark);
        m.box([x + side * 0.027, 0.068, 0], [0.01, 0.075, 0.24], grey);
        m.prism([x, 0.068, 0], 0, x + side * 0.033, x + side * 0.038, 0.026, 6, yellowDark);
      }
      // Neck base.
      m.prism([0, 0.25, 0.01], 1, 0.245, 0.275, 0.05, 6, dark);
    });
    // Front LEDs.
    add(this.group, m => {
      for (let i = 0; i < 4; i++) m.box([-0.045 + i * 0.03, 0.135, -0.197], [0.02, 0.018, 0.006], lens);
    }, glow);
    // Tread slats: scrolled along each track while driving.
    for (const side of [-1, 1]) {
      const treads = new Group();
      add(treads, m => {
        // Only the visible top run: the bottom run is hidden under the chassis.
        for (let i = 0; i < 5; i++) m.box([side * 0.165, 0.139, -0.1 + i * TREAD_SPACING], [0.07, 0.008, 0.026], grey);
      });
      this.treads.push(treads);
      this.group.add(treads);
    }
    // Telescopic neck: one prism scaled to the head height.
    this.neck = add(this.group, m => m.prism([0, 0, 0], 1, 0, 1, 0.022, 6, grey));
    this.neck.position.set(0, 0.28, 0.01);
    // Head: pivot (yaw) and tilt (pitch); visor, two eyes, lamp, side ears.
    this.head.add(this.tilt);
    this.group.add(this.head);
    add(this.tilt, m => {
      m.frustum([0, 0, 0], [0.2, 0.085, 0.15], [0.18, 0.13], yellow);
      m.box([0, -0.002, -0.074], [0.16, 0.05, 0.008], dark);
      m.box([0, 0.048, 0.02], [0.05, 0.016, 0.05], white);
      for (const side of [-1, 1]) m.box([side * 0.108, 0, 0.005], [0.016, 0.05, 0.07], yellowDark);
    });
    add(this.tilt, m => {
      for (const side of [-1, 1]) m.box([side * 0.045, 0.003, -0.08], [0.045, 0.022, 0.006], lens);
    }, glow);
    // Gripper jaws, shown while holding an object.
    this.jaws = add(this.group, m => {
      for (const side of [-1, 1]) m.box([side * 0.035, 0.12, -0.24], [0.018, 0.03, 0.08], grey);
      m.box([0, 0.12, -0.2], [0.1, 0.025, 0.02], dark);
    });
    this.jaws.visible = false;
    this.triangles = triangles;
    if (triangles > LOWPOLY_ROBOT_BUDGET) throw new Error(`R-01 low poly hors budget : ${triangles} triangles.`);
    this.pointHead(0, 0, 0);
  }

  /** Neck height offset (metres, from the rest pose), head yaw and pitch (radians). */
  pointHead(lift: number, yaw: number, pitch: number) {
    const height = this.restHead + lift;
    this.head.position.set(0, height, 0.01);
    this.neck.scale.y = Math.max(0.01, height - 0.04 - this.neck.position.y);
    this.head.rotation.y = yaw;
    this.tilt.rotation.x = -pitch;
  }

  holdObject(held: boolean) {
    this.jaws.visible = held;
  }

  /** Scrolls the tread slats with the distance driven (each side follows its own track speed). */
  update(position: Vector3Tuple, heading: number) {
    const last = this.previous;
    this.previous = { position: [...position], heading };
    if (!last) return;
    const forward = -Math.sin(heading) * (position[0] - last.position[0]) - Math.cos(heading) * (position[2] - last.position[2]);
    const turn = Math.atan2(Math.sin(heading - last.heading), Math.cos(heading - last.heading));
    if (!forward && !turn) return;
    this.phases[0] = ((this.phases[0]! + forward - turn * 0.17) % TREAD_SPACING + TREAD_SPACING) % TREAD_SPACING;
    this.phases[1] = ((this.phases[1]! + forward + turn * 0.17) % TREAD_SPACING + TREAD_SPACING) % TREAD_SPACING;
    this.treads.forEach((treads, side) => { treads.position.z = -this.phases[side]!; });
  }

  dispose() {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.group.removeFromParent();
  }
}
