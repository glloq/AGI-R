import { edgeFaces, edgeKey, faceArea, faceNormal, newell, vertex, vertexCount, type EditableMesh } from './mesh';
import { triangleCount } from './triangulate';

/**
 * Topology and cost of an editable mesh (docs/53 § 7.4 and § 10): what the modelling mode and the
 * optimisation mode show. Every number is computed from the data (« calculé »), none is measured
 * on a GPU; the view reports its measured draw calls separately.
 */
export interface MeshDiagnostics {
  readonly vertices: number;
  readonly edges: number;
  readonly faces: number;
  readonly triangles: number;
  /** Vertices the GPU receives: one per face corner (flat shading, per-face colours). */
  readonly renderVertices: number;
  readonly materials: number;
  /** Edges used by one face only: openings. */
  readonly borderEdges: number;
  /** Edges shared by more than two faces. */
  readonly nonManifoldEdges: number;
  /** Shared edges both faces walk the same way: one of them faces inwards. */
  readonly flippedEdges: number;
  /** Faces of zero area or with a repeated corner (face ids). */
  readonly degenerate: readonly number[];
  /** Quads and n-gons whose corners leave their plane by more than a millimetre (face ids). */
  readonly nonPlanar: readonly number[];
  readonly isolatedVertices: number;
  /** Vertices at the same place as an earlier one (within a micrometre). */
  readonly duplicateVertices: number;
  /** No border, no non-manifold edge, consistent winding. */
  readonly closed: boolean;
  /** Estimated bytes of the compiled buffers (positions, normals, colours: 36 B per corner; indices 2 or 4 B). */
  readonly bytes: number;
}

export function diagnose(mesh: EditableMesh): MeshDiagnostics {
  const edges = edgeFaces(mesh);
  let borderEdges = 0;
  let nonManifoldEdges = 0;
  let flippedEdges = 0;
  for (const [key, list] of edges) {
    if (list.length === 1) borderEdges++;
    else if (list.length > 2) nonManifoldEdges++;
    else {
      // Direction of the edge in each face.
      const dirs = list.map(index => {
        const verts = mesh.faces[index]!.verts;
        for (let i = 0; i < verts.length; i++) {
          const a = verts[i]!;
          const b = verts[(i + 1) % verts.length]!;
          if (edgeKey(a, b) === key) return a < b ? 1 : -1;
        }
        return 0;
      });
      if (dirs[0] === dirs[1]) flippedEdges++;
    }
  }
  const used = new Uint8Array(vertexCount(mesh));
  const degenerate: number[] = [];
  const nonPlanar: number[] = [];
  let renderVertices = 0;
  for (const face of mesh.faces) {
    renderVertices += face.verts.length;
    for (const v of face.verts) used[v] = 1;
    if (new Set(face.verts).size !== face.verts.length || faceArea(mesh, face) < 1e-10) { degenerate.push(face.id); continue; }
    if (face.verts.length > 3) {
      const n = faceNormal(mesh, face);
      const p0 = vertex(mesh, face.verts[0]!);
      for (const v of face.verts) {
        const p = vertex(mesh, v);
        if (Math.abs((p[0] - p0[0]) * n[0] + (p[1] - p0[1]) * n[1] + (p[2] - p0[2]) * n[2]) > 1e-3) { nonPlanar.push(face.id); break; }
      }
    }
  }
  let isolatedVertices = 0;
  for (const flag of used) if (!flag) isolatedVertices++;
  const seen = new Set<string>();
  let duplicateVertices = 0;
  for (let v = 0; v < vertexCount(mesh); v++) {
    const key = vertex(mesh, v).map(value => Math.round(value * 1e6)).join(',');
    if (seen.has(key)) duplicateVertices++; else seen.add(key);
  }
  const triangles = triangleCount(mesh);
  return {
    vertices: vertexCount(mesh), edges: edges.size, faces: mesh.faces.length, triangles, renderVertices,
    materials: new Set(mesh.faces.map(face => face.material)).size,
    borderEdges, nonManifoldEdges, flippedEdges, degenerate, nonPlanar, isolatedVertices, duplicateVertices,
    closed: borderEdges === 0 && nonManifoldEdges === 0 && flippedEdges === 0,
    bytes: renderVertices * 36 + triangles * 3 * (renderVertices > 65535 ? 4 : 2),
  };
}

/** Signed volume of a closed mesh (positive when its faces look outwards). */
export function signedVolume(mesh: EditableMesh) {
  let volume = 0;
  for (const face of mesh.faces) {
    // Divergence theorem with the face's Newell normal (twice the area) and a corner.
    const n = newell(mesh, face.verts);
    const p = vertex(mesh, face.verts[0]!);
    volume += (n[0] * p[0] + n[1] * p[1] + n[2] * p[2]) / 6;
  }
  return volume;
}
