import { describe, expect, it } from 'vitest';
import type { Entity } from '../src/content/room';
import type { Cable, TubePoint } from '../src/content/route-schema';
import { routeIssues } from '../src/content/route-schema';
import {
  faceAxis, insertTubePoint, newTubeId, removeTubePoint, squareLeg, squareTube, surfaceHit, tubeAt, tubeLength, tubePointAt, tubeTooClose,
} from '../src/content/tube-route';

const box = (id: string, position: [number, number, number], size: [number, number, number], angle?: number) =>
  ({ id, type: 'block', position, size, ...(angle ? { angle } : {}) }) as unknown as Entity;

describe('tube placing (docs/55 § 5, T1)', () => {
  const floor = box('sol', [0, -0.05, 0], [8, 0.1, 6]);
  const wall = box('mur-ouest', [-4, 1.4, 0], [0.15, 2.8, 6]);
  const crate = box('caisse', [1, 0.5, 0], [1, 1, 1]);

  it('finds the nearest surface and its face', () => {
    const down = surfaceHit([floor, crate], [1, 5, 0], [0, -1, 0])!;
    expect(down.entity.id).toBe('caisse');
    expect(down.face).toBe(3);
    expect(down.at[1]).toBeCloseTo(1);
    const west = surfaceHit([floor, wall], [0, 1, 0], [-1, 0, 0])!;
    expect(west.entity.id).toBe('mur-ouest');
    expect(west.face).toBe(1);
    expect(west.at[0]).toBeCloseTo(-3.925);
    expect(surfaceHit([floor], [0, 5, 0], [0, 1, 0])).toBeUndefined();
  });

  it('gives no face on a turned box side, the top keeps its face', () => {
    const turned = box('meuble', [0, 0.5, 0], [1, 1, 1], 30);
    const side = surfaceHit([turned], [3, 0.5, 0], [-1, 0, 0])!;
    expect(side.face).toBeUndefined();
    expect(Math.hypot(...side.normal)).toBeCloseTo(1);
    expect(surfaceHit([turned], [0, 3, 0], [0, -1, 0])!.face).toBe(3);
  });

  it('puts the centre a radius off the surface, snapped along it', () => {
    const hit = surfaceHit([wall], [0, 1.13, 0.27], [-1, 0, 0])!;
    const at = tubePointAt(hit, 0.02, 0.1);
    expect(at).toEqual([-3.905, 1.1, 0.3, 1]);
  });

  it('runs a pipe at right angles from the floor up a wall', () => {
    const from: TubePoint = [0, 0.04, 0, 3];
    const to: TubePoint = [-3.885, 1, 2, 1];
    const leg = squareLeg(from, to);
    expect(leg.at(-1)).toEqual(to);
    // Along the floor, then up the wall: every part along one axis.
    const all = [from, ...leg];
    for (let i = 1; i < all.length; i++) {
      const moved = [0, 1, 2].filter(axis => Math.abs(all[i]![axis]! - all[i - 1]![axis]!) > 1e-6);
      expect(moved).toHaveLength(1);
    }
    expect(leg.slice(0, -1).every(point => point[3] === 3)).toBe(true);
    expect(leg.at(-2)![1]).toBeCloseTo(0.04);
    expect(squareLeg(from, from)).toEqual([]);
  });

  it('keeps a pipe on its wall between two points of the same wall', () => {
    const leg = squareLeg([-3.885, 0.5, -2, 1], [-3.885, 2, 1, 1]);
    expect(leg).toHaveLength(2);
    expect(leg[0]![3]).toBe(1);
    expect(leg[0]![0]).toBeCloseTo(-3.885);
  });

  it('finds the tube under a ray, and edits its points', () => {
    const cable: Cable = { id: 'cable-1', profile: 'cable', color: 'black', radius: 0.012, sag: 0, look: 'bare', points: [[0, 2, 0], [2, 2, 0], [2, 2, 2]] };
    const found = tubeAt([cable], [1, 5, 0.01], [0, -1, 0])!;
    expect(found.tube.id).toBe('cable-1');
    expect(found.segment).toBe(0);
    expect(tubeAt([cable], [1, 5, 0.5], [0, -1, 0])).toBeUndefined();
    const more = insertTubePoint(cable.points, 0, found.at);
    expect(more).toHaveLength(4);
    expect(removeTubePoint(more, 1)).toEqual(cable.points);
    expect(removeTubePoint([[0, 0, 0], [1, 0, 0]], 0)).toBeUndefined();
    expect(tubeLength(cable.points)).toBeCloseTo(4);
    expect(tubeTooClose([[0, 0, 0], [0.01, 0, 0]])).toBe(true);
    expect(newTubeId([{ id: 'cable-1' }, { id: 'tuyau-1' }], 'cable')).toBe('cable-2');
    expect(newTubeId([], 'pipe')).toBe('tuyau-1');
    expect(faceAxis(6)).toBe(2);
  });

  it('keeps the face of an inserted point on a mounted part', () => {
    const points: TubePoint[] = [[0, 0.04, 0, 3], [2, 0.04, 0, 3]];
    expect(insertTubePoint(points, 0, [1, 0.04, 0])[1]).toEqual([1, 0.04, 0, 3]);
  });

  it('gives points the schema accepts', () => {
    const leg = squareLeg([0, 0.04, 0, 3], [-3.885, 1, 2, 1]);
    const pipe = { id: 'tuyau-1', profile: 'pipe', points: [[0, 0.04, 0, 3], ...leg] };
    expect(routeIssues([pipe])).toEqual([]);
  });

  it('redresse un tuyau après un point déplacé : coudes, rien de trop proche, pas de point inutile', () => {
    const square: TubePoint[] = [[-2, 1, 0, 1], [0, 1, 0], [0, 1, 2, 5]];
    // Already square: the same array.
    expect(squareTube(square)).toBe(square);
    // The middle corner dragged off the axes: each askew part gets its corners, all on the axes.
    const moved = squareTube([square[0]!, [0.5, 1.2, 0.8], square[2]!]);
    for (let i = 1; i < moved.length; i++) expect([0, 1, 2].filter(axis => Math.abs(moved[i]![axis]! - moved[i - 1]![axis]!) > 1e-9)).toHaveLength(1);
    expect(moved[0]).toEqual(square[0]);
    expect(moved.at(-1)).toEqual(square[2]);
    expect(tubeTooClose(moved)).toBe(false);
    // A 1 cm jog: the corner is dropped rather than refused (the part stays very slightly askew).
    expect(squareTube([[0, 1, 0], [2, 1, 0.01]])).toEqual([[0, 1, 0], [2, 1, 0.01]]);
    // A point in the middle of a straight run in the air is dropped; one laid on a surface stays.
    expect(squareTube([[0, 1, 0], [1, 1, 0], [2, 1, 0], [2, 1, 1.5]].map(p => p as TubePoint).concat([[3, 1, 2.5]]))).not.toContainEqual([1, 1, 0]);
    expect(squareTube([[0, 1, 0, 3], [1, 1, 0, 6], [2, 1, 0, 3], [3, 1, 1]])).toContainEqual([1, 1, 0, 6]);
  });
});

