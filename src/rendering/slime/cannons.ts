import * as T from 'three';
import type { SlimeRenderState } from './batch';

/**
 * The cannons of the slimes (SLIME-4, docs/147): on each side of the ball a panel lifts like a
 * gull's wing, and a barrel comes out on its arm; its tip reddens while the slime aims. Every
 * part is the same eight-sided cylinder, stretched: two draw calls for all the slimes of a room.
 */

/** Slimes of a room at most, their two sides, the lit parts of one: opening, panel, arm, barrel. */
const SLIMES = 32;
const LIT = 4;
const DARK = new T.Color(0x14181a), STEEL = new T.Color(0x4a545a), COLD = new T.Color(0x3a0a06), HOT = new T.Color(0xff3a1c);

/** All in radii of the ball, `side` outwards, y up, z ahead. */
const SHAPE = { opening: 0.36, panel: 0.39, thick: 0.07, face: 0.9, barrel: 0.13, length: 0.85, inside: 0.4, out: 1.22 } as const;

const ease = (value: number) => { const t = Math.min(1, Math.max(0, value)); return t * t * (3 - 2 * t); };

export class SlimeCannons {
  private readonly lit: T.InstancedMesh<T.BufferGeometry, T.MeshStandardMaterial>;
  private readonly tips: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private readonly keys = new Map<string, string>();
  private readonly body = new T.Matrix4();
  private readonly part = new T.Matrix4();
  private readonly at = new T.Vector3();
  private readonly turn = new T.Quaternion();
  private readonly size = new T.Vector3();
  private readonly angles = new T.Euler();
  private readonly tint = new T.Color();
  private count = 0;

  constructor(root: T.Object3D) {
    // Along x, its outward face at +x.
    const geometry = new T.CylinderGeometry(1, 1, 1, 8).rotateZ(-Math.PI / 2);
    this.lit = new T.InstancedMesh(geometry, new T.MeshStandardMaterial({ roughness: 0.6, metalness: 0.2 }), SLIMES * 2 * LIT);
    this.tips = new T.InstancedMesh(geometry, new T.MeshBasicMaterial(), SLIMES * 2);
    for (const mesh of [this.lit, this.tips]) {
      mesh.name = 'slime-cannons';
      mesh.frustumCulled = mesh.castShadow = false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = false;
      root.add(mesh);
    }
    this.lit.receiveShadow = true;
    this.tips.receiveShadow = false;
  }

  begin() {
    this.count = 0;
  }

  /** The two sides of a slime: `open` and `charge` from 0 to 1. Returns whether they changed. */
  pose(slime: SlimeRenderState, open: number, charge: number) {
    if (slime.visible !== false) this.draw(slime, open, charge);
    const key = `${slime.visible}|${open}|${charge}`;
    if (this.keys.get(slime.id) === key) return false;
    this.keys.set(slime.id, key);
    return true;
  }

  private draw(slime: SlimeRenderState, open: number, charge: number) {
    const radius = slime.radius ?? 0.35;
    this.body.compose(this.at.set(slime.x, slime.y, slime.z), this.turn.setFromEuler(this.angles.set(slime.pitch ?? 0, slime.yaw, slime.lean, 'YXZ')), this.size.set(radius * slime.sx, radius * slime.sy, radius * slime.sx));
    const lift = ease(open / 0.7) * 1.9, out = ease((open - 0.35) / 0.65);
    const reach = SHAPE.inside + (SHAPE.out - SHAPE.inside) * out;
    for (const side of [-1, 1] as const) {
      const first = this.count * LIT;
      this.put(this.lit, first, [side * (SHAPE.face + 0.012), 0, 0], [0.05, SHAPE.opening, SHAPE.opening], 0, 0, DARK);
      // Hinged at its top edge.
      const hang = side * lift;
      this.put(this.lit, first + 1, [side * (SHAPE.face + 0.05) + Math.sin(hang) * SHAPE.panel, SHAPE.panel - Math.cos(hang) * SHAPE.panel, 0], [SHAPE.thick, SHAPE.panel, SHAPE.panel], hang, 0, this.tint.set(slime.color ?? '#ef1b17'));
      this.put(this.lit, first + 2, [side * reach * 0.5, 0, 0], [reach, 0.07, 0.07], 0, 0, STEEL);
      this.put(this.lit, first + 3, [side * reach, 0, 0.1], [SHAPE.length, SHAPE.barrel, SHAPE.barrel], 0, -Math.PI / 2, STEEL);
      this.put(this.tips, this.count, [side * reach, 0, 0.1 + SHAPE.length / 2], [0.06, SHAPE.barrel * 0.72, SHAPE.barrel * 0.72], 0, -Math.PI / 2, this.tint.lerpColors(COLD, HOT, charge));
      this.count++;
    }
  }

  private put(mesh: T.InstancedMesh, index: number, at: readonly [number, number, number], size: readonly [number, number, number], roll: number, yaw: number, color: T.Color) {
    this.part.compose(this.at.set(...at), this.turn.setFromEuler(this.angles.set(0, yaw, roll, 'YXZ')), this.size.set(...size));
    mesh.setMatrixAt(index, this.part.premultiply(this.body));
    mesh.setColorAt(index, color);
  }

  end() {
    this.lit.count = this.count * LIT;
    this.tips.count = this.count;
    for (const mesh of [this.lit, this.tips]) {
      mesh.visible = this.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  dispose() {
    for (const mesh of [this.lit, this.tips]) {
      mesh.removeFromParent();
      mesh.dispose();
      mesh.material.dispose();
    }
    this.lit.geometry.dispose();
  }
}
