import { describe, expect, it } from 'vitest';
import { diagnose } from '../src/geometry/diagnostics';
import { allEdges, dissolveEdges, edgeLoop, edgeRing, edgesOfFaces, edgesOfVertices, facesOfEdges, growSelection, invertSelection, loopCut, loopCuts, loopCutShares, LOOP_CUT_MOST, slideEdges, splitEdges, verticesOfEdges } from '../src/geometry/edges';
import { edgeEnds, edgeKey, makeMesh, vertex, type EditableMesh } from '../src/geometry/mesh';
import { buildPrimitive, plane } from '../src/geometry/primitives';

/** The side edge of a cylinder (vertical, between the two rings) through vertex `v` of the bottom ring. */
function sideEdge(mesh: EditableMesh) {
  return allEdges(mesh).find(key => {
    const [a, b] = edgeEnds(key);
    const pa = vertex(mesh, a);
    const pb = vertex(mesh, b);
    return Math.abs(pa[0] - pb[0]) < 1e-9 && Math.abs(pa[2] - pb[2]) < 1e-9 && Math.abs(pa[1] - pb[1]) > 0.1;
  })!;
}

/** A ring edge of the cylinder's bottom (horizontal, both ends at the bottom). */
function bottomEdge(mesh: EditableMesh) {
  return allEdges(mesh).find(key => edgeEnds(key).every(v => vertex(mesh, v)[1] < -0.1))!;
}

describe('arêtes (docs/53 § 7.3)', () => {
  const cylinder = buildPrimitive('cylinder', { r: 0.2, h: 0.4, n: 8 });

  it('converts between faces, edges and vertices', () => {
    const quad = makeMesh([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], [[0, 1, 2, 3]]);
    const edges = edgesOfFaces(quad, [0]);
    expect(edges).toHaveLength(4);
    expect(verticesOfEdges(edges).sort()).toEqual([0, 1, 2, 3]);
    expect(facesOfEdges(quad, edges)).toEqual([0]);
    expect(facesOfEdges(quad, edges.slice(1))).toEqual([]);
    expect(edgesOfVertices(quad, [0, 1, 2])).toHaveLength(2);
  });

  it('follows the loop round a cylinder and the ring along its side', () => {
    expect(diagnose(cylinder).closed).toBe(true);
    const side = sideEdge(cylinder);
    // Side edge: its ends have three edges (ring, ring, side): no loop beyond itself.
    expect(edgeLoop(cylinder, side)).toEqual([side]);
    // The ring through a side edge crosses every side quad: the eight side edges.
    expect(edgeRing(cylinder, side)).toHaveLength(8);
    // The ring through a bottom edge: the side quad's opposite, the top edge (caps are not quads).
    const bottom = bottomEdge(cylinder);
    expect(edgeRing(cylinder, bottom)).toHaveLength(2);
  });

  it('loops round a grid of quads', () => {
    const grid = plane(1, 1, 4, 4);
    // An inner edge: across vertices of four quads, the loop crosses the whole grid (4 edges).
    const inner = allEdges(grid).find(key => edgeEnds(key).every(v => {
      const p = vertex(grid, v);
      return Math.abs(p[0]) < 0.49 && Math.abs(p[2]) < 0.49;
    }))!;
    const loop = edgeLoop(grid, inner);
    expect(loop.length).toBeGreaterThanOrEqual(2);
    // Every edge of the loop is on one straight line (same x or same z for all ends).
    const points = verticesOfEdges(loop).map(v => vertex(grid, v));
    const sameX = points.every(p => Math.abs(p[0] - points[0]![0]) < 1e-9);
    const sameZ = points.every(p => Math.abs(p[2] - points[0]![2]) < 1e-9);
    expect(sameX || sameZ).toBe(true);
  });

  it('splits an edge in every face that uses it: the mesh stays closed', () => {
    const side = sideEdge(cylinder);
    const { mesh, vertices } = splitEdges(cylinder, [side]);
    expect(vertices).toHaveLength(1);
    expect(mesh.positions.length).toBe(cylinder.positions.length + 3);
    const [a, b] = edgeEnds(side);
    const middle = vertex(mesh, vertices[0]!);
    const pa = vertex(cylinder, a);
    const pb = vertex(cylinder, b);
    for (let k = 0; k < 3; k++) expect(middle[k]).toBeCloseTo((pa[k]! + pb[k]!) / 2, 9);
    expect(diagnose(mesh).closed).toBe(true);
    // The two faces of the edge each have one more corner.
    expect(mesh.faces.filter(face => face.verts.includes(vertices[0]!))).toHaveLength(2);
    // The original is untouched.
    expect(cylinder.faces.every(face => !face.verts.includes(vertices[0]!))).toBe(true);
  });

  it('interpolates corner colours and UVs where it inserts a corner', () => {
    const quad = { ...makeMesh([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], [[0, 1, 2, 3]]) };
    quad.faces = [{ ...quad.faces[0]!, corners: [0x000000, 0xff0000, 0xff0000, 0x000000], uvs: [0, 0, 1, 0, 1, 1, 0, 1] }];
    const { mesh } = splitEdges(quad, [edgeKey(0, 1)]);
    const face = mesh.faces[0]!;
    expect(face.verts).toEqual([0, 4, 1, 2, 3]);
    expect(face.corners![1]).toBe(0x800000);
    expect(face.uvs!.slice(2, 4)).toEqual([0.5, 0]);
  });

  it('a double-sided plate (two faces on the same corners) is cut by one new edge, named once', () => {
    const plate = makeMesh([0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1], [[0, 1, 2, 3], [3, 2, 1, 0]]);
    const { mesh, edges } = loopCut(plate, edgeKey(0, 1));
    expect(mesh.faces).toHaveLength(4);
    expect(edges).toHaveLength(1);
  });

  it('cuts a loop round a cylinder: eight more quads, a closed mesh, a new loop of eight edges', () => {
    const side = sideEdge(cylinder);
    const { mesh, edges } = loopCut(cylinder, side);
    expect(mesh.faces.length).toBe(cylinder.faces.length + 8);
    expect(edges).toHaveLength(8);
    const report = diagnose(mesh);
    expect(report.closed).toBe(true);
    // Ids stay unique.
    expect(new Set(mesh.faces.map(face => face.id)).size).toBe(mesh.faces.length);
    // The new loop is at mid-height, and is itself a loop (each new vertex joins four quads).
    for (const v of verticesOfEdges(edges)) expect(vertex(mesh, v)[1]).toBeCloseTo(0, 9);
    expect(edgeLoop(mesh, edges[0]!).sort()).toEqual([...edges].sort());
  });

  it('places the loop at a share of the ring edges, from the same side all along, whatever the vertex order', () => {
    // Two quads in a strip; the ring edges' smaller index is at the top, then the bottom, then the top.
    const strip = makeMesh([0, 0, 1, 1, 0, 0, 2, 0, 1, 0, 0, 0, 1, 0, 1, 2, 0, 0], [[3, 1, 4, 0], [1, 5, 2, 4]]);
    // From vertex 0's side (the top, z = 1), a quarter of the way: z = 0.75 everywhere.
    const { mesh, edges } = loopCut(strip, edgeKey(0, 3), 0.25);
    expect(edges).toHaveLength(2);
    const made = verticesOfEdges(edges);
    expect(made).toHaveLength(3);
    for (const v of made) expect(vertex(mesh, v)[2]).toBeCloseTo(0.75, 9);
    expect(diagnose(mesh).closed).toBe(diagnose(strip).closed);
    // Round a cylinder from the side edge's first end: a loop at a quarter of the height from it.
    const side = sideEdge(cylinder);
    const [first, second] = edgeEnds(side);
    const height = vertex(cylinder, first)[1] + (vertex(cylinder, second)[1] - vertex(cylinder, first)[1]) * 0.25;
    const cut = loopCut(cylinder, side, 0.25);
    expect(diagnose(cut.mesh).closed).toBe(true);
    for (const v of verticesOfEdges(cut.edges)) expect(vertex(cut.mesh, v)[1]).toBeCloseTo(height, 9);
    // Bounded: never on a corner.
    for (const v of verticesOfEdges(loopCut(strip, edgeKey(0, 3), 0).edges)) expect(vertex(loopCut(strip, edgeKey(0, 3), 0).mesh, v)[2]).toBeCloseTo(0.99, 9);
  });

  it('places several loops anywhere on the ring: shares from « Écart » and « Position », kept inside the edge', () => {
    const close = (actual: number[], expected: number[]) => actual.forEach((value, k) => expect(value).toBeCloseTo(expected[k]!, 9));
    close(loopCutShares(3), [0.25, 0.5, 0.75]);
    close(loopCutShares(3, 0.5), [0.375, 0.5, 0.625]);
    close(loopCutShares(1, 0.5, 0.3), [0.3]);
    // Past an end: the group moves back inside (2 % from it), its gaps kept.
    close(loopCutShares(3, 1, 0.9), [0.48, 0.73, 0.98]);
    close(loopCutShares(3, 0.2, 0.01), [0.02, 0.07, 0.12]);
    // Bounds: 5 % at least, the whole edge at most, 16 loops at most.
    close(loopCutShares(2, 0, 0.5), loopCutShares(2, 0.05, 0.5));
    expect(loopCutShares(40)).toHaveLength(LOOP_CUT_MOST);
    const side = sideEdge(cylinder);
    const [first, second] = edgeEnds(side);
    const [low, high] = [vertex(cylinder, first)[1], vertex(cylinder, second)[1]];
    for (const shares of [[0.1, 0.2, 0.9], loopCutShares(4, 0.3, 0.7), loopCutShares(16, 0.05, 0.5)]) {
      const { mesh, edges } = loopCuts(cylinder, side, shares);
      expect(mesh.faces.length).toBe(cylinder.faces.length + 8 * shares.length);
      expect(diagnose(mesh).closed).toBe(true);
      expect(new Set(mesh.faces.map(face => face.id)).size).toBe(mesh.faces.length);
      const heights = [...new Set(verticesOfEdges(edges).map(v => vertex(mesh, v)[1]))].sort((p, q) => p - q);
      close(heights, shares.map(share => low + (high - low) * share).sort((p, q) => p - q));
    }
    // Out of the edge, or two at the same place: refused.
    expect(() => loopCuts(cylinder, side, [0.2, 0.2])).toThrow();
    expect(() => loopCuts(cylinder, side, [0, 0.5])).toThrow();
    expect(() => loopCuts(cylinder, side, [])).toThrow();
  });

  it('cuts several loops at once, evenly spaced, round a cylinder and across a strip', () => {
    const side = sideEdge(cylinder);
    const [first, second] = edgeEnds(side);
    const [low, high] = [vertex(cylinder, first)[1], vertex(cylinder, second)[1]];
    for (const count of [1, 2, 3, 5]) {
      const { mesh, edges } = loopCuts(cylinder, side, count);
      expect(mesh.faces.length).toBe(cylinder.faces.length + 8 * count);
      expect(edges).toHaveLength(8 * count);
      expect(diagnose(mesh).closed).toBe(true);
      expect(new Set(mesh.faces.map(face => face.id)).size).toBe(mesh.faces.length);
      const heights = [...new Set(verticesOfEdges(edges).map(v => Math.round(vertex(mesh, v)[1] * 1e9) / 1e9))].sort((p, q) => p - q);
      const expected = Array.from({ length: count }, (_, i) => Math.round((low + (high - low) * (i + 1) / (count + 1)) * 1e9) / 1e9).sort((p, q) => p - q);
      expect(heights).toEqual(expected);
    }
    // Whatever the vertex order of the strip's ring edges.
    const strip = makeMesh([0, 0, 1, 1, 0, 0, 2, 0, 1, 0, 0, 0, 1, 0, 1, 2, 0, 0], [[3, 1, 4, 0], [1, 5, 2, 4]]);
    const three = loopCuts(strip, edgeKey(0, 3), 3);
    expect(three.edges).toHaveLength(6);
    expect([...new Set(verticesOfEdges(three.edges).map(v => Math.round(vertex(three.mesh, v)[2] * 1e9) / 1e9))].sort()).toEqual([0.25, 0.5, 0.75]);
    // Bounded count.
    expect(loopCuts(cylinder, side, 99).edges).toHaveLength(8 * LOOP_CUT_MOST);
    expect(loopCuts(cylinder, side, Number.NaN).edges).toHaveLength(8);
  });

  it('slides a line of a grid and a loop of a cylinder along their neighbours, one side or the other', () => {
    // A 3 × 3 grid: the line x = −1/6 from z = −0.5 to 0.5 (three edges, four points).
    const grid = plane(1, 1, 3, 3);
    const onLine = (mesh: EditableMesh, v: number) => Math.abs(vertex(mesh, v)[0] + 1 / 6) < 1e-9;
    const line = allEdges(grid).filter(key => edgeEnds(key).every(v => onLine(grid, v)));
    expect(line).toHaveLength(3);
    const xs = (mesh: EditableMesh, moved: number[]) => [...new Set(moved.map(v => Math.round(vertex(mesh, v)[0] * 1e9) / 1e9))];
    const one = slideEdges(grid, line, 0.5);
    expect(one.moved).toHaveLength(4);
    const other = slideEdges(grid, line, -0.5);
    // Half-way to one neighbour column, then to the other: x = −1/3 and 0, whichever the sign picks.
    expect([xs(one.mesh, one.moved), xs(other.mesh, other.moved)].flat().sort()).toEqual([-1 / 3, 0].map(x => Math.round(x * 1e9) / 1e9).sort());
    // Only x changes; faces and other points stay.
    expect(one.mesh.faces).toBe(grid.faces);
    for (let v = 0; v < grid.positions.length / 3; v++) {
      expect(vertex(one.mesh, v)[2]).toBe(vertex(grid, v)[2]);
      if (!one.moved.includes(v)) expect(vertex(one.mesh, v)).toEqual(vertex(grid, v));
    }
    // Bounded to 95 %; 0 changes nothing.
    expect(xs(slideEdges(grid, line, 3).mesh, one.moved)).toHaveLength(1);
    expect(slideEdges(grid, line, 0).mesh).toBe(grid);
    // Three chosen edges meeting at a point: refused.
    const centre = edgeEnds(line[1]!)[0];
    const cross = allEdges(grid).filter(key => edgeEnds(key).includes(centre));
    expect(() => slideEdges(grid, cross, 0.3)).toThrow(/se croisent/);
    // A loop round a cylinder (cut at mid-height): every point of it slides to the same height.
    const { mesh: cut, edges } = loopCut(cylinder, sideEdge(cylinder));
    const slid = slideEdges(cut, edges, 0.5);
    expect(slid.moved).toHaveLength(8);
    const heights = [...new Set(slid.moved.map(v => Math.round(vertex(slid.mesh, v)[1] * 1e9)))];
    expect(heights).toHaveLength(1);
    expect(Math.abs(heights[0]! / 1e9)).toBeCloseTo(0.1, 9);
    expect(diagnose(slid.mesh).closed).toBe(true);
  });

  it('dissolves an edge between two faces and keeps both colours per corner', () => {
    const grid = plane(1, 1, 2, 1);
    expect(grid.faces).toHaveLength(2);
    const coloured: EditableMesh = { ...grid, faces: [{ ...grid.faces[0]!, color: 0xff0000 }, { ...grid.faces[1]!, color: 0x00ff00 }] };
    const shared = edgesOfFaces(grid, [grid.faces[0]!.id]).find(key => edgesOfFaces(grid, [grid.faces[1]!.id]).includes(key))!;
    const { mesh, dissolved } = dissolveEdges(coloured, [shared]);
    expect(dissolved).toBe(1);
    expect(mesh.faces).toHaveLength(1);
    // The shared edge's ends were left on straight borders: dropped, one quad remains.
    expect(mesh.faces[0]!.verts).toHaveLength(4);
    expect(mesh.positions).toHaveLength(12);
    expect(new Set(mesh.faces[0]!.corners)).toEqual(new Set([0xff0000, 0x00ff00]));
    // Same colour: no per-corner colours.
    const plain = dissolveEdges(grid, [shared]);
    expect(plain.mesh.faces[0]!.corners).toBeUndefined();
    // A border edge is left.
    const border = allEdges(grid).find(key => key !== shared)!;
    expect(dissolveEdges(grid, [border]).dissolved).toBe(0);
  });

  it('dissolving the loop it cut gives the cylinder back (same faces count, closed)', () => {
    const { mesh, edges } = loopCut(cylinder, sideEdge(cylinder));
    // A corner bent out of line is kept: only straight mid-points go.
    const bent = { ...mesh, positions: mesh.positions.map((value, i) => (i === mesh.positions.length - 3 ? value + 0.05 : value)) };
    expect(dissolveEdges(bent, edges).mesh.positions.length).toBe(cylinder.positions.length + 3);
    const back = dissolveEdges(mesh, edges);
    expect(back.dissolved).toBe(8);
    expect(back.mesh.faces).toHaveLength(cylinder.faces.length);
    // The loop's vertices go too: the same outlines as before the cut.
    expect(back.mesh.positions).toHaveLength(cylinder.positions.length);
    expect(back.mesh.faces.map(face => face.verts.length)).toEqual(cylinder.faces.map(face => face.verts.length));
    expect(diagnose(back.mesh).closed).toBe(true);
  });
});

describe('agrandir, réduire, inverser (docs/53 § 7.3)', () => {
  // A 4 × 4 grid of quads: 25 points on a 5 × 5 lattice.
  const grid = plane(1, 1, 4, 4);
  const at = (x: number, z: number) => [...new Set(grid.faces.flatMap(face => face.verts))].find(v => Math.abs(vertex(grid, v)[0] - (x / 4 - 0.5)) < 1e-9 && Math.abs(vertex(grid, v)[2] - (z / 4 - 0.5)) < 1e-9)!;

  it('points: one edge further each time; shrinking takes the outer ring back', () => {
    const centre = at(2, 2);
    const one = growSelection(grid, 'vertex', [centre], true);
    expect(one.sort()).toEqual([centre, at(1, 2), at(3, 2), at(2, 1), at(2, 3)].sort());
    const two = growSelection(grid, 'vertex', one, true);
    expect(two).toHaveLength(13);
    expect(growSelection(grid, 'vertex', two, false).sort()).toEqual(one.sort());
    expect(growSelection(grid, 'vertex', [centre], false)).toEqual([]);
  });

  it('faces: grown by a shared corner (diagonals too), shrunk to what touches no unchosen face', () => {
    const corner = grid.faces.find(face => face.verts.includes(at(0, 0)))!.id;
    const block = growSelection(grid, 'face', [corner], true);
    expect(block).toHaveLength(4);
    expect(growSelection(grid, 'face', block, false)).toEqual([corner]);
    expect(growSelection(grid, 'face', block, true)).toHaveLength(9);
    // Everything chosen: shrinking keeps everything (nothing unchosen around).
    const all = grid.faces.map(face => face.id);
    expect(growSelection(grid, 'face', all, false)).toEqual(all);
  });

  it('edges of a cube: grown to the edges meeting it, shrunk back; inverted', () => {
    const cube = buildPrimitive('box', { w: 1, h: 1, d: 1 });
    const edge = allEdges(cube)[0]!;
    const grown = growSelection(cube, 'edge', [edge], true);
    expect(grown).toHaveLength(5);
    expect(growSelection(cube, 'edge', grown, false)).toEqual([edge]);
    expect(invertSelection(cube, 'edge', grown)).toHaveLength(7);
    expect(invertSelection(cube, 'edge', allEdges(cube))).toEqual([]);
    expect(invertSelection(cube, 'face', [cube.faces[0]!.id, cube.faces[1]!.id])).toEqual(cube.faces.slice(2).map(face => face.id));
    expect(invertSelection(cube, 'vertex', [0])).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});
