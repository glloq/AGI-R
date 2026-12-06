import { add, edgeEnds, edgeKey, length, normalize, scale, sub, vertex, type EditableMesh, type MeshFace, type Vec3 } from './mesh';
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
 * Refused, with a message: an edge with a border or more than two faces, a vertex whose faces do
 * not close round it, a width larger than the edges allow.
 */
export function bevelEdges(mesh: EditableMesh, keys: readonly number[], width: number): { mesh: EditableMesh; faces: number[] } {
  if (!(width > 0)) throw new GeometryError('La largeur du biseau doit être positive.');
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
    faces.push({ id: nextFace, verts, ...style(mesh.faces[f1]!) });
    made.push(nextFace++);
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
    faces.push({ id: nextFace, verts: ring, ...style(mesh.faces[fan[0]!]!) });
    made.push(nextFace++);
  }

  return { mesh: removeIsolated({ positions, faces, nextFace }).mesh, faces: made };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function mixColor(a: number, b: number, t: number) {
  const channel = (shift: number) => Math.round(mix((a >> shift) & 255, (b >> shift) & 255, t));
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}
