import { BufferAttribute, Color, Mesh, MeshBasicMaterial, type BufferGeometry } from 'three';
import { OUTLINE_MARKED } from './outline';

/**
 * R-01's battery on its back (greg, 2026-12-22): six cells at the bottom of the hull, lit from the
 * left. They go out one by one from the right; green, then orange when only the leftmost is left.
 * One mesh with an unlit material (a LED reads in a dark room, and lights nothing): the colours are
 * written in its vertices, only when the number of lit cells changes.
 */
export const BATTERY_CELLS = 6;
const LIT = new Color('#3dff7a');
const LAST = new Color('#ff8a1c');
const OUT = new Color('#1a2620');

/** Cells lit for a charge from 0 to 1: the last one stays on until the battery is empty. */
export const litCells = (level: number) => Math.max(0, Math.min(BATTERY_CELLS, Math.ceil(level * BATTERY_CELLS - 1e-9)));

export class BatteryCells {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  /** The cell of each vertex, from the left of the robot seen from behind. */
  private readonly cell: Uint8Array;
  private lit = -1;

  /** `geometry`: the six cells side by side along X, in the hull's frame. */
  constructor(geometry: BufferGeometry) {
    const position = geometry.getAttribute('position');
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    this.cell = new Uint8Array(position.count);
    for (let i = 0; i < position.count; i++) {
      // Robot looks along −Z: its left, and the left of who looks at its back, is −X.
      const share = (position.getX(i) - min.x) / (max.x - min.x);
      this.cell[i] = Math.min(BATTERY_CELLS - 1, Math.floor(share * BATTERY_CELLS));
    }
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(position.count * 3), 3));
    this.mesh = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    this.mesh.name = 'battery_cells';
    // Inside the hull's outline, like the eyes: no hull of its own.
    this.mesh.userData[OUTLINE_MARKED] = true;
    this.show(1);
  }

  show(level: number) {
    const lit = litCells(level);
    if (lit === this.lit) return;
    this.lit = lit;
    const color = this.mesh.geometry.getAttribute('color') as BufferAttribute;
    for (let i = 0; i < color.count; i++) {
      const { r, g, b } = this.cell[i]! >= lit ? OUT : lit === 1 ? LAST : LIT;
      color.setXYZ(i, r, g, b);
    }
    color.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
