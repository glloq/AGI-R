import * as T from 'three';

/**
 * Marks on the floor that go with the time: the wet prints of R-01 (GRAPHISME-20) and the scratches
 * of pushed crates (21), docs/257. One draw call, the oldest mark makes room for the next; twice a
 * second while one fades, nothing at all once they are gone.
 */
export const FADE_PACE = 2;

export interface Stroke { readonly tint: readonly [number, number, number]; readonly strength: number; /** How long it takes to go (s). */ readonly lasts: number }

export class FloorStrokes {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;
  private readonly kept: (Stroke & { born: number } | undefined)[];
  private next = 0;
  private faded = 0;
  /** Marks still seen. */
  count = 0;

  constructor(readonly most: number, name: string) {
    this.kept = Array.from({ length: most });
    const geometry = new T.BufferGeometry(), index = new Uint16Array(most * 6);
    for (let k = 0; k < most; k++) index.set([0, 1, 2, 0, 2, 3].map(corner => k * 4 + corner), k * 6);
    geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(most * 12), 3).setUsage(T.DynamicDrawUsage));
    geometry.setAttribute('normal', new T.BufferAttribute(new Float32Array(most * 12).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
    geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(most * 16), 4).setUsage(T.DynamicDrawUsage));
    geometry.setIndex(new T.BufferAttribute(index, 1));
    this.mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    this.mesh.material.name = this.mesh.name = name;
    this.mesh.renderOrder = 1;
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => undefined;
    this.mesh.visible = false;
  }

  /** Four corners (x, y, z each), seen from above. */
  lay(corners: readonly number[], stroke: Stroke, seconds: number) {
    const position = this.mesh.geometry.getAttribute('position') as T.BufferAttribute;
    (position.array as Float32Array).set(corners, this.next * 12);
    position.needsUpdate = true;
    this.kept[this.next] = { ...stroke, born: seconds };
    this.next = (this.next + 1) % this.most;
    this.faded = -1;
  }

  /** True when what is drawn changed. */
  update(seconds: number) {
    const now = Math.floor(seconds * FADE_PACE);
    if (now === this.faded || (!this.count && this.faded >= 0)) return false;
    const color = this.mesh.geometry.getAttribute('color') as T.BufferAttribute;
    this.faded = now;
    this.count = 0;
    this.kept.forEach((stroke, slot) => {
      const left = stroke ? 1 - (seconds - stroke.born) / stroke.lasts : 0;
      if (left > 0) this.count++;
      else this.kept[slot] = undefined;
      const [r, g, b] = stroke?.tint ?? [0, 0, 0];
      for (let corner = 0; corner < 4; corner++) color.setXYZW(slot * 4 + corner, r, g, b, stroke && left > 0 ? stroke.strength * Math.min(1, left * 1.5) : 0);
    });
    color.needsUpdate = true;
    this.mesh.visible = this.count > 0;
    return true;
  }

  clear() {
    this.kept.fill(undefined);
    this.count = 0;
    this.faded = 0;
    this.mesh.visible = false;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
