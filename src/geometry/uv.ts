import { faceNormal, vertex, type EditableMesh } from './mesh';

/**
 * UV projections (docs/53 § 9, lot M07, first part): UVs per corner, in metres × `density`
 * (1 UV unit per metre at density 1), so a repeated texture keeps its scale on every face. The
 * mesh is never cut: a corner holds its own UV, which is what a seam needs.
 */
type Faces = Iterable<number>;

function project(mesh: EditableMesh, faceIds: Faces, uvOf: (p: readonly [number, number, number], normal: readonly [number, number, number]) => [number, number]) {
  const chosen = new Set(faceIds);
  return {
    ...mesh,
    faces: mesh.faces.map(face => {
      if (!chosen.has(face.id)) return face;
      const normal = faceNormal(mesh, face);
      return { ...face, uvs: face.verts.flatMap(v => uvOf(vertex(mesh, v), normal)) };
    }),
  };
}

/** Box (cubic) projection: each face on the side of the box its normal faces most. */
export function projectBox(mesh: EditableMesh, faceIds: Faces, density = 1) {
  return project(mesh, faceIds, (p, n) => {
    const ax = Math.abs(n[0]);
    const ay = Math.abs(n[1]);
    const az = Math.abs(n[2]);
    // Mirrored on the back sides so text and arrows read the right way round from outside.
    if (ax >= ay && ax >= az) return [(n[0] >= 0 ? -p[2] : p[2]) * density, p[1] * density];
    if (ay >= az) return [p[0] * density, (n[1] >= 0 ? -p[2] : p[2]) * density];
    return [(n[2] >= 0 ? p[0] : -p[0]) * density, p[1] * density];
  });
}

/** Planar projection along an axis (0 x, 1 y, 2 z). */
export function projectPlanar(mesh: EditableMesh, faceIds: Faces, axis: 0 | 1 | 2, density = 1) {
  const [u, v] = axis === 0 ? [2, 1] : axis === 1 ? [0, 2] : [0, 1];
  return project(mesh, faceIds, p => [p[u]! * density, p[v]! * density]);
}

/** Cylindrical projection around Y: U is the angle (one turn = 1), V the height. */
export function projectCylinder(mesh: EditableMesh, faceIds: Faces, density = 1) {
  return project(mesh, faceIds, p => [(Math.atan2(p[2], p[0]) / (2 * Math.PI) + 0.5), p[1] * density]);
}

/** Faces without UVs (diagnostics of the UV mode). */
export function facesWithoutUv(mesh: EditableMesh) {
  return mesh.faces.filter(face => !face.uvs).map(face => face.id);
}
