import { add, dot, edgeEnds, edgeKey, faceNormal, length, normalize, scale, sub, vertex, type EditableMesh, type MeshFace, type Vec3 } from './mesh';
import { GeometryError, removeIsolated } from './operations';

/**
 * Bevel of edges (« Biseau », docs/49 § 7.3), one segment: each chosen edge becomes a flat strip
 * `width` wide, measured along the faces' edges, and every vertex it touches is cut. Around such a
 * vertex, each face corner moves:
 * - a face between two bevelled edges: its corner moves in along both (`v + w·(p − v) + w·(n − v)`,
 *   directions unit);
 * - a face with one bevelled edge at the corner: the corner slides along its other edge;
 * - a face with none: the corner is cut by the two points on its edges.
 * Points on an edge are shared by the two faces of that edge. Where the new corners leave a hole
 * round the vertex (three bevelled edges meet, or edges that are not bevelled), a corner face
 * closes it. A closed mesh stays closed.
 *
 * Faces keep their ids; strips and corner faces are new, with the material and colour of a face
 * beside them. Corner colours and UVs of the cut faces are interpolated along their edges.
 *
 * Rounded (`segments` > 1): each end of a strip is an arc from one side's point to the other's, a
 * quadratic curve whose control is the vertex cut; the strip is `segments` quads across. The arc's
 * points are shared by the face beside the strip's end (inserted in its outline, in its plane: both
 * ends lie on its edges at the vertex). A corner face that gets arcs becomes a fan of triangles
 * round a point drawn towards the vertex, so every face stays flat. One segment: the flat bevel.
 *
 * Refused, with a message: an edge with a border or more than two faces, a vertex whose faces do
 * not close round it, a width larger than the edges allow.
 */
export const BEVEL_SEGMENTS = 8;

export function bevelEdges(mesh: EditableMesh, keys: readonly number[], width: number, segments = 1): { mesh: EditableMesh; faces: number[] } {
  if (!(width > 0)) throw new GeometryError('La largeur du biseau doit être positive.');
  if (!Number.isInteger(segments) || segments < 1 || segments > BEVEL_SEGMENTS) throw new GeometryError(`Un biseau a de 1 à ${BEVEL_SEGMENTS} segments.`);
  const chosen = new Set(keys);
  if (!chosen.size) throw new GeometryError('Choisissez les arêtes à biseauter.');
  // Directed edge → the face (index) and the corner index walking it (a face walks a → b at corner of a).
  const walks = new Map<string, { face: number; corner: number }>();
  mesh.faces.forEach((face, index) => face.verts.forEach((v, k) => {
    const n = face.verts[(k + 1) % face.verts.length]!;
    const key = `${v}>${n}`;
    if (walks.has(key)) throw new GeometryError('Biseau impossible : deux faces parcourent une arête dans le même sens (normales incohérentes).');
    walks.set(key, { face: index, corner: k });
  }));
  for (const key of chosen) {
    const [a, b] = edgeEnds(key);
    if (!walks.has(`${a}>${b}`) || !walks.has(`${b}>${a}`)) throw new GeometryError('Biseau impossible sur une arête de bord ou absente : il faut deux faces de part et d’autre.');
  }
  const touched = new Set<number>();
  for (const key of chosen) for (const v of edgeEnds(key)) touched.add(v);

  // The faces round each touched vertex, in order: after face f (… p, v, n …) comes the face walking n → v.
  const fans = new Map<number, number[]>();
  for (const v of touched) {
    const start = mesh.faces.findIndex(face => face.verts.includes(v));
    const fan: number[] = [];
    let index = start;
    for (let guard = 0; guard <= mesh.faces.length; guard++) {
      fan.push(index);
      const face = mesh.faces[index]!;
      const k = face.verts.indexOf(v);
      const n = face.verts[(k + 1) % face.verts.length]!;
      const nextWalk = walks.get(`${n}>${v}`);
      if (!nextWalk) throw new GeometryError('Biseau impossible : un point de ces arêtes est au bord du mesh.');
      index = nextWalk.face;
      if (index === start) break;
    }
    if (index !== start) throw new GeometryError('Biseau impossible : les faces ne se referment pas autour d’un point.');
    const around = mesh.faces.filter(face => face.verts.includes(v)).length;
    if (fan.length !== around) throw new GeometryError('Biseau impossible : un point de ces arêtes joint deux nappes de faces (non-manifold).');
    fans.set(v, fan);
  }

  // Width allowed: a point slides `width` along an edge (an edge not bevelled, or both edges of a face
  // corner between two bevelled ones); two points sliding on one edge from its two ends must not cross.
  const edgeLength = (a: number, b: number) => length(sub(vertex(mesh, b), vertex(mesh, a)));
  const sliding = new Map<number, Set<number>>();
  const mark = (v: number, other: number) => {
    const key = edgeKey(v, other);
    let ends = sliding.get(key);
    if (!ends) sliding.set(key, ends = new Set());
    ends.add(v);
  };
  for (const v of touched) {
    for (const index of fans.get(v)!) {
      const face = mesh.faces[index]!;
      const k = face.verts.indexOf(v);
      const p = face.verts[(k + face.verts.length - 1) % face.verts.length]!;
      const n = face.verts[(k + 1) % face.verts.length]!;
      const incoming = chosen.has(edgeKey(p, v));
      const outgoing = chosen.has(edgeKey(v, n));
      if (incoming === outgoing) { mark(v, p); mark(v, n); } else mark(v, incoming ? n : p);
    }
  }
  let limit = Infinity;
  for (const [key, ends] of sliding) {
    const [a, b] = edgeEnds(key);
    limit = Math.min(limit, edgeLength(a, b) / ends.size);
  }
  if (width >= limit - 1e-9) {
    // Shown a little under the limit (a bevel exactly at it would make points meet).
    const most = Math.floor(limit * 1000 - 1) / 10;
    throw new GeometryError(most > 0 ? `Biseau trop large : au plus ${most} cm ici.` : 'Biseau impossible : des arêtes touchées font moins de 2 mm.');
  }

  const positions = [...mesh.positions];
  const place = (p: Vec3) => { positions.push(p[0], p[1], p[2]); return positions.length / 3 - 1; };
  const along = (v: number, other: number) => normalize(sub(vertex(mesh, other), vertex(mesh, v)));
  // Point on the edge v → other, `width` from v: shared by both faces of that edge.
  const onEdge = new Map<string, number>();
  const pointOn = (v: number, other: number) => {
    const key = `${v}>${other}`;
    let index = onEdge.get(key);
    if (index === undefined) onEdge.set(key, index = place(add(vertex(mesh, v), scale(along(v, other), width))));
    return index;
  };

  /** What replaces the corner of face `index` at v, in the face's order (from the p side to the n side). */
  const replaced = new Map<string, { verts: number[]; from: number[] }>();
  const cornerOf = (index: number, v: number) => {
    const key = `${index}@${v}`;
    let made = replaced.get(key);
    if (made) return made;
    const face = mesh.faces[index]!;
    const k = face.verts.indexOf(v);
    const p = face.verts[(k + face.verts.length - 1) % face.verts.length]!;
    const n = face.verts[(k + 1) % face.verts.length]!;
    const incoming = chosen.has(edgeKey(p, v));
    const outgoing = chosen.has(edgeKey(v, n));
    if (incoming && outgoing) {
      made = { verts: [place(add(vertex(mesh, v), add(scale(along(v, p), width), scale(along(v, n), width))))], from: [v] };
    } else if (outgoing) made = { verts: [pointOn(v, p)], from: [p] };
    else if (incoming) made = { verts: [pointOn(v, n)], from: [n] };
    else made = { verts: [pointOn(v, p), pointOn(v, n)], from: [p, n] };
    replaced.set(key, made);
    return made;
  };

  let nextFace = mesh.nextFace;
  const made: number[] = [];
  const faces: MeshFace[] = mesh.faces.map((face, index) => {
    if (!face.verts.some(v => touched.has(v))) return face;
    const verts: number[] = [];
    const corners: number[] = [];
    const uvs: number[] = [];
    face.verts.forEach((v, k) => {
      if (!touched.has(v)) {
        verts.push(v);
        if (face.corners) corners.push(face.corners[k]!);
        if (face.uvs) uvs.push(face.uvs[k * 2]!, face.uvs[k * 2 + 1]!);
        return;
      }
      const corner = cornerOf(index, v);
      corner.verts.forEach((point, j) => {
        verts.push(point);
        // Attributes slide with the point: from v's towards those of the corner it slides to.
        const target = face.verts.indexOf(corner.from[j]!);
        const t = target === k ? 0 : Math.min(1, width / Math.max(1e-12, edgeLength(v, corner.from[j]!)));
        if (face.corners) corners.push(mixColor(face.corners[k]!, face.corners[target]!, t));
        if (face.uvs) uvs.push(mix(face.uvs[k * 2]!, face.uvs[target * 2]!, t), mix(face.uvs[k * 2 + 1]!, face.uvs[target * 2 + 1]!, t));
      });
    });
    return { ...face, verts, ...(face.corners ? { corners } : {}), ...(face.uvs ? { uvs } : {}) };
  });
  const style = (face: MeshFace): Omit<MeshFace, 'id' | 'verts'> => ({
    material: face.material, ...(face.color === undefined ? {} : { color: face.color }), ...(face.smooth ? { smooth: true } : {}),
  });

  /** Rounded ends: `u>w` → the arc's inner points from u to w (both ways), shared by its faces. */
  const arcs = new Map<string, number[]>();
  const arc = (from: number, to: number, v: number) => {
    const known = arcs.get(`${from}>${to}`);
    if (known) return known;
    const p = vertex({ positions }, from);
    const q = vertex({ positions }, to);
    const c = vertex(mesh, v);
    const inner: number[] = [];
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const [k0, k1, k2] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
      inner.push(place([k0 * p[0] + k1 * c[0] + k2 * q[0], k0 * p[1] + k1 * c[1] + k2 * q[1], k0 * p[2] + k1 * c[2] + k2 * q[2]]));
    }
    arcs.set(`${from}>${to}`, inner);
    arcs.set(`${to}>${from}`, [...inner].reverse());
    return inner;
  };

  // A strip per edge: a → b walked by f1, b → a by f2.
  for (const key of chosen) {
    const [a, b] = edgeEnds(key);
    const f1 = walks.get(`${a}>${b}`)!.face;
    const f2 = walks.get(`${b}>${a}`)!.face;
    const end = (index: number, v: number, first: boolean) => {
      const corner = cornerOf(index, v).verts;
      return first ? corner[0]! : corner[corner.length - 1]!;
    };
    const verts = [end(f1, b, true), end(f1, a, false), end(f2, a, true), end(f2, b, false)];
    // Faces back to back (a plate without thickness): both sides cut the same points, no strip between.
    if (new Set(verts).size < 4) throw new GeometryError('Biseau impossible : les faces de part et d’autre de l’arête sont dos à dos (plaque sans épaisseur).');
    if (segments === 1) {
      faces.push({ id: nextFace, verts, ...style(mesh.faces[f1]!) });
      made.push(nextFace++);
      continue;
    }
    // Across the strip, from f1's side to f2's: the arc at b and the arc at a, quad by quad.
    const atB = [verts[0]!, ...arc(verts[0]!, verts[3]!, b), verts[3]!];
    const atA = [verts[1]!, ...arc(verts[1]!, verts[2]!, a), verts[2]!];
    for (let i = 0; i < segments; i++) {
      faces.push({ id: nextFace, verts: [atB[i]!, atA[i]!, atA[i + 1]!, atB[i + 1]!], ...style(mesh.faces[f1]!) });
      made.push(nextFace++);
    }
  }

  // The faces beside a strip's rounded end take its arc into their outline.
  if (segments > 1) {
    for (let index = 0; index < mesh.faces.length; index++) {
      const face = faces[index]!;
      if (face === mesh.faces[index]) continue;
      const n = face.verts.length;
      if (!face.verts.some((u, k) => arcs.has(`${u}>${face.verts[(k + 1) % n]}`))) continue;
      const verts: number[] = [];
      const corners: number[] = [];
      const uvs: number[] = [];
      face.verts.forEach((u, k) => {
        verts.push(u);
        if (face.corners) corners.push(face.corners[k]!);
        if (face.uvs) uvs.push(face.uvs[k * 2]!, face.uvs[k * 2 + 1]!);
        const next = (k + 1) % n;
        const inner = arcs.get(`${u}>${face.verts[next]}`) ?? [];
        inner.forEach((point, i) => {
          const t = (i + 1) / (inner.length + 1);
          verts.push(point);
          if (face.corners) corners.push(mixColor(face.corners[k]!, face.corners[next]!, t));
          if (face.uvs) uvs.push(mix(face.uvs[k * 2]!, face.uvs[next * 2]!, t), mix(face.uvs[k * 2 + 1]!, face.uvs[next * 2 + 1]!, t));
        });
      });
      faces[index] = { ...face, verts, ...(face.corners ? { corners } : {}), ...(face.uvs ? { uvs } : {}) };
    }
  }

  // A corner face where the new corners leave a hole round a vertex (three points or more).
  for (const v of touched) {
    const ring: number[] = [];
    for (const index of fans.get(v)!) for (const point of cornerOf(index, v).verts) if (ring[ring.length - 1] !== point) ring.push(point);
    if (ring.length > 1 && ring[0] === ring[ring.length - 1]) ring.pop();
    if (ring.length < 3) continue;
    // The fan's faces walk each side of the hole from their p side to their n side, and the strips walk
    // between them the same way round: the corner face walks the ring backwards. Topology alone decides
    // (an average of normals is wrong on a strongly bent corner).
    ring.reverse();
    const fan = fans.get(v)!;
    const rounded = segments > 1 ? ring.flatMap((point, k) => [point, ...(arcs.get(`${point}>${ring[(k + 1) % ring.length]}`) ?? [])]) : ring;
    if (rounded.length === ring.length) {
      faces.push({ id: nextFace, verts: ring, ...style(mesh.faces[fan[0]!]!) });
      made.push(nextFace++);
      continue;
    }
    // Rounded: a fan of triangles round a point drawn towards the vertex (the centre of a quadratic
    // patch whose corners are the ring's and whose controls are the vertex: a third, two thirds).
    const base = ring.map(point => vertex({ positions }, point));
    const middle = base.reduce((sum, p) => add(sum, p), [0, 0, 0] as Vec3);
    const centre = place(add(scale(middle, 1 / (3 * base.length)), scale(vertex(mesh, v), 2 / 3)));
    rounded.forEach((point, k) => {
      faces.push({ id: nextFace, verts: [point, rounded[(k + 1) % rounded.length]!, centre], ...style(mesh.faces[fan[0]!]!) });
      made.push(nextFace++);
    });
  }

  return { mesh: removeIsolated({ positions, faces, nextFace }).mesh, faces: made };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function mixColor(a: number, b: number, t: number) {
  const channel = (shift: number) => Math.round(mix((a >> shift) & 255, (b >> shift) & 255, t));
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

/**
 * Bevel of vertices (« Biseau » in point mode, docs/49 § 7.3 bis): each chosen vertex is cut off.
 * On every edge leaving it, a point about `width` away (see `reach` below) replaces it in the faces around (a face walking
 * p → v → n now walks p → (v→p) → (v→n) → n); a new face, the cut, closes the hole, wound so that
 * it faces out like its neighbours. A closed mesh stays closed. Colours and UVs of the cut faces
 * slide with their corners; the new face takes the material and colour of a face around, and the
 * corner colours of the faces around when they have some.
 *
 * Refused, with a message: a vertex on a border, or joining two sheets of faces, a vertex of no
 * face, a width larger than its edges allow (two cut vertices on one edge share it).
 */
export function bevelVertices(mesh: EditableMesh, verts: readonly number[], width: number): { mesh: EditableMesh; faces: number[] } {
  if (!(width > 0)) throw new GeometryError('La largeur du biseau doit être positive.');
  const chosen = new Set(verts);
  if (!chosen.size) throw new GeometryError('Choisissez les points à biseauter.');
  const walks = new Map<string, number>();
  mesh.faces.forEach((face, index) => face.verts.forEach((v, k) => {
    const key = `${v}>${face.verts[(k + 1) % face.verts.length]!}`;
    if (walks.has(key)) throw new GeometryError('Biseau impossible : deux faces parcourent une arête dans le même sens (normales incohérentes).');
    walks.set(key, index);
  }));
  const fans = new Map<number, number[]>();
  for (const v of chosen) {
    const start = mesh.faces.findIndex(face => face.verts.includes(v));
    if (start < 0) throw new GeometryError('Biseau impossible : un point choisi n’appartient à aucune face.');
    const fan: number[] = [];
    let index = start;
    for (let guard = 0; guard <= mesh.faces.length; guard++) {
      fan.push(index);
      const face = mesh.faces[index]!;
      const k = face.verts.indexOf(v);
      const next = walks.get(`${face.verts[(k + 1) % face.verts.length]!}>${v}`);
      if (next === undefined) throw new GeometryError('Biseau impossible : un point choisi est au bord du mesh (le trou ne se refermerait pas).');
      index = next;
      if (index === start) break;
    }
    if (index !== start || fan.length !== mesh.faces.filter(face => face.verts.includes(v)).length) {
      throw new GeometryError('Biseau impossible : un point choisi joint deux nappes de faces (non-manifold).');
    }
    if (mesh.faces.some(face => face.verts.indexOf(v) !== face.verts.lastIndexOf(v))) throw new GeometryError('Biseau impossible : une face passe deux fois par un point choisi.');
    fans.set(v, fan);
  }
  const edgeLength = (a: number, b: number) => length(sub(vertex(mesh, b), vertex(mesh, a)));
  /**
   * How far along each edge the cut goes, per vertex (`v>other` → share of `width`). A point whose
   * edges all go down from it (seen along its normal, the mean of its faces') is cut by a plane
   * across that normal: the cut face is flat whatever the edges' directions, and the mean distance
   * along the edges is `width`. A point where some edge goes up (a saddle, a hollow) is cut at
   * `width` along each edge (its cut face may then be warped, and is drawn as triangles).
   */
  const reach = new Map<string, number>();
  for (const v of chosen) {
    const fan = fans.get(v)!;
    const around = fan.map(index => {
      const face = mesh.faces[index]!;
      return face.verts[(face.verts.indexOf(v) + 1) % face.verts.length]!;
    });
    let normal: Vec3 = [0, 0, 0];
    for (const index of fan) normal = add(normal, faceNormal(mesh, mesh.faces[index]!));
    normal = normalize(normal);
    const drops = around.map(other => -dot(normalize(sub(vertex(mesh, other), vertex(mesh, v))), normal));
    const flat = length(normal) > 0.5 && drops.every(drop => drop > 0.05);
    // Distance along edge k = depth / drop k; the depth makes their mean `width`.
    const inverse = drops.reduce((sum, drop) => sum + 1 / drop, 0) / drops.length;
    around.forEach((other, k) => reach.set(`${v}>${other}`, flat ? 1 / (drops[k]! * inverse) : 1));
  }
  // Width allowed: the cut stays on each edge leaving a cut vertex, shared by its two ends when both are cut.
  let limit = Infinity;
  for (const [key, share] of reach) {
    const [v, other] = key.split('>').map(Number) as [number, number];
    const used = share + (reach.get(`${other}>${v}`) ?? 0);
    limit = Math.min(limit, edgeLength(v, other) / used);
  }
  if (width >= limit - 1e-9) {
    const most = Math.floor(limit * 1000 - 1) / 10;
    throw new GeometryError(most > 0 ? `Biseau trop large : au plus ${most} cm ici.` : 'Biseau impossible : des arêtes touchées font moins de 2 mm.');
  }
  const distance = (v: number, other: number) => width * (reach.get(`${v}>${other}`) ?? 1);
  const positions = [...mesh.positions];
  const onEdge = new Map<string, number>();
  const pointOn = (v: number, other: number) => {
    const key = `${v}>${other}`;
    let index = onEdge.get(key);
    if (index === undefined) {
      const at = add(vertex(mesh, v), scale(normalize(sub(vertex(mesh, other), vertex(mesh, v))), distance(v, other)));
      positions.push(at[0], at[1], at[2]);
      onEdge.set(key, index = positions.length / 3 - 1);
    }
    return index;
  };
  // Per face and cut vertex: the colour of the corner on the p side (the cut face's corner there).
  const cutCorner = new Map<string, number>();
  const faces: MeshFace[] = mesh.faces.map((face, index) => {
    if (!face.verts.some(v => chosen.has(v))) return face;
    const out: number[] = [];
    const corners: number[] = [];
    const uvs: number[] = [];
    const size = face.verts.length;
    face.verts.forEach((v, k) => {
      if (!chosen.has(v)) {
        out.push(v);
        if (face.corners) corners.push(face.corners[k]!);
        if (face.uvs) uvs.push(face.uvs[k * 2]!, face.uvs[k * 2 + 1]!);
        return;
      }
      for (const target of [(k + size - 1) % size, (k + 1) % size]) {
        const other = face.verts[target]!;
        out.push(pointOn(v, other));
        const t = Math.min(1, distance(v, other) / Math.max(1e-12, edgeLength(v, other)));
        const color = face.corners ? mixColor(face.corners[k]!, face.corners[target]!, t) : undefined;
        if (color !== undefined) corners.push(color);
        if (target !== (k + 1) % size) cutCorner.set(`${index}@${v}`, color ?? face.color ?? -1);
        if (face.uvs) uvs.push(mix(face.uvs[k * 2]!, face.uvs[target * 2]!, t), mix(face.uvs[k * 2 + 1]!, face.uvs[target * 2 + 1]!, t));
      }
    });
    return { ...face, verts: out, ...(face.corners ? { corners } : {}), ...(face.uvs ? { uvs } : {}) };
  });
  let nextFace = mesh.nextFace;
  const made: number[] = [];
  for (const v of chosen) {
    const fan = fans.get(v)!;
    // Face f walks (v→p) → (v→n); the next face of the fan starts where f ends: the cut walks back.
    const ring = fan.map(index => {
      const face = mesh.faces[index]!;
      const k = face.verts.indexOf(v);
      return pointOn(v, face.verts[(k + face.verts.length - 1) % face.verts.length]!);
    }).reverse();
    // Two faces round the point (a point in the middle of an edge): they close on each other.
    if (ring.length < 3) continue;
    const first = mesh.faces[fan[0]!]!;
    const painted = fan.some(index => mesh.faces[index]!.corners);
    const corners = painted ? fan.map(index => {
      const value = cutCorner.get(`${index}@${v}`)!;
      return value >= 0 ? value : mesh.faces[index]!.color ?? first.color ?? 0xffffff;
    }).reverse() : undefined;
    faces.push({
      id: nextFace, verts: ring, material: first.material, ...(first.color === undefined ? {} : { color: first.color }),
      ...(corners ? { corners } : {}), ...(first.smooth ? { smooth: true as const } : {}),
    });
    made.push(nextFace++);
  }
  return { mesh: removeIsolated({ positions, faces, nextFace }).mesh, faces: made };
}
