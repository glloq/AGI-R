import { describe, expect, test } from 'vitest';
import { setKeyComponent } from '../src/content/animation/edit';
import { properties, validValue } from '../src/content/animation/properties';
import type { AnimationTrack } from '../src/content/animation/schema';
import { trackValueAt } from '../src/runtime/animation/compile';
import { curveComponents, curveRange, trackCurves } from '../src/runtime/animation/track-curves';

/** Curves of a keys track in « Animer » (docs/39 § 10.5): drawn as played, keys set by their points. */
type KeysTrack = Extract<AnimationTrack, { type: 'keys' }>;
const track = (property: KeysTrack['property'], keys: KeysTrack['keys'], more: Partial<KeysTrack> = {}): KeysTrack =>
  ({ id: 'piste', type: 'keys', enabled: true, targets: ['porte'], property, keys, ...more });

describe('courbes d’une piste de clés', () => {
  test('une courbe par nombre de la valeur ; aucune pour oui / non ou une couleur', () => {
    expect(curveComponents({ property: 'light.intensity' })).toBe(1);
    expect(curveComponents({ property: 'uv.offset' })).toBe(2);
    expect(curveComponents({ property: 'motion.offset' })).toBe(3);
    expect(curveComponents({ property: 'visible' })).toBe(0);
    expect(curveComponents({ property: 'material.color' })).toBe(0);
    expect(trackCurves(track('visible', [{ t: 0, v: true }]), 2)).toEqual([]);
    expect(trackCurves(track('light.intensity', [{ t: 0, v: 1 }]), 0)).toEqual([]);
  });

  test('chaque point est la valeur que le moteur joue : arrivées, palier dessiné droit, trajectoire lissée', () => {
    const lift = track('motion.offset', [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [0, 2, 0], ease: 'ease-in-out' }, { t: 1.5, v: [1, 2, 0], ease: 'step' }, { t: 3, v: [1, 0, -1], ease: 'bounce' }], { path: 'smooth' });
    const curves = trackCurves(lift, 4);
    expect(curves.map(curve => curve.component)).toEqual([0, 1, 2]);
    for (const curve of curves) {
      for (const [t, value] of curve.points) expect(value, `${curve.component} à ${t}`).toBeCloseTo((trackValueAt(lift, t) as number[])[curve.component]!, 9);
      // Every key has its point, at its exact value.
      for (const key of lift.keys) expect(curve.points.find(([t]) => t === key.t)![1]).toBeCloseTo((key.v as number[])[curve.component]!, 9);
    }
    // The « Palier » at 1.5 s: a point just before it, still at the value before (the step drawn upright).
    const x = curves[0]!.points;
    const step = x.findIndex(([t]) => t === 1.5);
    expect(x[step - 1]![0]).toBeCloseTo(1.4999, 4);
    expect(x[step - 1]![1]).toBeCloseTo(0, 9);
    expect(x[step]![1]).toBe(1);
    // Held after the last key, to the end of the clip.
    expect(x[x.length - 1]).toEqual([4, 1]);
  });

  test('l’échelle couvre les valeurs avec une marge ; une courbe plate a une marge minimale', () => {
    const curves = trackCurves(track('light.intensity', [{ t: 0, v: 0 }, { t: 1, v: 2, ease: 'elastic' }]), 1);
    const [low, high] = curveRange(curves, 0.25);
    const values = curves[0]!.points.map(([, value]) => value);
    expect(low).toBeLessThan(Math.min(...values));
    expect(high).toBeGreaterThan(Math.max(...values));
    expect(curveRange(trackCurves(track('light.intensity', [{ t: 0, v: 1 }]), 1), 0.25)).toEqual([0.75, 1.25]);
    expect(curveRange([], 0.5)).toEqual([-0.5, 0.5]);
  });
});

describe('un point de clé glissé règle sa valeur', () => {
  test('au pas de la propriété (Ctrl : un dixième), dans ses bornes ; l’instant et l’arrivée restent', () => {
    const key = { t: 0.5, v: 1, ease: 'sine' as const };
    expect(setKeyComponent(key, 'light.intensity', 0, 1.73)).toEqual({ t: 0.5, v: 1.75, ease: 'sine' });
    expect(setKeyComponent(key, 'light.intensity', 0, 1.733, true).v).toBe(1.735);
    expect(setKeyComponent(key, 'light.intensity', 0, 9).v).toBe(4);
    expect(setKeyComponent(key, 'light.intensity', 0, -3).v).toBe(0);
    expect(setKeyComponent(key, 'material.opacity', 0, 0.42).v).toBe(0.4);
    // A number has one component only; a value not a number changes nothing.
    expect(setKeyComponent(key, 'light.intensity', 1, 3)).toBe(key);
    expect(setKeyComponent(key, 'light.intensity', 0, Number.NaN)).toBe(key);
  });

  test('un vecteur : un axe seul ; rotation au degré ; échelle jamais sous son minimum ; oui / non et couleur intacts', () => {
    const offset = { t: 1, v: [0.5, 1, -2] as number[] };
    expect(setKeyComponent(offset, 'motion.offset', 1, 1.53).v).toEqual([0.5, 1.55, -2]);
    expect(setKeyComponent(offset, 'transform.rotation', 2, 44.6).v).toEqual([0.5, 1, 45]);
    expect(setKeyComponent(offset, 'transform.rotation', 2, 44.66, true).v).toEqual([0.5, 1, 44.7]);
    expect(setKeyComponent({ t: 0, v: [1, 1, 1] }, 'transform.scale', 0, -5).v).toEqual([0.01, 1, 1]);
    expect(offset.v).toEqual([0.5, 1, -2]);
    expect(setKeyComponent(offset, 'motion.offset', 3, 1)).toBe(offset);
    const shown = { t: 0, v: true };
    expect(setKeyComponent(shown, 'visible', 0, 1)).toBe(shown);
    const tint = { t: 0, v: '#ff0000' };
    expect(setKeyComponent(tint, 'material.color', 0, 1)).toBe(tint);
  });

  test('où que le pointeur aille, la valeur reste valide pour la propriété', () => {
    for (const id of ['light.intensity', 'material.emission', 'material.opacity', 'model.part', 'motion.offset', 'transform.rotation', 'transform.scale', 'uv.offset'] as const) {
      const property = properties[id];
      const size = property.type === 'vec3' ? 3 : property.type === 'vec2' ? 2 : 1;
      const start = size === 1 ? property.neutral : Array.from({ length: size }, () => (id === 'transform.scale' ? 1 : 0));
      for (let i = 0; i < 60; i++) {
        const component = i % size;
        const wild = Math.sin(i * 1.7) * 10 ** (i % 6) * (i % 4 === 0 ? -1 : 1);
        const key = setKeyComponent({ t: 0, v: start as number | number[] }, id, component, wild, i % 3 === 0);
        expect(validValue(id, key.v), `${id} ${wild}`).toBe(true);
      }
    }
  });
});
