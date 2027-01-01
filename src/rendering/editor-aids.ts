import * as T from 'three';
import { TransformGizmo } from './transform-gizmo';

const lines = (opacity: number) => new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity }));

/**
 * What only the editor draws over the room: frames, wires, guides, handles. Made with an edit view and
 * never in play, where they would weigh, be walked at every image and have their programs linked for nothing.
 */
export class EditorAids {
  /** Frame of what is selected. */
  readonly selection = new T.Box3Helper(new T.Box3(), 0xffd166);
  /** Catalogue drop preview: green when the placement is valid, red otherwise. */
  readonly ghost = new T.Box3Helper(new T.Box3(), 0x4cd964);
  /** Signal links as wires, orange at the source fading to cyan at the destination. */
  readonly wires = lines(0.9);
  /** Helper lines of the animation mode (paths, pivots, ghost poses, virtual cameras). */
  readonly guides = lines(0.85);
  /** The see-through faces lit with the guides, shown with them. */
  readonly fills = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ vertexColors: true, depthTest: false, depthWrite: false, transparent: true, opacity: 0.22, side: T.DoubleSide }));
  /**
   * The handles of a point editor (ducts, lot CD-6; the conveyors by points may share them): small
   * balls drawn over everything, always shown while a tool sets them, whatever « Traits » says. One draw call.
   */
  readonly handles = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8), new T.MeshBasicMaterial({ depthTest: false, transparent: true, opacity: 0.95 }), 64);
  /** Jump aid of the selection (lot P-1): one coloured line per reachable surface. */
  readonly jumps = lines(0.95);
  /** Lines of the chosen camera (lot CM-1): range, field, sweep, tilt. */
  readonly aims = lines(0.9);
  /** Outlines of R-01 in the keys around the one shown (« pelure d'oignon » of a gesture). */
  readonly robotGhosts = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0x8cc8ff, depthTest: false, transparent: true, opacity: 0.55 }));
  /** Three arrows (move), three rings (turns) or three cube handles (scale). */
  readonly gizmo = new TransformGizmo();
  /** What the scene holds (the fills hang on the guides). */
  readonly objects: readonly T.Object3D[] = [this.selection, this.ghost, this.gizmo.group, this.wires, this.guides, this.handles, this.jumps, this.aims, this.robotGhosts];

  constructor() {
    for (const frame of [this.selection, this.ghost]) (frame.material as T.LineBasicMaterial).depthTest = false;
    for (const mark of [this.selection, this.ghost, this.wires, this.guides, this.handles, this.jumps, this.aims, this.robotGhosts]) {
      mark.visible = false;
      mark.renderOrder = 2;
    }
    this.handles.renderOrder = 3;
    this.fills.renderOrder = 1;
    this.handles.count = 0;
    for (const mark of [this.wires, this.guides, this.fills, this.handles, this.jumps, this.aims, this.robotGhosts]) mark.frustumCulled = false;
    this.guides.add(this.fills);
  }

  dispose() {
    this.selection.dispose();
    this.ghost.dispose();
    this.gizmo.dispose();
    for (const { geometry, material } of [this.wires, this.guides, this.fills, this.handles, this.jumps, this.aims, this.robotGhosts]) {
      geometry.dispose();
      (material as T.Material).dispose();
    }
  }
}
