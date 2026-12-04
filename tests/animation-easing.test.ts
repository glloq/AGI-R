import { expect, test } from 'vitest';
import { channels, ease, easingPath, easings, hash, hexColor, lerpAngle, lerpColor, slerpEuler } from '../src/content/animation/easing';
import { behaviour, behaviours, reader } from '../src/content/animation/behaviours';
import { properties } from '../src/content/animation/properties';
import { foldTime, sampleKeys, staggerOffset } from '../src/runtime/animation/compile';

test('chaque interpolation part de 0, arrive à 1 et reste bornée hors du segment', () => {
  for (const kind of easings) {
    expect(ease(kind, -1)).toBe(0);
    expect(ease(kind, 0)).toBe(0);
    expect(ease(kind, 1)).toBe(1);
    expect(ease(kind, 2)).toBe(1);
  }
  expect(ease('step', 0.99)).toBe(0);
  expect(ease('linear', 0.25)).toBe(0.25);
  expect(ease('ease-in', 0.5)).toBeLessThan(0.5);
  expect(ease('ease-out', 0.5)).toBeGreaterThan(0.5);
  expect(ease('ease-in-out', 0.5)).toBeCloseTo(0.5, 9);
  expect(ease('smoothstep', 0.5)).toBeCloseTo(0.5, 9);
  expect(ease('sine', 0.5)).toBeCloseTo(0.5, 9);
  // Elastic overshoots, bounce never does.
  expect(Math.max(...Array.from({ length: 50 }, (_, i) => ease('elastic', i / 50)))).toBeGreaterThan(1);
  expect(Math.max(...Array.from({ length: 50 }, (_, i) => ease('bounce', i / 50)))).toBeLessThanOrEqual(1);
});

test('un angle suit le sens demandé : tel quel, au plus court, horaire ou anti-horaire', () => {
  expect(lerpAngle(0, 270, 0.5)).toBe(135);
  expect(lerpAngle(0, 270, 0.5, 'short')).toBe(-45);
  expect(lerpAngle(0, 90, 0.5, 'cw')).toBe(-135);
  expect(lerpAngle(0, -90, 0.5, 'ccw')).toBe(135);
  expect(lerpAngle(350, 10, 0.5, 'short')).toBe(360);
});

test('slerp tourne par le plus court chemin et retrouve ses extrémités', () => {
  const from = [0, 0, 0];
  const to = [0, 90, 0];
  expect(slerpEuler(from, to, 0)[1]).toBeCloseTo(0, 6);
  expect(slerpEuler(from, to, 1)[1]).toBeCloseTo(90, 6);
  expect(slerpEuler(from, to, 0.5)[1]).toBeCloseTo(45, 6);
  const mixed = slerpEuler([10, 20, 30], [40, -50, 60], 0.5);
  expect(mixed.every(Number.isFinite)).toBe(true);
});

test('les couleurs se mélangent canal par canal', () => {
  expect(lerpColor('#000000', '#ffffff', 0.5)).toBe('#808080');
  expect(lerpColor('#ff0000', '#0000ff', 0)).toBe('#ff0000');
  expect(lerpColor('#ff0000', '#0000ff', 1)).toBe('#0000ff');
});

test('le tirage pseudo-aléatoire est déterministe et bien réparti', () => {
  expect(hash(3, 7)).toBe(hash(3, 7));
  expect(hash(3, 7)).not.toBe(hash(3, 8));
  const values = Array.from({ length: 1000 }, (_, index) => hash(42, index));
  expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...values)).toBeLessThan(1);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  expect(mean).toBeGreaterThan(0.45);
  expect(mean).toBeLessThan(0.55);
});

test('le temps d’un clip se replie selon sa boucle', () => {
  expect(foldTime(0.5, 2, 'none', 2)).toBe(0.5);
  expect(foldTime(3, 2, 'none', 2)).toBe(2);
  expect(foldTime(2.5, 2, 'loop', Infinity)).toBe(0.5);
  expect(foldTime(2.5, 2, 'ping-pong', Infinity)).toBe(1.5);
  expect(foldTime(4.5, 2, 'ping-pong', Infinity)).toBe(0.5);
  // A finite number of plays ends on the last value: the end for a loop, start or end for a ping-pong.
  expect(foldTime(9, 2, 'loop', 6)).toBe(2);
  expect(foldTime(9, 2, 'ping-pong', 6)).toBe(2);
  expect(foldTime(9, 2, 'ping-pong', 4)).toBe(0);
});

test('les clés s’évaluent par recherche avec curseur, dans n’importe quel ordre de temps', () => {
  const source = { kind: 'keys' as const, times: [0, 1, 2, 4], values: [0, 10, 10, 30], eases: ['linear', 'linear', 'step', 'linear'] as const, turn: undefined, smooth: false, cursor: 0 };
  const out: number[] = [];
  const sample = (t: number) => sampleKeys(source as never, t, out);
  expect(sample(-1)).toBe(0);
  expect(sample(0.5)).toBe(5);
  expect(sample(3)).toBe(20);
  expect(sample(1.5)).toBe(10);
  expect(sample(0.25)).toBe(2.5);
  expect(sample(9)).toBe(30);
  const vectors = { kind: 'keys' as const, times: [0, 2], values: [[0, 0, 0], [2, 4, 6]], eases: ['linear', 'linear'] as const, turn: undefined, smooth: false, cursor: 0 };
  expect(sampleKeys(vectors as never, 1, out)).toEqual([1, 2, 3]);
});

test('le décalage entre cibles : fixe, progressif, alterné, tiré au sort', () => {
  expect([0, 1, 2, 3].map(index => staggerOffset({ mode: 'fixed', step: 0.5 }, index))).toEqual([0, 0.5, 1, 1.5]);
  expect([0, 1, 2, 3].map(index => staggerOffset({ mode: 'progressive', step: 0.5 }, index))).toEqual([0, 0.5, 1.5, 3]);
  expect([0, 1, 2, 3].map(index => staggerOffset({ mode: 'alternate', step: 0.5 }, index))).toEqual([0, 0.5, 0, 0.5]);
  const random = [0, 1, 2, 3].map(index => staggerOffset({ mode: 'random', step: 2, seed: 5 }, index));
  expect(random).toEqual([0, 1, 2, 3].map(index => staggerOffset({ mode: 'random', step: 2, seed: 5 }, index)));
  expect(random.every(value => value >= 0 && value < 2)).toBe(true);
  expect(new Set(random).size).toBe(4);
});

test('chaque comportement est une fonction pure du temps, du type de sa propriété', () => {
  for (const definition of behaviours) {
    const params = reader(definition, {});
    for (const t of [0, 0.37, 1, 12.5, 3600]) {
      const value = definition.evaluate(params, t);
      expect(definition.evaluate(params, t)).toEqual(value);
      if (definition.type === 'number') expect(typeof value).toBe('number');
      else if (definition.type === 'color') expect(value).toMatch(/^#[0-9a-f]{6}$/);
      else expect((value as number[]).length).toBe(definition.type === 'vec2' ? 2 : 3);
      if (Array.isArray(value)) expect(value.every(Number.isFinite)).toBe(true);
    }
    // A behaviour fits at least one procedural property of its type.
    expect(Object.values(properties).some(property => property.procedural && property.type === definition.type)).toBe(true);
  }
});

test('clignotement, pulsation et rotation indexée donnent les valeurs attendues', () => {
  const blink = behaviour('blink')!;
  const p = reader(blink, { period: 1, duty: 0.25, low: 0, high: 2 });
  expect(blink.evaluate(p, 0.1)).toBe(2);
  expect(blink.evaluate(p, 0.3)).toBe(0);
  expect(blink.evaluate(p, 1.2)).toBe(2);
  const pulse = behaviour('pulse')!;
  const q = reader(pulse, { period: 2, low: 0, high: 1 });
  expect(pulse.evaluate(q, 0)).toBeCloseTo(0, 9);
  expect(pulse.evaluate(q, 1)).toBeCloseTo(1, 9);
  const index = behaviour('index')!;
  const r = reader(index, { axis: 'y', step: 90, move: 1, dwell: 1 });
  expect(index.evaluate(r, 1.5)).toEqual([0, 90, 0]);
  expect(index.evaluate(r, 3.5)).toEqual([0, 180, 0]);
  // Fast strong flashes are flagged; reduced animations then show the steady value.
  expect(blink.flashing!(reader(blink, { period: 0.2 }))).toBe(true);
  expect(blink.flashing!(reader(blink, { period: 1 }))).toBe(false);
  expect(blink.calm!(reader(blink, { period: 0.2, high: 1.5 }))).toBe(1.5);
});

test('une couleur se lit et se mélange sans expression régulière, quelle que soit la casse', () => {
  for (const color of ['#000000', '#ffffff', '#FF8a1E', '#2f7bff', '#0a0B0c', '#f0e1D2']) {
    expect(hexColor(color)).toBe(Number.parseInt(color.slice(1), 16));
    expect(channels(color)).toEqual([1, 3, 5].map(at => Number.parseInt(color.slice(at, at + 2), 16)));
  }
  // Every share gives a well-formed colour, each channel between its two ends.
  for (let step = 1; step < 40; step++) {
    const mixed = lerpColor('#ff8a1e', '#2f7bff', step / 40);
    expect(mixed).toMatch(/^#[0-9a-f]{6}$/);
    const [r, g, b] = channels(mixed);
    expect(r).toBe(Math.round(0xff + (0x2f - 0xff) * step / 40));
    expect(g).toBe(Math.round(0x8a + (0x7b - 0x8a) * step / 40));
    expect(b).toBe(Math.round(0x1e + (0xff - 0x1e) * step / 40));
  }
});

test('un comportement écrit son vecteur dans le tampon donné, avec les mêmes valeurs que sans tampon', () => {
  for (const definition of behaviours) {
    if (definition.type !== 'vec2' && definition.type !== 'vec3') continue;
    const params = reader(definition, {});
    const out: number[] = [];
    for (const t of [0, 0.37, 1.5, 12.25]) {
      const fresh = definition.evaluate(params, t) as readonly number[];
      expect(definition.evaluate(params, t, out), definition.id).toBe(out);
      expect([...out], definition.id).toEqual([...fresh]);
    }
  }
});

test('la courbe dessinée d’une interpolation tient dans sa boîte, part du départ et arrive à l’arrivée', () => {
  const [width, height, pad] = [46, 26, 3];
  for (const kind of easings) {
    const { d, y0, y1 } = easingPath(kind, width, height, pad);
    const numbers = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    expect(numbers.every(value => value >= 0 && value <= width), kind).toBe(true);
    // Time runs to the right, the value goes up: the end line is above the start line.
    expect(y1, kind).toBeLessThan(y0);
    expect(d.startsWith(`M${pad} ${y0}`), kind).toBe(true);
    expect(d.endsWith(kind === 'step' ? `V${y1}` : `L${width - pad} ${y1}`), kind).toBe(true);
  }
  // A step is two straight strokes; an overshoot leaves room above the end value.
  expect(easingPath('step', width, height, pad).d).toBe('M3 23H43V3');
  expect(easingPath('linear', width, height, pad).y1).toBe(pad);
  expect(easingPath('elastic', width, height, pad).y1).toBeGreaterThan(pad + 3);
});
