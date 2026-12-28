import { describe, expect, it } from 'vitest';
import { addCurvePoint, curveGrid, drawnFrom, fitCurve, moveCurvePoint, removeCurvePoint, strokeGrid } from '../src/content/animation/draw-curve';
import { DRAWN, ease, easings, type DrawnCurve } from '../src/content/animation/easing';
import { animationsSchema } from '../src/content/animation/schema';
import { motionEase, setEase, type AnimateStep } from '../src/content/motion-edit';
import { trackValueAt } from '../src/runtime/animation/compile';

const instants = Array.from({ length: 1001 }, (_, index) => index / 1000);

describe('courbe dessinée (docs/227)', () => {
  it('passe par ses points, part de 0, arrive à 1, sans jamais dépasser deux points voisins', () => {
    const curve: DrawnCurve = [[0.2, 0.9], [0.4, 0.5], [0.41, 1.4], [0.8, -0.3]];
    expect(ease(curve, 0)).toBe(0);
    expect(ease(curve, 1)).toBe(1);
    for (const [t, v] of curve) expect(ease(curve, t)).toBeCloseTo(v, 9);
    const all: DrawnCurve = [[0, 0], ...curve, [1, 1]];
    for (const t of instants) {
      const next = Math.max(1, all.findIndex(point => point[0] >= t));
      const [low, high] = [all[next - 1]![1], all[next]![1]].sort((a, b) => a - b) as [number, number];
      expect(ease(curve, t)).toBeGreaterThanOrEqual(low - 1e-9);
      expect(ease(curve, t)).toBeLessThanOrEqual(high + 1e-9);
    }
  });

  it('part de l’allure choisie avant, qu’on reconnaît', () => {
    for (const kind of easings) {
      if (kind === 'step') continue;
      const curve = drawnFrom(kind);
      expect(curve.length).toBeLessThanOrEqual(DRAWN.points);
      expect(curve.length).toBeGreaterThan(0);
      for (const t of instants) expect(Math.abs(ease(curve, t) - ease(kind, t)), `${kind} à ${t}`).toBeLessThan(0.06);
    }
  });

  it('un trait dans un sens ou dans l’autre n’écrit que le temps qu’il couvre', () => {
    const grid = curveGrid('linear');
    const there = strokeGrid(grid, [0.3, 1.2], [0.6, 1.2]);
    expect(strokeGrid(grid, [0.6, 1.2], [0.3, 1.2])).toEqual(there);
    expect(there[20]).toBeCloseTo(0.2);
    expect(there[45]).toBeCloseTo(1.2);
    expect(there[80]).toBeCloseTo(0.8);
    expect([there[0], there[100]]).toEqual([0, 1]);
    expect(ease(fitCurve(there), 0.45)).toBeCloseTo(1.2, 1);
  });

  it('un point ne passe jamais ses voisins ; 16 au plus, un au moins', () => {
    const curve: DrawnCurve = [[0.3, 0.2], [0.6, 0.8]];
    expect(moveCurvePoint(curve, 0, 0.9, 5)).toEqual([[0.59, DRAWN.high], [0.6, 0.8]]);
    expect(addCurvePoint(curve, 0.45, 1.2)).toEqual([[0.3, 0.2], [0.45, 1.2], [0.6, 0.8]]);
    expect(addCurvePoint(curve, 0.301, 1)).toBeTypeOf('string');
    expect(addCurvePoint(Array.from({ length: 16 }, (_, i) => [(i + 1) / 20, 0]), 0.95, 1)).toBeTypeOf('string');
    expect(removeCurvePoint(curve, 0)).toEqual([[0.6, 0.8]]);
    expect(removeCurvePoint([[0.5, 0.5]], 0)).toBeTypeOf('string');
  });

  it('se garde dans le niveau et se joue dans l’animation', () => {
    const clip = (ease: unknown) => ({ clips: [{ id: 'c', label: 'C', duration: 2, tracks: [{ id: 'k', type: 'keys', targets: ['a'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 2, v: [0, 1, 0], ease }] }] }], cameras: [] });
    const parsed = animationsSchema.parse(clip([[0.5, 1.3]]));
    const track = parsed.clips[0]!.tracks[0]!;
    expect(track.type === 'keys' && trackValueAt(track, 1)).toEqual([0, 1.3, 0]);
    // Des points qui reculent, trop loin, trop nombreux ou absents : refusés.
    for (const bad of [[[0.5, 0], [0.4, 1]], [[0.5, 9]], [], Array.from({ length: 17 }, (_, i) => [(i + 1) / 20, 0]), [[0, 0]]]) expect(animationsSchema.safeParse(clip(bad)).success).toBe(false);
  });

  it('une réaction garde l’allure dessinée d’un mouvement', () => {
    const step = { do: 'animate', entity: 'a', tracks: [{ property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [0, 1, 0] }, { t: 2, v: [0, 0, 0] }] }] } as AnimateStep;
    expect(motionEase(setEase(step, [[0.5, 0.9]]))).toEqual([[0.5, 0.9]]);
    expect(motionEase(setEase(step, 'linear'))).toBe('linear');
  });
});
