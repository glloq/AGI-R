import * as T from 'three';

/** Axis colours of the pivot: those of the view cube's faces (X red, Y green, Z blue), softened. */
const AXES: readonly [number, number, number][] = [[0.93, 0.36, 0.33], [0.35, 0.86, 0.45], [0.36, 0.62, 1]];
/** Half length of an axis, in share of the camera distance (about 14 px at 60° on a 800 px view). */
const ARM = 0.02;
const RING_SEGMENTS = 32;

/**
 * Pivot of the edit camera (editor only): a small three-axis cross with a dot at the point the
 * camera turns around, and, when it is above what stands under it, a dotted line down to that
 * ground and a ring on it. Drawn over everything, faint, with a size that stays the same on the
 * screen. One group made once; `place` only moves and scales it. No shadow, no texture.
 */
export class EditorPivot {
  readonly group = new T.Group();
  private readonly cross: T.Group;
  private readonly stem: T.Line;
  private readonly ring: T.LineLoop;
  private readonly materials: T.Material[] = [];
  /** Last placement (point, size, drop): the same one changes nothing. */
  private last = '';

  constructor() {
    this.group.name = 'editor-pivot';
    this.group.visible = false;
    this.group.renderOrder = 1000;
    const overlay = <M extends T.Material>(material: M) => {
      material.depthTest = false;
      material.depthWrite = false;
      material.transparent = true;
      this.materials.push(material);
      return material;
    };
    // The cross: three short segments through the point, and the point itself.
    const positions: number[] = [];
    const colors: number[] = [];
    for (let axis = 0; axis < 3; axis++) {
      const end = [0, 0, 0];
      end[axis] = 1;
      positions.push(...end.map(value => -value), ...end);
      colors.push(...AXES[axis]!, ...AXES[axis]!);
    }
    const crossGeometry = new T.BufferGeometry();
    crossGeometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    crossGeometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const arms = new T.LineSegments(crossGeometry, overlay(new T.LineBasicMaterial({ vertexColors: true, opacity: 0.85 })));
    const dotGeometry = new T.BufferGeometry();
    dotGeometry.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0], 3));
    const dot = new T.Points(dotGeometry, overlay(new T.PointsMaterial({ color: 0xf4f8fa, size: 5, sizeAttenuation: false, opacity: 0.9 })));
    this.cross = new T.Group();
    this.cross.add(arms, dot);
    // Down to the ground: a dotted line (unit length, scaled) and a ring lying on the ground.
    const stemGeometry = new T.BufferGeometry();
    stemGeometry.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0, -1, 0], 3));
    this.stem = new T.Line(stemGeometry, overlay(new T.LineDashedMaterial({ color: 0xf4f8fa, opacity: 0.55, dashSize: 0.05, gapSize: 0.05 })));
    this.stem.computeLineDistances();
    const ring: number[] = [];
    for (let i = 0; i < RING_SEGMENTS; i++) {
      const angle = (i / RING_SEGMENTS) * Math.PI * 2;
      ring.push(Math.cos(angle), 0, Math.sin(angle));
    }
    const ringGeometry = new T.BufferGeometry();
    ringGeometry.setAttribute('position', new T.Float32BufferAttribute(ring, 3));
    this.ring = new T.LineLoop(ringGeometry, overlay(new T.LineBasicMaterial({ color: 0xf4f8fa, opacity: 0.55 })));
    this.group.add(this.cross, this.stem, this.ring);
    for (const child of [arms, dot, this.stem, this.ring]) {
      child.renderOrder = 1000;
      child.frustumCulled = false;
    }
  }

  /**
   * Shows the pivot at `focus`, sized for a camera `distance` away, over the ground at `ground`
   * (its height under the point); `undefined` hides it. Returns whether anything changed.
   */
  place(focus: readonly [number, number, number] | undefined, distance: number, ground: number): boolean {
    if (!focus) {
      this.last = '';
      if (!this.group.visible) return false;
      this.group.visible = false;
      return true;
    }
    const size = Math.max(0.01, distance * ARM);
    const drop = focus[1] - ground;
    const key = `${focus.join(',')}|${size}|${drop}`;
    if (key === this.last) return false;
    this.last = key;
    this.group.visible = true;
    this.group.position.set(...focus);
    this.cross.scale.setScalar(size);
    // Above the ground by more than the cross itself: the dotted line and the ring show where.
    const raised = drop > size * 1.5;
    this.stem.visible = this.ring.visible = raised;
    if (raised) {
      this.stem.scale.set(1, drop, 1);
      const material = this.stem.material as T.LineDashedMaterial;
      // Dashes of about the cross's size, whatever the height (the line is scaled, not rebuilt).
      material.dashSize = material.gapSize = size * 0.5 / drop;
      this.ring.position.set(0, -drop, 0);
      this.ring.scale.setScalar(size * 1.4);
    }
    return true;
  }

  dispose() {
    this.group.traverse(object => { if ('geometry' in object) (object.geometry as T.BufferGeometry).dispose(); });
    for (const material of this.materials) material.dispose();
  }
}
