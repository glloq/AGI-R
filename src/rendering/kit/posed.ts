import { DynamicDrawUsage, Matrix4, Vector3, type BufferAttribute } from 'three';
import { Mesher } from './mesher';
import { shadeRelief } from './relief';

/*
 * One geometry whose parts move: each part is modelled in the frame of its own joint, and every
 * vertex is put where its part is by the processor. A robot (lot 34) or a machine (lot 37) stays one
 * draw call, two with its outline, whatever the number of its parts.
 */

const point = new Vector3();

/** Bakes a part placed by `frame` into `target`. */
export function bake(target: Mesher, part: Mesher, frame: Matrix4) {
  const offset = target.triangles;
  for (let i = 0; i < part.positions.length; i += 3) {
    target.positions.push(...point.fromArray(part.positions, i).applyMatrix4(frame).toArray());
    target.normals.push(...point.fromArray(part.normals, i).transformDirection(frame).toArray());
  }
  target.colors.push(...part.colors);
  for (const prim of part.prims) target.prims.push({ start: prim.start + offset, end: prim.end + offset, solid: prim.solid });
}

export class PosedParts {
  readonly geometry;
  private readonly ranges: number[] = [];
  private readonly rest: { positions: Float32Array; normals: Float32Array };
  private hull: Int8Array | undefined;

  /** `frames`: one per part, in the frame of the object; at their rest pose now, moved by the caller before {@link draw}. */
  constructor(parts: readonly Mesher[], private readonly frames: readonly Matrix4[], height: number) {
    // Shaded once in the rest pose, like the still model; the colours stay with their part.
    const posed = new Mesher();
    parts.forEach((part, index) => bake(posed, part, frames[index]!));
    shadeRelief(posed, height);
    this.rest = { positions: new Float32Array(parts.flatMap(part => part.positions)), normals: new Float32Array(parts.flatMap(part => part.normals)) };
    for (const part of parts) this.ranges.push((this.ranges.at(-1) ?? 0) + part.positions.length);
    this.geometry = posed.geometry()!;
    // What moves stays inside this sphere: never measured again.
    this.geometry.boundingSphere!.radius *= 1.3;
    for (const name of ['position', 'normal']) (this.geometry.getAttribute(name) as BufferAttribute).setUsage(DynamicDrawUsage);
  }

  /**
   * The outline's own direction per vertex (rendering/outline.ts), given after the geometry was made:
   * read before the frames move, while they still are those it was measured on.
   */
  settle() {
    const outline = this.geometry.getAttribute('agiOutline') as BufferAttribute | undefined;
    if (outline && !this.hull) this.hull = this.unposed(outline);
  }

  /** Puts every vertex where its part is. */
  draw() {
    const positions = this.geometry.getAttribute('position') as BufferAttribute;
    const normals = this.geometry.getAttribute('normal') as BufferAttribute;
    const outline = this.hull && this.geometry.getAttribute('agiOutline') as BufferAttribute | undefined;
    let vertex = 0;
    this.ranges.forEach((end, index) => {
      const frame = this.frames[index]!;
      for (; vertex * 3 < end; vertex++) {
        point.fromArray(this.rest.positions, vertex * 3).applyMatrix4(frame).toArray(positions.array, vertex * 3);
        point.fromArray(this.rest.normals, vertex * 3).transformDirection(frame).toArray(normals.array, vertex * 3);
        if (!outline) continue;
        point.fromArray(this.hull!, vertex * 3);
        if (point.lengthSq() > 0) point.transformDirection(frame).multiplyScalar(127).round();
        point.toArray(outline.array, vertex * 3);
      }
    });
    positions.needsUpdate = normals.needsUpdate = true;
    if (outline) outline.needsUpdate = true;
  }

  /** The outline's directions brought back in the frame of each part (they were measured on the pose drawn last). */
  private unposed(outline: BufferAttribute) {
    const out = new Int8Array(outline.array.length);
    let vertex = 0;
    this.ranges.forEach((end, index) => {
      const back = this.frames[index]!.clone().invert();
      for (; vertex * 3 < end; vertex++) {
        point.fromArray(outline.array, vertex * 3);
        if (point.lengthSq() > 0) point.transformDirection(back).multiplyScalar(127).round();
        point.toArray(out, vertex * 3);
      }
    });
    return out;
  }
}
