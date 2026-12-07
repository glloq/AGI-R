import { cross, dot, EPSILON, length, sub, vertex, type EditableMesh, type MeshFace, type Vec3 } from './mesh';
import { triangulateFace } from './triangulate';

/**
 * Booleans of the Meshs atelier (docs/53 § 7.3 septies): union, difference and intersection of two
 * closed meshes given in the same space. Pure, no three.js.
 *
 * Method: the classic BSP-tree CSG (polygons split by the planes of the other solid, those inside
 * or outside it kept). Then the pieces become a mesh again: vertices welded (0,01 mm), T-junctions
 * repaired (a vertex lying on the edge of a neighbouring face is inserted in that edge), so that two
 * closed meshes give a closed mesh the diagnostics accept, ready for the other tools.
 *
 * What a face keeps: its material, colour, smoothing, and its corner colours and UVs, interpolated
 * along the cuts (a corner colour is the nearer end's, never a blend: colours stay those of the
 * palette). Face ids: the faces of `a` that come out whole keep theirs; every other face is new.
 */
export type BooleanOperation = 'union' | 'difference' | 'intersection';

/** Faces the two inputs may have together: past it the recursion and the cost are not bounded. */
export const BOOLEAN_FACE_LIMIT = 4000;
/** Distance to a plane under which a point lies on it (metres). */
const PLANE_EPSILON = 1e-5;
/**
 * Polygons a BSP may hold, splits included: past it the input is refused with a message. A convex
 * solid's tree is a chain as long as its face count, so the walk is a loop, never a recursion.
 */
const MAX_TREE_POLYGONS = 60_000;
/** Positions closer than this are one vertex after the operation (metres). */
const WELD = 1e-5;
/** A vertex this close to a face edge lies on it (T-junction repair). */
const ON_EDGE = 4 * WELD;

interface Corner {
  readonly p: Vec3;
  readonly corner?: number;
  readonly uv?: readonly [number, number];
}

interface Source {
  readonly mesh: 'a' | 'b';
  readonly face: MeshFace;
  /** The polygon is the whole source face (not cut): its id and attributes can be kept as they are. */
}

interface Polygon {
  readonly corners: readonly Corner[];
  readonly normal: Vec3;
  readonly w: number;
  readonly source: Source;
  readonly whole: boolean;
  /** The polygon this one is a piece of, while a clip runs (see `clip`). */
  readonly parent?: Polygon;
}

interface Plane { readonly normal: Vec3; readonly w: number }

function planeOf(points: readonly Vec3[]): Plane | undefined {
  // Newell's normal: robust for any simple polygon.
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i]!;
    const q = points[(i + 1) % points.length]!;
    x += (p[1] - q[1]) * (p[2] + q[2]);
    y += (p[2] - q[2]) * (p[0] + q[0]);
    z += (p[0] - q[0]) * (p[1] + q[1]);
  }
  const l = Math.hypot(x, y, z);
  if (l < EPSILON) return undefined;
  const normal: Vec3 = [x / l, y / l, z / l];
  let w = 0;
  for (const p of points) w += dot(normal, p);
  return { normal, w: w / points.length };
}

function flipped(polygon: Polygon): Polygon {
  return { source: polygon.source, whole: polygon.whole, corners: [...polygon.corners].reverse(), normal: [-polygon.normal[0], -polygon.normal[1], -polygon.normal[2]], w: -polygon.w };
}

function lerpCorner(a: Corner, b: Corner, t: number): Corner {
  const p: Vec3 = [a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t, a.p[2] + (b.p[2] - a.p[2]) * t];
  const corner = t < 0.5 ? a.corner : b.corner;
  const uv = a.uv && b.uv ? [a.uv[0] + (b.uv[0] - a.uv[0]) * t, a.uv[1] + (b.uv[1] - a.uv[1]) * t] as const : undefined;
  return { p, ...(corner === undefined ? {} : { corner }), ...(uv ? { uv } : {}) };
}

/** The pieces a split polygon was cut into (to put it back whole when they all survive). */
const piecesOf = new WeakMap<Polygon, readonly Polygon[]>();

function piece(polygon: Polygon, corners: Corner[], pieces: Polygon[]): Polygon {
  const made: Polygon = { corners, normal: polygon.normal, w: polygon.w, source: polygon.source, whole: false, parent: polygon };
  pieces.push(made);
  return made;
}

const COPLANAR = 0;
const FRONT = 1;
const BACK = 2;
const SPANNING = 3;

/** Splits `polygon` by `plane` into the four lists (csg.js, Evan Wallace, MIT licence, rewritten). */
function split(plane: Plane, polygon: Polygon, coplanarFront: Polygon[], coplanarBack: Polygon[], front: Polygon[], back: Polygon[]) {
  const [nx, ny, nz] = plane.normal;
  const corners = polygon.corners;
  let kind = 0;
  for (const { p } of corners) {
    const t = nx * p[0] + ny * p[1] + nz * p[2] - plane.w;
    kind |= t < -PLANE_EPSILON ? BACK : t > PLANE_EPSILON ? FRONT : COPLANAR;
  }
  // The usual case first, without a list of sides: the polygon is on one side.
  if (kind !== SPANNING) {
    if (kind === FRONT) front.push(polygon);
    else if (kind === BACK) back.push(polygon);
    else (dot(plane.normal, polygon.normal) > 0 ? coplanarFront : coplanarBack).push(polygon);
    return;
  }
  const types = corners.map(({ p }) => {
    const t = nx * p[0] + ny * p[1] + nz * p[2] - plane.w;
    return t < -PLANE_EPSILON ? BACK : t > PLANE_EPSILON ? FRONT : COPLANAR;
  });
  const f: Corner[] = [];
  const b: Corner[] = [];
  const n = corners.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ti = types[i]!;
    const tj = types[j]!;
    const vi = corners[i]!;
    const vj = corners[j]!;
    if (ti !== BACK) f.push(vi);
    if (ti !== FRONT) b.push(vi);
    if ((ti | tj) === SPANNING) {
      const t = (plane.w - dot(plane.normal, vi.p)) / dot(plane.normal, sub(vj.p, vi.p));
      const v = lerpCorner(vi, vj, t);
      f.push(v);
      b.push(v);
    }
  }
  const pieces: Polygon[] = [];
  if (f.length >= 3) front.push(piece(polygon, f, pieces));
  if (b.length >= 3) back.push(piece(polygon, b, pieces));
  if (pieces.length) piecesOf.set(polygon, pieces);
}

type Box = readonly [Vec3, Vec3];

function boxOf(polygons: readonly Polygon[]): Box {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const polygon of polygons) for (const { p } of polygon.corners) for (let axis = 0; axis < 3; axis++) {
    min[axis] = Math.min(min[axis]!, p[axis]!);
    max[axis] = Math.max(max[axis]!, p[axis]!);
  }
  return [min, max];
}

/** The polygons whose box meets `box` (with a margin), and the others. */
function partition(polygons: readonly Polygon[], box: Box): [Polygon[], Polygon[]] {
  const near: Polygon[] = [];
  const far: Polygon[] = [];
  for (const polygon of polygons) {
    const [min, max] = boxOf([polygon]);
    const meets = [0, 1, 2].every(axis => max[axis]! >= box[0][axis]! - PLANE_EPSILON && min[axis]! <= box[1][axis]! + PLANE_EPSILON);
    (meets ? near : far).push(polygon);
  }
  return [near, far];
}

/** A BSP node: the plane of its first polygon, the polygons on it, the solid in front and behind. */
class Node {
  plane: Plane | undefined;
  front: Node | undefined;
  back: Node | undefined;
  polygons: Polygon[] = [];

  constructor(polygons?: readonly Polygon[]) {
    if (polygons) this.build(polygons);
  }

  /** The same tree for the solid turned inside out. */
  invert() {
    const stack: Node[] = [this];
    for (let node = stack.pop(); node; node = stack.pop()) {
      node.polygons = node.polygons.map(flipped);
      if (node.plane) node.plane = { normal: [-node.plane.normal[0], -node.plane.normal[1], -node.plane.normal[2]], w: -node.plane.w };
      [node.front, node.back] = [node.back, node.front];
      if (node.front) stack.push(node.front);
      if (node.back) stack.push(node.back);
    }
  }

  /** The parts of `polygons` outside this solid, in the order of the recursive csg.js walk. */
  clipPolygons(polygons: readonly Polygon[]): Polygon[] {
    const out: Polygon[] = [];
    // A task clips a list by a node, or (no node) keeps the list as it is.
    const tasks: { node: Node | undefined; polygons: readonly Polygon[] }[] = [{ node: this, polygons }];
    for (let task = tasks.pop(); task; task = tasks.pop()) {
      const node = task.node;
      if (!node?.plane) {
        out.push(...task.polygons);
        continue;
      }
      const front: Polygon[] = [];
      const back: Polygon[] = [];
      for (const polygon of task.polygons) split(node.plane, polygon, front, back, front, back);
      // Last pushed, first done: front before back. Behind a leaf plane is inside: dropped.
      if (back.length && node.back) tasks.push({ node: node.back, polygons: back });
      if (front.length) tasks.push({ node: node.front, polygons: front });
    }
    return out;
  }

  build(polygons: readonly Polygon[]) {
    let held = polygons.length;
    const tasks: { node: Node; polygons: readonly Polygon[] }[] = [{ node: this, polygons }];
    for (let task = tasks.pop(); task; task = tasks.pop()) {
      const { node } = task;
      if (!task.polygons.length) continue;
      node.plane ??= { normal: task.polygons[0]!.normal, w: task.polygons[0]!.w };
      const front: Polygon[] = [];
      const back: Polygon[] = [];
      const before = node.polygons.length;
      for (const polygon of task.polygons) split(node.plane, polygon, node.polygons, node.polygons, front, back);
      // Only the splits add polygons: each piece beyond the first.
      held += node.polygons.length - before + front.length + back.length - task.polygons.length;
      if (held > MAX_TREE_POLYGONS) throw new Error('Géométrie trop complexe pour un booléen ici : simplifiez ou nettoyez les meshes (« Nettoyer »).');
      if (back.length) tasks.push({ node: (node.back ??= new Node()), polygons: back });
      if (front.length) tasks.push({ node: (node.front ??= new Node()), polygons: front });
    }
  }
}

/**
 * `tree.clipPolygons(polygons)`, with the polygons cut needlessly put back: when every piece of a
 * split polygon survives, the polygon survives whole (a face of `a` outside `b` keeps its shape and
 * id, and no vertex is left in the middle of a neighbour's edge).
 */
function clip(tree: Node, polygons: readonly Polygon[]): Polygon[] {
  const inputs = new Set(polygons);
  const survivors = tree.clipPolygons(polygons);
  const whole = new Set<Polygon>();
  const seen = new Map<Polygon, number>();
  const queue = [...survivors];
  for (let polygon = queue.pop(); polygon; polygon = queue.pop()) {
    const parent = polygon.parent;
    if (inputs.has(polygon) || !parent) continue;
    const count = (seen.get(parent) ?? 0) + 1;
    seen.set(parent, count);
    if (count === piecesOf.get(parent)?.length) {
      whole.add(parent);
      queue.push(parent);
    }
  }
  const out: Polygon[] = [];
  const emitted = new Set<Polygon>();
  for (const survivor of survivors) {
    let top = survivor;
    while (!inputs.has(top) && top.parent && whole.has(top.parent)) top = top.parent;
    if (emitted.has(top)) continue;
    emitted.add(top);
    // Out of this clip, a polygon has no parent: the next clip starts from it.
    out.push(top.parent ? { corners: top.corners, normal: top.normal, w: top.w, source: top.source, whole: top.whole } : top);
  }
  return out;
}

/**
 * The faces of a mesh as BSP polygons. The BSP needs planar, convex polygons: a face that is
 * not (a quad bent by a move, an L-shaped cap, a knife cut) goes in as its triangles.
 */
function polygonsOf(mesh: EditableMesh, which: 'a' | 'b'): Polygon[] {
  const out: Polygon[] = [];
  for (const face of mesh.faces) {
    const corners = face.verts.map((v, k): Corner => ({
      p: vertex(mesh, v),
      ...(face.corners ? { corner: face.corners[k]! } : {}),
      ...(face.uvs ? { uv: [face.uvs[k * 2]!, face.uvs[k * 2 + 1]!] as const } : {}),
    }));
    const plane = planeOf(corners.map(corner => corner.p));
    if (!plane) continue;
    if (planarConvex(corners, plane)) {
      out.push({ corners, normal: plane.normal, w: plane.w, source: { mesh: which, face }, whole: true });
      continue;
    }
    const triangles = triangulateFace(mesh, face.verts);
    for (let t = 0; t < triangles.length; t += 3) {
      const piece = [corners[triangles[t]!]!, corners[triangles[t + 1]!]!, corners[triangles[t + 2]!]!];
      const own = planeOf(piece.map(corner => corner.p));
      if (own) out.push({ corners: piece, normal: own.normal, w: own.w, source: { mesh: which, face }, whole: false });
    }
  }
  return out;
}

/** Every corner on the plane, and every turn the same way round its normal. */
function planarConvex(corners: readonly Corner[], plane: Plane) {
  if (corners.some(corner => Math.abs(dot(plane.normal, corner.p) - plane.w) > PLANE_EPSILON)) return false;
  const n = corners.length;
  if (n === 3) return true;
  for (let i = 0; i < n; i++) {
    const a = corners[i]!.p;
    const b = corners[(i + 1) % n]!.p;
    const c = corners[(i + 2) % n]!.p;
    if (dot(cross(sub(b, a), sub(c, b)), plane.normal) < -EPSILON) return false;
  }
  return true;
}

export interface BooleanResult {
  readonly mesh: EditableMesh;
  /** Faces of the result (new ones and those of `a` kept whole). */
  readonly faces: number;
  /** Faces of `a` cut or removed, and faces taken from `b`. */
  readonly cut: number;
  readonly fromB: number;
}

/**
 * `a` combined with `b` (both closed, in the same space). Throws, with a message for the author,
 * when an input is open or too large, or when nothing is left (an empty intersection, `a` inside `b`).
 */
export function booleanMeshes(a: EditableMesh, b: EditableMesh, operation: BooleanOperation): BooleanResult {
  if (a.faces.length + b.faces.length > BOOLEAN_FACE_LIMIT) throw new Error(`Trop de faces pour un booléen (${a.faces.length + b.faces.length} ; ${BOOLEAN_FACE_LIMIT} au plus).`);
  if (!a.faces.length || !b.faces.length) throw new Error('Un booléen demande deux meshes qui ont des faces.');
  const polysA = polygonsOf(a, 'a');
  const polysB = polygonsOf(b, 'b');
  // A polygon whose box misses the other solid's box is outside it: kept whole or dropped as it
  // is, never split by planes that do not concern it (its id and shape stay).
  const boxA = boxOf(polysA);
  const boxB = boxOf(polysB);
  const [nearA, farA] = partition(polysA, boxB);
  const [nearB, farB] = partition(polysB, boxA);
  // Trees of the whole solids, used for their planes only; `inverse` is the solid turned inside
  // out. Each operation needs two of the four: only those are built (a convex solid's costs n²/2).
  const tree = (polygons: readonly Polygon[], inverse: boolean) => {
    const node = new Node(polygons);
    if (inverse) node.invert();
    return node;
  };
  let polygons: Polygon[];
  if (operation === 'union') {
    // The parts of each outside the other; of the faces both have on the same plane, a's only.
    const treeA = tree(polysA, false);
    const outA = clip(tree(polysB, false), nearA);
    const outB = clip(treeA, nearB).map(flipped);
    polygons = [...farA, ...outA, ...clip(treeA, outB).map(flipped), ...farB];
  } else if (operation === 'difference') {
    // a outside b, and b's faces inside a turned inwards (the walls of the hole).
    const inverseA = tree(polysA, true);
    const outA = clip(tree(polysB, false), nearA.map(flipped));
    const inB = clip(inverseA, nearB).map(flipped);
    polygons = [...farA, ...outA.map(flipped), ...clip(inverseA, inB)];
  } else {
    // a inside b and b inside a.
    const inverseA = tree(polysA, true);
    const inB = clip(inverseA, nearB).map(flipped);
    const inA = clip(tree(polysB, true), nearA.map(flipped));
    polygons = [...inA.map(flipped), ...clip(inverseA, inB).map(flipped)];
  }
  if (!polygons.length) throw new Error(operation === 'intersection' ? 'Les deux meshes ne se touchent pas : l’intersection est vide.' : 'Il ne reste rien : le premier mesh est entièrement dans le second.');
  return rebuild(a, polygons);
}

/** The polygons back into a mesh: welded, T-junctions repaired, ids kept for the whole faces of `a`. */
function rebuild(a: EditableMesh, polygons: readonly Polygon[]): BooleanResult {
  const positions: number[] = [];
  // Welding by distance (not by rounding: two points a hair apart may round to two cells): each
  // point looks in its cell and the 26 around it for a vertex already made within WELD.
  // Cells are found by a number (a hash of the cell; a shared hash only costs a distance check).
  const cells = new Map<number, number[]>();
  const hash = (x: number, y: number, z: number) => Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791);
  const at = (p: Vec3) => {
    const x = Math.floor(p[0] / WELD);
    const y = Math.floor(p[1] / WELD);
    const z = Math.floor(p[2] / WELD);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const list = cells.get(hash(x + dx, y + dy, z + dz));
      if (list) for (const i of list) {
        if (Math.hypot(positions[i * 3]! - p[0], positions[i * 3 + 1]! - p[1], positions[i * 3 + 2]! - p[2]) <= WELD) return i;
      }
    }
    const i = positions.length / 3;
    positions.push(p[0], p[1], p[2]);
    const k = hash(x, y, z);
    const list = cells.get(k);
    if (list) list.push(i);
    else cells.set(k, [i]);
    return i;
  };
  // A face of `a` comes out whole at most once; a source face split in pieces gives new ids.
  const wholeOnce = new Map<number, number>();
  for (const polygon of polygons) if (polygon.whole && polygon.source.mesh === 'a') wholeOnce.set(polygon.source.face.id, (wholeOnce.get(polygon.source.face.id) ?? 0) + 1);
  let nextFace = a.nextFace;
  const faces: { face: MeshFace; corners: Corner[] }[] = [];
  let cut = 0;
  let fromB = 0;
  for (const polygon of polygons) {
    // Drop repeated corners (welded together) and keep the polygon only if it still has an area.
    const corners: Corner[] = [];
    const verts: number[] = [];
    for (const corner of polygon.corners) {
      const v = at(corner.p);
      if (verts[verts.length - 1] === v) continue;
      verts.push(v);
      corners.push(corner);
    }
    while (verts.length > 1 && verts[0] === verts[verts.length - 1]) { verts.pop(); corners.pop(); }
    if (verts.length < 3 || new Set(verts).size !== verts.length) continue;
    const source = polygon.source.face;
    const keepId = polygon.source.mesh === 'a' && polygon.whole && wholeOnce.get(source.id) === 1;
    if (polygon.source.mesh === 'b') fromB++;
    else if (!keepId) cut++;
    const face: MeshFace = {
      id: keepId ? source.id : nextFace++,
      verts,
      material: source.material,
      ...(source.color === undefined ? {} : { color: source.color }),
      ...(source.smooth ? { smooth: true } : {}),
    };
    faces.push({ face, corners });
  }
  // A face of `a` kept whole keeps its id: the new ids must not meet one of them.
  const repaired = repairTJunctions(positions, faces);
  return { mesh: { positions, faces: repaired, nextFace: Math.max(nextFace, ...repaired.map(face => face.id + 1)) }, faces: repaired.length, cut, fromB };
}

/**
 * Inserts, in every face edge, the vertices of the result lying on it (strictly between its ends):
 * the pieces of a face cut on one side only then share their edges with the face next to them.
 * Corner colours and UVs of an inserted corner follow the edge (nearer end, interpolated).
 */
function repairTJunctions(positions: readonly number[], faces: readonly { face: MeshFace; corners: Corner[] }[]): MeshFace[] {
  const count = positions.length / 3;
  const point = (i: number): Vec3 => [positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!];
  // A coarse grid of the vertices: an edge only looks at the cells its box covers.
  let min: Vec3 = [Infinity, Infinity, Infinity];
  let max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < count; i++) {
    const p = point(i);
    min = [Math.min(min[0], p[0]), Math.min(min[1], p[1]), Math.min(min[2], p[2])];
    max = [Math.max(max[0], p[0]), Math.max(max[1], p[1]), Math.max(max[2], p[2])];
  }
  const cells = Math.max(1, Math.round(Math.cbrt(count)));
  const size: Vec3 = [Math.max((max[0] - min[0]) / cells, WELD), Math.max((max[1] - min[1]) / cells, WELD), Math.max((max[2] - min[2]) / cells, WELD)];
  const cellOf = (p: Vec3, axis: 0 | 1 | 2) => Math.min(cells - 1, Math.max(0, Math.floor((p[axis] - min[axis]) / size[axis])));
  const grid = new Map<string, number[]>();
  for (let i = 0; i < count; i++) {
    const p = point(i);
    const k = `${cellOf(p, 0)},${cellOf(p, 1)},${cellOf(p, 2)}`;
    (grid.get(k) ?? grid.set(k, []).get(k)!).push(i);
  }
  const near = (a: Vec3, b: Vec3) => {
    const out: number[] = [];
    const lo = [0, 1, 2].map(axis => cellOf([Math.min(a[0], b[0]) - ON_EDGE, Math.min(a[1], b[1]) - ON_EDGE, Math.min(a[2], b[2]) - ON_EDGE], axis as 0 | 1 | 2));
    const hi = [0, 1, 2].map(axis => cellOf([Math.max(a[0], b[0]) + ON_EDGE, Math.max(a[1], b[1]) + ON_EDGE, Math.max(a[2], b[2]) + ON_EDGE], axis as 0 | 1 | 2));
    for (let x = lo[0]!; x <= hi[0]!; x++) for (let y = lo[1]!; y <= hi[1]!; y++) for (let z = lo[2]!; z <= hi[2]!; z++) out.push(...(grid.get(`${x},${y},${z}`) ?? []));
    return out;
  };
  return faces.map(({ face, corners }) => {
    const verts: number[] = [];
    const corner: (number | undefined)[] = [];
    const uvs: number[] = [];
    const hasCorners = corners.every(item => item.corner !== undefined);
    const hasUvs = corners.every(item => item.uv !== undefined);
    for (let k = 0; k < face.verts.length; k++) {
      const i = face.verts[k]!;
      const j = face.verts[(k + 1) % face.verts.length]!;
      verts.push(i);
      corner.push(corners[k]!.corner);
      if (hasUvs) uvs.push(...corners[k]!.uv!);
      const a = point(i);
      const b = point(j);
      const edge = sub(b, a);
      const span = length(edge);
      if (span < WELD) continue;
      const on: { v: number; t: number }[] = [];
      for (const v of near(a, b)) {
        if (v === i || v === j) continue;
        const p = point(v);
        const t = dot(sub(p, a), edge) / (span * span);
        if (t <= WELD / span || t >= 1 - WELD / span) continue;
        if (length(cross(sub(p, a), edge)) / span > ON_EDGE) continue;
        on.push({ v, t });
      }
      on.sort((x, y) => x.t - y.t);
      for (const { v, t } of on) {
        if (verts.includes(v)) continue;
        verts.push(v);
        const inserted = lerpCorner(corners[k]!, corners[(k + 1) % face.verts.length]!, t);
        corner.push(inserted.corner);
        if (hasUvs) uvs.push(...inserted.uv!);
      }
    }
    return {
      ...face, verts,
      ...(hasCorners ? { corners: corner as number[] } : {}),
      ...(hasUvs ? { uvs } : {}),
    };
  });
}
