import { dot, edgeFaces, edgeKey, faceNormal, makeMesh, type EditableMesh, type MeshFace } from './mesh';
import { mergeByDistance } from './operations';

/**
 * Editable meshes from triangle soups (docs/53 § 7.1, « Kit AGI-R » and GLB import): the kit's
 * mesher and GLTFLoader give unindexed or indexed triangles; here they are welded, then pairs of
 * coplanar triangles of one colour become quads again, so the author edits faces rather than
 * triangles.
 */
export interface Soup {
  /** Positions, flat xyz. */
  readonly positions: ArrayLike<number>;
  /** Triangle indices; without them, positions are taken three by three. */
  readonly indices?: ArrayLike<number>;
  /** Linear RGB per vertex (kit, glTF COLOR_0). */
  readonly colors?: ArrayLike<number>;
  /** Colour components per vertex in `colors` (3 or 4). */
  readonly colorSize?: number;
  /** UV per vertex. */
  readonly uvs?: ArrayLike<number>;
  /** Normals of the file: a triangle they round is smooth. */
  readonly normals?: ArrayLike<number>;
  /** Mark per vertex: points of different marks are never welded (skeleton weights). */
  readonly apart?: ArrayLike<number>;
  readonly material?: number;
  /** sRGB colour when the soup has no vertex colours. */
  readonly color?: number;
}

const toSrgb = (value: number) => {
  const c = Math.min(1, Math.max(0, value));
  return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
};

/** Linear [r, g, b] to sRGB 0xRRGGBB. */
export function srgbColor(r: number, g: number, b: number) {
  return (toSrgb(r) << 16) | (toSrgb(g) << 8) | toSrgb(b);
}

/**
 * One editable mesh from soups: triangles welded within `weld` metres, each triangle coloured
 * by its first corner (the kit colours whole primitives), UVs kept per corner.
 */
export function fromSoups(soups: readonly Soup[], weld = 1e-5): EditableMesh {
  const positions: number[] = [];
  const faces: MeshFace[] = [];
  const apart: number[] = [];
  for (const soup of soups) {
    const base = positions.length / 3;
    for (let i = 0; i < soup.positions.length; i++) positions.push(soup.positions[i]!);
    if (soups.some(other => other.apart)) for (let i = 0; i < soup.positions.length / 3; i++) apart.push(soup.apart?.[i] ?? -1);
    const count = soup.indices ? soup.indices.length : soup.positions.length / 3;
    const size = soup.colorSize ?? 3;
    for (let t = 0; t + 2 < count; t += 3) {
      const corner = [0, 1, 2].map(k => (soup.indices ? soup.indices[t + k]! : t + k));
      const colors = soup.colors ? corner.map(v => srgbColor(soup.colors![v * size]!, soup.colors![v * size + 1]!, soup.colors![v * size + 2]!)) : undefined;
      const uvs = soup.uvs ? corner.flatMap(v => [soup.uvs![v * 2]!, soup.uvs![v * 2 + 1]!]) : undefined;
      const color = colors ? colors[0]! : soup.color;
      faces.push({
        id: faces.length, verts: corner.map(v => base + v), material: soup.material ?? 0,
        ...(color === undefined ? {} : { color }),
        ...(colors && colors.some(value => value !== colors[0]) ? { corners: colors } : {}),
        ...(uvs ? { uvs } : {}),
        ...(soup.normals && rounded(soup.positions, soup.normals, corner) ? { smooth: true as const } : {}),
      });
    }
  }
  const welded = mergeByDistance({ positions, faces, nextFace: faces.length }, weld, undefined, apart.length ? apart : undefined).mesh;
  return quadify(welded);
}

/** Whether a triangle's normals leave its plane (by more than about 2°): it was shaded smooth. */
function rounded(positions: ArrayLike<number>, normals: ArrayLike<number>, corner: readonly number[]) {
  const at = (v: number) => [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!] as const;
  const [a, b, c] = [at(corner[0]!), at(corner[1]!), at(corner[2]!)];
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
  const length = Math.hypot(...n);
  if (!length) return false;
  return corner.some(k => (n[0] * normals[k * 3]! + n[1] * normals[k * 3 + 1]! + n[2] * normals[k * 3 + 2]!) / length < 0.9994);
}

function sameAttributes(a: MeshFace, b: MeshFace) {
  return a.material === b.material && a.color === b.color && !a.corners && !b.corners && !a.uvs === !b.uvs && Boolean(a.smooth) === Boolean(b.smooth);
}

/**
 * Joins pairs of adjacent coplanar triangles of the same colour and material into convex quads,
 * in face order (deterministic). Triangles with corner colours are left as they are; triangles with
 * UVs are joined when the image lies on both as on one flat piece.
 */
export function quadify(mesh: EditableMesh): EditableMesh {
  const edges = edgeFaces(mesh);
  const used = new Uint8Array(mesh.faces.length);
  const out: MeshFace[] = [];
  const normals = mesh.faces.map(face => faceNormal(mesh, face));
  for (let i = 0; i < mesh.faces.length; i++) {
    if (used[i]) continue;
    const face = mesh.faces[i]!;
    used[i] = 1;
    if (face.verts.length !== 3) { out.push(face); continue; }
    let joined: MeshFace | undefined;
    for (let k = 0; k < 3 && !joined; k++) {
      const a = face.verts[k]!;
      const b = face.verts[(k + 1) % 3]!;
      const around = edges.get(edgeKey(a, b))!;
      if (around.length !== 2) continue;
      const j = around[0] === i ? around[1]! : around[0]!;
      const other = mesh.faces[j]!;
      if (used[j] || other.verts.length !== 3 || !sameAttributes(face, other) || dot(normals[i]!, normals[j]!) < 0.99999) continue;
      const apex = other.verts.find(v => v !== a && v !== b);
      const c = face.verts[(k + 2) % 3]!;
      if (apex === undefined || !other.verts.some((v, q) => v === b && other.verts[(q + 1) % 3] === a)) continue;
      const uvs = face.uvs && quadUvs(mesh, face, other, k, apex);
      if (face.uvs && !uvs) continue;
      const quad = { ...face, verts: [c, a, apex, b], ...(uvs ? { uvs } : {}) };
      if (!convex(mesh, quad)) continue;
      used[j] = 1;
      joined = quad;
    }
    out.push(joined ?? face);
  }
  return { positions: mesh.positions, faces: out.map((face, id) => ({ ...face, id })), nextFace: out.length };
}

/** UVs of the quad (c, a, apex, b) of two triangles, or nothing when the image bends or jumps between them. */
function quadUvs(mesh: EditableMesh, face: MeshFace, other: MeshFace, k: number, apex: number) {
  const uv = (of: MeshFace, corner: number) => [of.uvs![corner * 2]!, of.uvs![corner * 2 + 1]!] as const;
  const [a, b, c] = [uv(face, k), uv(face, (k + 1) % 3), uv(face, (k + 2) % 3)];
  const near = (p: readonly number[], q: readonly number[]) => Math.abs(p[0]! - q[0]!) < 1e-4 && Math.abs(p[1]! - q[1]!) < 1e-4;
  const of = (v: number) => uv(other, other.verts.indexOf(v));
  if (!near(a, of(face.verts[k]!)) || !near(b, of(face.verts[(k + 1) % 3]!))) return undefined;
  // Where the first triangle's image would put the apex: apex = a + s·(b − a) + t·(c − a).
  const from = (v: number) => [0, 1, 2].map(axis => mesh.positions[v * 3 + axis]! - mesh.positions[face.verts[k]! * 3 + axis]!);
  const [p, q, r] = [from(face.verts[(k + 1) % 3]!), from(face.verts[(k + 2) % 3]!), from(apex)];
  const by = (m: readonly number[], n: readonly number[]) => m[0]! * n[0]! + m[1]! * n[1]! + m[2]! * n[2]!;
  const det = by(p, p) * by(q, q) - by(p, q) ** 2;
  if (det < 1e-18) return undefined;
  const s = (by(r, p) * by(q, q) - by(r, q) * by(p, q)) / det;
  const t = (by(r, q) * by(p, p) - by(r, p) * by(p, q)) / det;
  const d = of(apex);
  if ([0, 1].some(i => Math.abs(a[i]! + s * (b[i]! - a[i]!) + t * (c[i]! - a[i]!) - d[i]!) > 1e-3)) return undefined;
  return [...c, ...a, ...d, ...b];
}

function convex(mesh: EditableMesh, face: MeshFace) {
  const n = faceNormal(mesh, face);
  const p = (v: number) => [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!] as const;
  for (let i = 0; i < face.verts.length; i++) {
    const a = p(face.verts[i]!);
    const b = p(face.verts[(i + 1) % face.verts.length]!);
    const c = p(face.verts[(i + 2) % face.verts.length]!);
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const e2 = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
    const cr = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
    if (cr[0]! * n[0] + cr[1]! * n[1] + cr[2]! * n[2] <= 1e-12) return false;
  }
  return true;
}

export { makeMesh };
