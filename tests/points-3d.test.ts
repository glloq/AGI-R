import { describe, expect, it } from 'vitest';
import { alongAxis, grabAt, heldOn, lockOf, middleOf, nudgeOf, onAxis, onLevel, toggledLock } from '../src/content/points-3d';
import { pointMarks, POINT_COLORS } from '../src/apps/point-marks';

describe('modèle unique de points 3D (POINTS-1)', () => {
  it('flèches sur X et Z, Page sur Y, 5 cm ou 1 cm avec Alt', () => {
    expect(nudgeOf({ key: 'ArrowRight' })).toEqual({ axis: 0, delta: 0.05 });
    expect(nudgeOf({ key: 'ArrowUp' })).toEqual({ axis: 2, delta: -0.05 });
    expect(nudgeOf({ key: 'PageUp', altKey: true })).toEqual({ axis: 1, delta: 0.01 });
    expect(nudgeOf({ key: 'a' })).toBeUndefined();
  });

  it('X, Y ou Z tient le point sur un axe ; la même touche le libère', () => {
    expect(lockOf('Y')).toBe(1);
    expect(lockOf('q')).toBeUndefined();
    expect(toggledLock(undefined, 2)).toBe(2);
    expect(toggledLock(2, 2)).toBeUndefined();
    expect(heldOn([1, 2, 3], [4, 5, 6], 0)).toEqual([4, 2, 3]);
    expect(heldOn([1, 2, 3], [4, 5, 6], undefined)).toEqual([4, 5, 6]);
  });

  it('lit le rayon sur un axe et sur un plan, sur la grille de 5 cm', () => {
    // A ray straight down at x = 1.02: on the X axis through the origin, x = 1.
    expect(alongAxis([1.02, 5, 0], [0, -1, 0], [0, 0, 0], 0)).toBe(1);
    expect(onAxis([1.02, 5, 0], [0, -1, 0], [0, 0, 0], 0)).toEqual([1, 0, 0]);
    expect(alongAxis([0, 5, 0], [1, 0, 0], [0, 0, 0], 0)).toBeUndefined();
    expect(onLevel([0.51, 3, 0.26], [0, -1, 0], 1)).toEqual([0.5, 0.25]);
  });

  it('un point gagne sur le « + » ; le « + » ajoute le point après sa partie', () => {
    const points = [[0, 0, 0], [2, 0, 0], [2, 0, 2]] as const;
    const middles = [middleOf(points, 0), middleOf(points, 1)];
    const project = (at: readonly [number, number, number]) => [at[0] * 100, at[2] * 100] as const;
    expect(grabAt(points, middles, project, 205, 3)).toEqual({ index: 1 });
    expect(grabAt(points, middles, project, 100, 0)).toEqual({ index: 1, insert: 0 });
    expect(grabAt(points, undefined, project, 100, 0)).toBeUndefined();
  });

  it('même aspect partout : point choisi orange, « + » bleus, boules ou croix', () => {
    const marks = pointMarks(true);
    marks.points([[0, 0, 0], [1, 0, 0]], 1, 0.1);
    expect(marks.balls.map(item => item.color)).toEqual([POINT_COLORS.point, POINT_COLORS.hot, POINT_COLORS.plus]);
    const crosses = pointMarks(false);
    crosses.points([[0, 0, 0], [1, 0, 0]], undefined, 0.1, false);
    expect(crosses.balls).toHaveLength(0);
    expect(crosses.lines).toHaveLength(2);
  });
});

it('un « + » absent (côté trop court à l’écran) ne prend pas le clic et garde le rang des autres', () => {
  const flat = (at: readonly [number, number, number]) => [at[0], at[2]] as const;
  const points = [[0, 0, 0], [40, 0, 0], [240, 0, 0]] as const;
  expect(grabAt(points, [undefined, [140, 0, 0]], flat, 20, 0)).toBeUndefined();
  expect(grabAt(points, [undefined, [140, 0, 0]], flat, 140, 0)).toEqual({ index: 2, insert: 1 });
});
