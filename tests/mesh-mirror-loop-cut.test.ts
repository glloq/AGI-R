import { describe, expect, it } from 'vitest';
import { diagnose } from '../src/geometry/diagnostics';
import { loopCuts, mirroredLoopCuts } from '../src/geometry/edges';
import { edgeEnds, edgeKey, vertex, type EditableMesh } from '../src/geometry/mesh';
import { buildPrimitive, plane } from '../src/geometry/primitives';

/** « Symétrie X » et coupe en boucle (docs/49 § 7.3 quinquies) : la coupe et son image. */
function symmetric(mesh: EditableMesh) {
  const used = [...new Set(mesh.faces.flatMap(face => face.verts))].map(v => vertex(mesh, v));
  return used.every(([x, y, z]) => used.some(([mx, my, mz]) => Math.hypot(mx + x, my - y, mz - z) < 1e-6));
}
/** The edge whose two ends are at these places. */
function edgeAt(mesh: EditableMesh, p: [number, number, number], q: [number, number, number]) {
  for (const face of mesh.faces) for (let k = 0; k < face.verts.length; k++) {
    const key = edgeKey(face.verts[k]!, face.verts[(k + 1) % face.verts.length]!);
    const [a, b] = edgeEnds(key).map(v => vertex(mesh, v));
    const near = (u: readonly number[], w: readonly number[]) => Math.hypot(u[0]! - w[0]!, u[1]! - w[1]!, u[2]! - w[2]!) < 1e-6;
    if ((near(a!, p) && near(b!, q)) || (near(a!, q) && near(b!, p))) return key;
  }
  throw new Error('edge not found');
}
const xs = (mesh: EditableMesh) => [...new Set(mesh.faces.flatMap(face => face.verts).map(v => Math.round(vertex(mesh, v)[0] * 1000) / 1000))].sort((p, q) => p - q);

describe('mirroredLoopCuts', () => {
  it('« ring » : une arête qui traverse X = 0 est coupée aux deux places miroir, dans le même anneau', () => {
    const strip = plane(2, 1, 1, 1);
    const across = edgeAt(strip, [-1, 0, 0.5], [1, 0, 0.5]);
    const { mesh, image, edges } = mirroredLoopCuts(strip, across, [0.3]);
    expect(image).toBe('ring');
    expect(edges).toHaveLength(2);
    expect(xs(mesh)).toEqual([-1, -0.4, 0.4, 1]);
    expect(symmetric(mesh)).toBe(true);
    // Without the mirror: one side only, not symmetric.
    expect(symmetric(loopCuts(strip, across, [0.3]).mesh)).toBe(false);
  });

  it('« own » : une coupe déjà sa propre image (au milieu, ou dans un anneau parallèle au plan) n’est pas doublée', () => {
    const strip = plane(2, 1, 1, 1);
    const across = edgeAt(strip, [-1, 0, 0.5], [1, 0, 0.5]);
    expect(mirroredLoopCuts(strip, across, [0.5]).image).toBe('own');
    expect(mirroredLoopCuts(strip, across, [0.25, 0.75]).edges).toHaveLength(2);
    const depth = edgeAt(strip, [1, 0, -0.5], [1, 0, 0.5]);
    const { mesh, image } = mirroredLoopCuts(strip, depth, [0.2]);
    expect(image).toBe('own');
    expect(symmetric(mesh)).toBe(true);
  });

  it('« other-ring » : l’image est dans un autre anneau, coupé à la place miroir', () => {
    const grid = plane(2, 1, 2, 1);
    const right = edgeAt(grid, [0, 0, 0.5], [1, 0, 0.5]);
    for (const shares of [[0.3], [0.2, 0.7], [0.1, 0.5, 0.65]]) {
      const { mesh, image, edges } = mirroredLoopCuts(grid, right, shares);
      expect(image).toBe('other-ring');
      expect(edges).toHaveLength(2 * shares.length);
      expect(symmetric(mesh)).toBe(true);
      expect(diagnose(mesh).borderEdges).toBe(diagnose(grid).borderEdges + 4 * shares.length);
      expect(diagnose(mesh).nonManifoldEdges).toBe(0);
    }
  });

  it('un cube : X, Y et Z, toujours symétrique et fermé', () => {
    const cube = buildPrimitive('box');
    const h = 0.2;
    expect(symmetric(cube)).toBe(true);
    expect(diagnose(cube).closed).toBe(true);
    let tried = 0;
    for (const [p, q] of [[[-h, h, h], [h, h, h]], [[h, h, -h], [h, h, h]], [[h, -h, h], [h, h, h]]] as [number, number, number][][]) {
      const edge = edgeAt(cube, p!, q!);
      for (const shares of [[0.3], [0.1, 0.4]]) {
        const { mesh } = mirroredLoopCuts(cube, edge, shares);
        expect(symmetric(mesh)).toBe(true);
        expect(diagnose(mesh).closed).toBe(true);
        tried++;
      }
    }
    // The box's corners are where the test looks for its edges.
    expect(tried).toBe(6);
  });

  it('un mesh sans image (dissymétrique) : un seul côté, « none »', () => {
    const grid = plane(2, 1, 2, 1);
    const shifted: EditableMesh = { ...grid, positions: grid.positions.map((value, index) => (index % 3 === 0 ? value + 0.3 : value)) };
    const edge = edgeEnds(shifted.faces[0]!.verts[0]! < shifted.faces[0]!.verts[1]! ? edgeKey(shifted.faces[0]!.verts[0]!, shifted.faces[0]!.verts[1]!) : edgeKey(shifted.faces[0]!.verts[1]!, shifted.faces[0]!.verts[0]!));
    const key = edgeKey(edge[0], edge[1]);
    expect(mirroredLoopCuts(shifted, key, [0.3]).image).toBe('none');
  });
});
