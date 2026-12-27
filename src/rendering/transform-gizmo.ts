import * as T from 'three';
import { endOn, GIZMO_SCALE, RING_RADIUS, type Axis, type Vec3 } from '../runtime/editor-pick';

export type GizmoMode = 'move' | 'rotate' | 'scale';

const COLORS = { x: 0xff5a5a, y: 0x5ee07a, z: 0x5aa8ff } as const;
const HOT = 0xffe066;

/**
 * Transform gizmo of the editors (rooms and Meshs atelier): three arrows (move), three rings
 * (turn) or three shafts ended by a cube (scale), coloured by axis (X red, Y green, Z blue), drawn
 * over everything at a constant size on screen. Built once; `set` only shows, moves and
 * highlights it. The pointer hit tests are the pure functions of `runtime/editor-pick.ts`
 * (`arrowAt`, `ringAt`), with the size given by `size`.
 */
export class TransformGizmo {
  readonly group = new T.Group();
  private current: GizmoMode | undefined;
  /** X and Z only: a point of the floor has no height to change. */
  private flat = false;
  private readonly owned: { dispose(): void }[] = [];

  constructor(renderOrder = 4) {
    const shaft = new T.CylinderGeometry(0.025, 0.025, 0.8, 6).translate(0, 0.4, 0);
    const head = new T.ConeGeometry(0.08, 0.2, 10).translate(0, 0.9, 0);
    const ring = new T.TorusGeometry(RING_RADIUS, 0.022, 6, 48);
    // Scale handles: the same shaft as the arrows, ended by a cube (drawn along +Y, then turned).
    const knob = new T.BoxGeometry(0.15, 0.15, 0.15).translate(0, 0.88, 0);
    this.owned.push(shaft, head, ring, knob);
    for (const axis of ['x', 'y', 'z'] as const) {
      const material = new T.MeshBasicMaterial({ color: COLORS[axis], depthTest: false, transparent: true, opacity: 0.95 });
      material.userData.base = COLORS[axis];
      this.owned.push(material);
      const arrow = new T.Group();
      arrow.add(new T.Mesh(shaft, material), new T.Mesh(head, material));
      // Arrows are built along +Y: turn them to +X and +Z.
      if (axis === 'x') arrow.rotation.z = -Math.PI / 2;
      if (axis === 'z') arrow.rotation.x = Math.PI / 2;
      arrow.name = `move-${axis}`;
      const torus = new T.Mesh(ring, material);
      // A torus lies in XY (normal Z): turn it so its normal is the axis.
      if (axis === 'x') torus.rotation.y = Math.PI / 2;
      if (axis === 'y') torus.rotation.x = Math.PI / 2;
      torus.name = `rotate-${axis}`;
      const handle = new T.Group();
      handle.add(new T.Mesh(shaft, material), new T.Mesh(knob, material));
      handle.rotation.copy(arrow.rotation);
      handle.name = `scale-${axis}`;
      for (const part of [arrow, torus, handle]) part.renderOrder = renderOrder;
      for (const group of [arrow, handle]) group.children.forEach(child => { child.renderOrder = renderOrder; });
      this.group.add(arrow, torus, handle);
    }
    this.group.name = 'transform-gizmo';
    this.group.visible = false;
  }

  /** The tool shown (undefined: hidden). */
  get mode() { return this.current; }

  /** Shows the arrows, rings or handles of `mode` at `center` (no centre: hidden); `hot` is highlighted. */
  set(mode: GizmoMode | undefined, center?: readonly number[], hot?: Axis, flat = false) {
    this.flat = flat;
    this.current = center ? mode : undefined;
    this.group.visible = Boolean(this.current);
    if (center) this.group.position.set(center[0]!, center[1]!, center[2]!);
    for (const child of this.group.children) child.visible = child.name.startsWith(mode ?? '-');
    const seen = new Set<T.Material>();
    this.group.traverse(node => {
      if (!(node instanceof T.Mesh) || seen.has(node.material as T.Material)) return;
      seen.add(node.material as T.Material);
      const material = node.material as T.MeshBasicMaterial;
      const axis = node.parent?.name.slice(-1) ?? node.name.slice(-1);
      material.color.set(hot && axis === hot ? HOT : material.userData.base);
    });
  }

  /** Keeps the same size on screen seen from `eye` (m), and hides an arrow or a handle seen end-on. */
  fit(eye: T.Vector3, size = TransformGizmo.size(eye.distanceTo(this.group.position))) {
    if (!this.group.visible) return;
    this.group.scale.setScalar(size);
    if (this.current === 'rotate') return;
    const from = eye.toArray() as Vec3;
    const center = this.group.position.toArray() as Vec3;
    for (const child of this.group.children) {
      if (child.name.startsWith(this.current ?? '-')) child.visible = !(this.flat && child.name.endsWith('-y')) && !endOn(from, center, child.name.slice(-1) as Axis);
    }
  }

  /** Length of an arrow (m) for a camera `distance` away: the size the hit tests use. */
  static size(distance: number) {
    return distance * GIZMO_SCALE;
  }

  dispose() {
    for (const resource of this.owned) resource.dispose();
  }
}
