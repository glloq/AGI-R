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

const same = (a: readonly number[], b: readonly number[]) => {
  for (let k = 0; k < 16; k++) if (a[k] !== b[k]) return false;
  return true;
};

/** Adds a range to what is sent to the graphics card, once: a picture not drawn leaves its ranges waiting. */
function sendRange(attribute: BufferAttribute, start: number, end: number) {
  const { updateRanges } = attribute;
  if (updateRanges.some(range => range.start <= start && range.start + range.count >= end)) return;
  const last = updateRanges.at(-1);
  // Parts that follow each other go in one piece.
  if (last && last.start + last.count === start) last.count += end - start;
  else attribute.addUpdateRange(start, end - start);
}

/**
 * Writes the vectors `start` to `end` of `from` turned by `m`, scaled to `length`: the directions of
 * a part (`from` and `to` in one array type each, for the engine compiles this loop per caller).
 */
function turnNormals(from: Float32Array, to: Float32Array, start: number, end: number, m: readonly number[]) {
  const a = m[0]!, b = m[1]!, c = m[2]!, d = m[4]!, e = m[5]!, f = m[6]!, g = m[8]!, h = m[9]!, i = m[10]!;
  for (let k = start; k < end; k += 3) {
    const x = from[k]!, y = from[k + 1]!, z = from[k + 2]!;
    const nx = a * x + d * y + g * z, ny = b * x + e * y + h * z, nz = c * x + f * y + i * z;
    const scale = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    to[k] = nx * scale; to[k + 1] = ny * scale; to[k + 2] = nz * scale;
  }
}

/** The same for the outline's directions, kept as signed bytes. */
function turnHull(from: Int8Array, to: Int8Array, start: number, end: number, m: readonly number[]) {
  const a = m[0]!, b = m[1]!, c = m[2]!, d = m[4]!, e = m[5]!, f = m[6]!, g = m[8]!, h = m[9]!, i = m[10]!;
  for (let k = start; k < end; k += 3) {
    const x = from[k]!, y = from[k + 1]!, z = from[k + 2]!;
    const nx = a * x + d * y + g * z, ny = b * x + e * y + h * z, nz = c * x + f * y + i * z;
    const scale = 127 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    to[k] = Math.round(nx * scale); to[k + 1] = Math.round(ny * scale); to[k + 2] = Math.round(nz * scale);
  }
}

function placePoints(from: Float32Array, to: Float32Array, start: number, end: number, m: readonly number[]) {
  const a = m[0]!, b = m[1]!, c = m[2]!, d = m[4]!, e = m[5]!, f = m[6]!, g = m[8]!, h = m[9]!, i = m[10]!, u = m[12]!, v = m[13]!, w = m[14]!;
  for (let k = start; k < end; k += 3) {
    const x = from[k]!, y = from[k + 1]!, z = from[k + 2]!;
    to[k] = a * x + d * y + g * z + u; to[k + 1] = b * x + e * y + h * z + v; to[k + 2] = c * x + f * y + i * z + w;
  }
}

export class PosedParts {
  readonly geometry;
  private readonly ranges: number[] = [];
  private readonly rest: { positions: Float32Array; normals: Float32Array };
  private hull: Int8Array | undefined;
  /** Where each part was put last: a part that did not move is neither written nor sent again. */
  private readonly drawn: (number[] | undefined)[];

  /** `frames`: one per part, in the frame of the object; at their rest pose now, moved by the caller before {@link draw}. */
  constructor(parts: readonly Mesher[], private readonly frames: readonly Matrix4[], height: number) {
    // Shaded once in the rest pose, like the still model; the colours stay with their part.
    const posed = new Mesher();
    parts.forEach((part, index) => bake(posed, part, frames[index]!));
    shadeRelief(posed, height);
    this.rest = { positions: new Float32Array(parts.flatMap(part => part.positions)), normals: new Float32Array(parts.flatMap(part => part.normals)) };
    this.drawn = parts.map(() => undefined);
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
    if (outline && !this.hull) {
      this.hull = this.unposed(outline);
      outline.setUsage(DynamicDrawUsage);
      this.drawn.fill(undefined);
    }
  }

  /** Puts every vertex where its part is: the parts that moved, and no others. */
  draw() {
    const positions = this.geometry.getAttribute('position') as BufferAttribute;
    const normals = this.geometry.getAttribute('normal') as BufferAttribute;
    const outline = this.hull && this.geometry.getAttribute('agiOutline') as BufferAttribute | undefined;
    const written = outline ? [positions, normals, outline] : [positions, normals];
    let start = 0;
    for (let index = 0; index < this.ranges.length; index++) {
      const end = this.ranges[index]!, { elements } = this.frames[index]!, last = this.drawn[index];
      if (end > start && !(last && same(last, elements))) {
        placePoints(this.rest.positions, positions.array as Float32Array, start, end, elements);
        turnNormals(this.rest.normals, normals.array as Float32Array, start, end, elements);
        if (outline) turnHull(this.hull!, outline.array as Int8Array, start, end, elements);
        this.drawn[index] = elements.slice();
        for (const attribute of written) {
          sendRange(attribute, start, end);
          attribute.needsUpdate = true;
        }
      }
      start = end;
    }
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
