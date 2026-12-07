// Aperçu du couteau (docs/53 § 7.3 quinquies) : les arêtes qu'une coupe ferait, le mesh inchangé ;
// mêmes règles que la coupe elle-même.
import { describe, expect, it } from 'vitest';
import { knifeCut, knifeSegments } from '../src/geometry/edges';
import { edgeEnds, vertex } from '../src/geometry/mesh';
import { buildPrimitive } from '../src/geometry/primitives';

const key = (p: readonly number[]) => p.map(value => value.toFixed(6)).join(',');
const segmentKey = (a: readonly number[], b: readonly number[]) => [key(a), key(b)].sort().join('|');

describe('knifeSegments', () => {
  it('donne exactement les arêtes que knifeCut ferait, sans toucher au mesh', () => {
    const cube = buildPrimitive('box');
    const before = JSON.stringify(cube);
    for (const plane of [
      { point: [0, 0, 0] as const, normal: [1, 0, 0] as const },
      { point: [0.05, 0, 0] as const, normal: [1, 0.3, 0.2] as const },
    ]) {
      const segments = knifeSegments(cube, { point: [...plane.point], normal: [...plane.normal] });
      const cut = knifeCut(cube, { point: [...plane.point], normal: [...plane.normal] });
      expect(segments.length).toBe(cut.edges.length);
      const made = cut.edges.map(edge => {
        const [a, b] = edgeEnds(edge);
        return segmentKey(vertex(cut.mesh, a), vertex(cut.mesh, b));
      }).sort();
      expect(segments.map(([a, b]) => segmentKey(a, b)).sort()).toEqual(made);
    }
    expect(JSON.stringify(cube)).toBe(before);
  });

  it('suit `keep` et `faces` comme la coupe ; un plan qui ne traverse rien ne donne rien', () => {
    const cube = buildPrimitive('box');
    const plane = { point: [0, 0, 0] as [number, number, number], normal: [1, 0, 0] as [number, number, number] };
    expect(knifeSegments(cube, plane, { keep: point => point[1] > 0 })).toHaveLength(knifeCut(cube, plane, { keep: point => point[1] > 0 }).edges.length);
    expect(knifeSegments(cube, plane, { faces: [cube.faces[0]!.id] }).length).toBeLessThanOrEqual(1);
    expect(knifeSegments(cube, { point: [5, 0, 0], normal: [1, 0, 0] })).toEqual([]);
  });
});
