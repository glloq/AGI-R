import { BufferGeometry, Color, Float32BufferAttribute } from 'three';

export type Vec3 = [number, number, number];
export type RGB = readonly [number, number, number];
export type Axis = 0 | 1 | 2;

const scratch = new Color();

/** Linear working-space colour from an sRGB hex string, optionally darkened or brightened. */
export function rgb(hex: string, factor = 1): RGB {
  scratch.setStyle(hex);
  return [Math.min(1, scratch.r * factor), Math.min(1, scratch.g * factor), Math.min(1, scratch.b * factor)];
}

/** Mix two linear colours. */
export function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Corner index = x + 2y + 4z, faces listed as cyclic quads.
const hexFaces = [[0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6], [0, 1, 3, 2], [4, 5, 7, 6]] as const;

/**
 * Accumulates flat-shaded, non-indexed triangles with per-vertex colours. Every primitive is
 * convex, so faces are oriented automatically away from the primitive centroid: builders never
 * have to reason about winding order.
 */
export class Mesher {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly colors: number[] = [];
  private readonly primitives: [number, number][] = [];

  get triangles() {
    return this.positions.length / 9;
  }

  private triangle(a: Vec3, b: Vec3, c: Vec3, color: RGB, inside: Vec3) {
    let normal = cross(sub(b, a), sub(c, a));
    const length = Math.hypot(...normal);
    if (length < 1e-12) return;
    normal = [normal[0] / length, normal[1] / length, normal[2] / length];
    const centre: Vec3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
    if (dot(normal, sub(centre, inside)) < 0) {
      [b, c] = [c, b];
      normal = [-normal[0], -normal[1], -normal[2]];
    }
    for (const vertex of [a, b, c]) {
      this.positions.push(vertex[0], vertex[1], vertex[2]);
      this.normals.push(normal[0], normal[1], normal[2]);
      this.colors.push(color[0], color[1], color[2]);
    }
  }

  /** Convex hexahedron from eight corners ordered by index x + 2y + 4z. */
  hexahedron(corners: readonly Vec3[], color: RGB) {
    const start = this.positions.length;
    const inside = corners.reduce<Vec3>((sum, p) => [sum[0] + p[0] / 8, sum[1] + p[1] / 8, sum[2] + p[2] / 8], [0, 0, 0]);
    for (const [a, b, c, d] of hexFaces) {
      this.triangle(corners[a]!, corners[b]!, corners[c]!, color, inside);
      this.triangle(corners[a]!, corners[c]!, corners[d]!, color, inside);
    }
    this.primitives.push([start, this.positions.length]);
  }

  /** Flat coloured detail, facing one axis. Open surfaces never act as occluding solids. */
  panel(center: Vec3, size: Vec3, axis: Axis, positive: boolean, color: RGB) {
    const start = this.positions.length;
    const u = ((axis + 1) % 3) as Axis;
    const v = ((axis + 2) % 3) as Axis;
    const corners: Vec3[] = [];
    for (const [du, dv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const p: Vec3 = [...center];
      p[u] += du * size[u] / 2;
      p[v] += dv * size[v] / 2;
      corners.push(p);
    }
    const inside: Vec3 = [...center];
    inside[axis] += positive ? -0.001 : 0.001;
    this.triangle(corners[0]!, corners[1]!, corners[2]!, color, inside);
    this.triangle(corners[0]!, corners[2]!, corners[3]!, color, inside);
    this.primitives.push([start, this.positions.length]);
  }

  /** Axis-aligned box. */
  box(center: Vec3, size: Vec3, color: RGB) {
    this.frustum(center, size, [size[0], size[2]], color);
  }

  /** Box tapering along Y: `size` gives the bottom footprint and height, `top` the top footprint. */
  frustum(center: Vec3, size: Vec3, top: [number, number], color: RGB, topOffset: [number, number] = [0, 0]) {
    const corners: Vec3[] = [];
    for (let index = 0; index < 8; index++) {
      const high = (index & 2) !== 0;
      const width = high ? top[0] : size[0];
      const depth = high ? top[1] : size[2];
      corners.push([
        center[0] + (index & 1 ? 0.5 : -0.5) * width + (high ? topOffset[0] : 0),
        center[1] + (high ? 0.5 : -0.5) * size[1],
        center[2] + (index & 4 ? 0.5 : -0.5) * depth + (high ? topOffset[1] : 0),
      ]);
    }
    this.hexahedron(corners, color);
  }

  /** Box with arbitrary orthonormal axes u, v, w and half extents. */
  orientedBox(center: Vec3, axes: readonly [Vec3, Vec3, Vec3], half: Vec3, color: RGB) {
    const corners: Vec3[] = [];
    for (let index = 0; index < 8; index++) {
      const s = [index & 1 ? 1 : -1, index & 2 ? 1 : -1, index & 4 ? 1 : -1];
      corners.push([0, 1, 2].map(k =>
        center[k]! + axes[0][k]! * half[0] * s[0]! + axes[1][k]! * half[1] * s[1]! + axes[2][k]! * half[2] * s[2]!) as Vec3);
    }
    this.hexahedron(corners, color);
  }

  /**
   * Regular n-gon prism (cylinder) or truncated cone along `axis`. `start` and `end` are the
   * signed positions of the caps along the axis, `center` the position of the axis line.
   */
  prism(center: Vec3, axis: Axis, start: number, end: number, radius: number, segments: number, color: RGB,
    radiusEnd = radius, phase = Math.PI / segments) {
    const first = this.positions.length;
    const u = ((axis + 1) % 3) as Axis;
    const v = ((axis + 2) % 3) as Axis;
    const ring = (along: number, r: number) => Array.from({ length: segments }, (_, i) => {
      const angle = phase + i * 2 * Math.PI / segments;
      const point: Vec3 = [...center];
      point[axis] = along;
      point[u] += Math.cos(angle) * r;
      point[v] += Math.sin(angle) * r;
      return point;
    });
    const a = ring(start, radius);
    const b = ring(end, radiusEnd);
    const inside: Vec3 = [...center];
    inside[axis] = (start + end) / 2;
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % segments;
      if (radius > 0 || radiusEnd > 0) {
        this.triangle(a[i]!, a[j]!, b[j]!, color, inside);
        this.triangle(a[i]!, b[j]!, b[i]!, color, inside);
      }
    }
    for (let i = 1; i < segments - 1; i++) {
      if (radius > 0) this.triangle(a[0]!, a[i]!, a[i + 1]!, color, inside);
      if (radiusEnd > 0) this.triangle(b[0]!, b[i]!, b[i + 1]!, color, inside);
    }
    this.primitives.push([first, this.positions.length]);
  }

  /**
   * Remove triangles wholly covered by another closed convex primitive in this material.
   * Coplanar outward-facing surfaces are deliberately retained (colour/marking may differ).
   * Never compare body and indicator geometry; each Mesher owns one material.
   * Run once, after construction. Partial coverage is not clipped.
   */
  removeHiddenFaces() {
    if (this.primitives.length < 2) return 0;
    const eps = 1e-8;
    const solids = this.primitives.map(([start, end]) => {
      const planes: { n: Vec3; d: number }[] = [];
      const min: Vec3 = [Infinity, Infinity, Infinity];
      const max: Vec3 = [-Infinity, -Infinity, -Infinity];
      const center: Vec3 = [0, 0, 0];
      const count = (end - start) / 3;
      for (let j = start; j < end; j += 3) {
        for (let axis = 0; axis < 3; axis++) {
          const p = this.positions[j + axis]!;
          min[axis] = Math.min(min[axis]!, p);
          max[axis] = Math.max(max[axis]!, p);
          center[axis] = center[axis]! + p / count;
        }
      }
      for (let j = start; j < end; j += 9) {
        const n = this.normals.slice(j, j + 3) as Vec3;
        const d = dot(n, this.positions.slice(j, j + 3) as Vec3);
        if (!planes.some(p => Math.abs(p.d - d) < eps && dot(p.n, n) > 1 - eps)) planes.push({ n, d });
      }
      const valid = planes.length >= 4 && min.every((v, i) => max[i]! - v > eps)
        && planes.every(p => dot(p.n, center) < p.d - eps)
        // Reject non-convex or malformed primitives rather than assuming a solid.
        && planes.every(p => {
          for (let j = start; j < end; j += 3) {
            if (dot(p.n, this.positions.slice(j, j + 3) as Vec3) > p.d + eps) return false;
          }
          return true;
        });
      return { start, end, planes, min, max, valid };
    });
    let write = 0;
    for (const from of solids) for (let j = from.start; j < from.end; j += 9) {
      const vertices = [0, 3, 6].map(offset => this.positions.slice(j + offset, j + offset + 3) as Vec3);
      const n = this.normals.slice(j, j + 3) as Vec3;
      const hidden = solids.some(to => to !== from && to.valid
        && vertices.every(p => p.every((v, i) => v >= to.min[i]! - eps && v <= to.max[i]! + eps))
        && to.planes.every(p => vertices.every(v => {
          const gap = p.d - dot(p.n, v);
          return gap >= -eps && (gap > eps || dot(p.n, n) <= eps);
        })));
      if (hidden) continue;
      for (let i = 0; i < 9; i++) {
        this.positions[write + i] = this.positions[j + i]!;
        this.normals[write + i] = this.normals[j + i]!;
        this.colors[write + i] = this.colors[j + i]!;
      }
      write += 9;
    }
    const removed = (this.positions.length - write) / 9;
    this.positions.length = this.normals.length = this.colors.length = write;
    this.primitives.length = 0;
    return removed;
  }

  geometry(withColor = true, indexed = false) {
    if (!this.positions.length) return undefined;
    const geometry = new BufferGeometry();
    // Share vertices only when all rendered attributes are identical in Float32 precision.
    // Flat normals and colour boundaries remain intact.
    if (indexed) {
      const positions: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = [];
      const known = new Map<string, number>();
      for (let i = 0; i < this.positions.length; i += 3) {
        const p = this.positions.slice(i, i + 3), n = this.normals.slice(i, i + 3);
        const c = withColor ? this.colors.slice(i, i + 3) : [];
        const key = [...p, ...n, ...c].map(Math.fround).join(',');
        let index = known.get(key);
        if (index === undefined) {
          index = positions.length / 3;
          known.set(key, index);
          positions.push(...p); normals.push(...n); colors.push(...c);
        }
        indices.push(index);
      }
      geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
      if (withColor) geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
      geometry.setIndex(indices);
    } else {
      geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
      geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
      if (withColor) geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    }
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}
