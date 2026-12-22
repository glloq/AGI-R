// Relief gratuit du kit (lot GR-1, docs/61) : couleurs de sommet ombrées une fois, au maillage.
import { expect, test } from 'vitest';
import { Mesher } from '../src/rendering/kit/mesher';
import { RELIEF_FLOOR, reliefFactor, shadeRelief } from '../src/rendering/kit/relief';

test('le bas d’un objet s’assombrit vers sa base, jamais sous le plafond de noirceur ; le haut garde sa couleur', () => {
  // A 1 m tall box, side face (normal along z): base at −0.5.
  expect(reliefFactor(-0.5, 1, 0)).toBeCloseTo(RELIEF_FLOOR);
  expect(reliefFactor(0.5, 1, 0)).toBe(1);
  expect(reliefFactor(0, 1, 0)).toBe(1);
  for (let y = -0.5; y <= 0.5; y += 0.05) expect(reliefFactor(y, 1, 0)).toBeGreaterThanOrEqual(RELIEF_FLOOR - 1e-9);
  // Monotonic from the base up.
  expect(reliefFactor(-0.4, 1, 0)).toBeGreaterThan(reliefFactor(-0.5, 1, 0));
  // A flat object (2 cm) is not black: its base gets the floor at worst.
  expect(reliefFactor(-0.01, 0.02, 0)).toBeCloseTo(RELIEF_FLOOR);
});

test('les faces tournées vers le haut s’éclaircissent, vers le bas s’assombrissent, les côtés x d’un cran', () => {
  expect(reliefFactor(0.5, 1, 1)).toBeGreaterThan(1);
  expect(reliefFactor(0.5, 1, -1)).toBeLessThan(1);
  expect(reliefFactor(0.5, 1, 0, 1)).toBeLessThan(reliefFactor(0.5, 1, 0, 0));
  expect(RELIEF_FLOOR).toBeGreaterThanOrEqual(0.6);
});

test('shadeRelief garde la teinte (rapport des canaux) et ne change pas la géométrie', () => {
  const body = new Mesher();
  body.box([0, 0, 0], [1, 1, 1], [0.6, 0.3, 0.15]);
  const positions = [...body.positions];
  shadeRelief(body, 1);
  expect(body.positions).toEqual(positions);
  for (let i = 0; i < body.colors.length; i += 3) {
    const [r, g, b] = [body.colors[i]!, body.colors[i + 1]!, body.colors[i + 2]!];
    expect(g / r).toBeCloseTo(0.5);
    expect(b / r).toBeCloseTo(0.25);
    expect(r).toBeGreaterThanOrEqual(0.6 * RELIEF_FLOOR * 0.75 - 1e-9);
  }
});

test('chaque pièce a son propre relief : pied sombre, haut clair, ombre sous une pièce posée dessus', () => {
  const shaded = (withTop: boolean) => {
    const body = new Mesher();
    // A leg from 1 to 2 m up (out of reach of the ground shade), then a table top over it.
    body.box([0, 0, 0], [0.1, 1, 0.1], [0.5, 0.5, 0.5]);
    if (withTop) body.box([0, 0.55, 0], [1, 0.1, 1], [0.5, 0.5, 0.5]);
    shadeRelief(body, 4);
    const side = (y: number) => {
      for (let i = 0; i < 36 * 3; i += 3) if (body.positions[i + 1] === y && Math.abs(body.normals[i + 2]!) > 0.5) return body.colors[i]!;
      throw new Error('sommet introuvable');
    };
    return { foot: side(-0.5), head: side(0.5) };
  };
  const alone = shaded(false);
  expect(alone.head).toBeGreaterThan(0.5);
  expect(alone.foot).toBeLessThan(0.4);
  expect(shaded(true).head).toBeLessThan(alone.head * 0.7);
  // Never under the ceiling of blackness of the whole object.
  expect(alone.foot).toBeGreaterThanOrEqual(0.5 * RELIEF_FLOOR - 1e-6);
});
