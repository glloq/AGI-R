import * as T from 'three';

type Point = readonly [number, number, number];

/** Dots of the way of a throw: this many at most, this big (m), this far from one another at least (m). */
const DOTS = 28;
const SIZE = 0.011;
const APART = 0.06;
/** The ring where the thing first comes down (m). */
const RING = 0.1;

/**
 * The aid to aim a throw (greg 2026-12-25): dots along the way the thing would go, a ring where it
 * comes down. Two draw calls while G is held, none otherwise. Loaded with the first charge.
 */
export class ThrowAim {
  private readonly dots: T.InstancedMesh;
  private readonly ring: T.Mesh;
  private readonly place = new T.Matrix4();
  private shown: readonly Point[] | undefined;

  constructor(scene: T.Scene) {
    const material = new T.MeshBasicMaterial({ color: '#ffc233', toneMapped: false, transparent: true, depthTest: false, depthWrite: false });
    this.dots = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), material, DOTS);
    this.dots.frustumCulled = false;
    this.ring = new T.Mesh(new T.RingGeometry(RING * 0.72, RING, 28).rotateX(-Math.PI / 2), material);
    // Seen through R-01, which stands before it in the view from behind.
    this.dots.renderOrder = this.ring.renderOrder = 5;
    this.dots.visible = this.ring.visible = false;
    scene.add(this.dots, this.ring);
  }

  /** Draws a way (nothing: hides it); `low`: from the middle of the thing down to its foot. Returns whether the picture changed. */
  update(path: { readonly points: readonly Point[]; readonly down: boolean } | undefined, low: number) {
    if (path?.points === this.shown) return false;
    this.shown = path?.points;
    this.dots.visible = path !== undefined;
    this.ring.visible = path?.down === true;
    if (!path) return true;
    // Dots at even steps along the way, further apart on a long one.
    const { points } = path;
    const lengths = points.slice(1).map((point, i) => Math.hypot(point[0] - points[i]![0], point[1] - points[i]![1], point[2] - points[i]![2]));
    const total = lengths.reduce((sum, length) => sum + length, 0);
    const step = Math.max(APART, total / DOTS);
    let count = 0, along = 0, next = step;
    lengths.forEach((length, i) => {
      for (; next <= along + length && count < DOTS; next += step) {
        const k = (next - along) / length, a = points[i]!, b = points[i + 1]!;
        this.place.makeScale(SIZE, SIZE, SIZE).setPosition(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
        this.dots.setMatrixAt(count++, this.place);
      }
      along += length;
    });
    this.dots.count = count;
    this.dots.instanceMatrix.needsUpdate = true;
    const last = points.at(-1)!;
    this.ring.position.set(last[0], last[1] - low + 0.006, last[2]);
    return true;
  }

  dispose() {
    this.dots.dispose();
    this.dots.geometry.dispose();
    this.ring.geometry.dispose();
    (this.ring.material as T.Material).dispose();
  }
}
