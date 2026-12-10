import { describe, expect, it } from 'vitest';
import { PAINT_PRESETS, presetOf } from '../src/content/route-presets';
import { barrierSchema, type Barrier } from '../src/content/route-schema';
import { withSolidBodies } from '../src/content/tube-solid';
import { PAINT, tubesMesh } from '../src/rendering/tube-mesh';

// A wall facing +x (face 1) at x = 0, a band along z at 1,2 m.
const paint = (style: string | undefined, length = 2, extra: Record<string, unknown> = {}) => barrierSchema.parse({
  id: `p-${style ?? 'plain'}`, profile: 'barrier', kind: 'paint', ...(style ? { style } : {}), color: 'yellow', radius: 0.025, height: 0.03,
  points: [[0, 1.2, 0, 1], [0, 1.2, length, 1]], ...extra,
}) as Barrier;
const xs = (positions: Float32Array | readonly number[]) => [...positions].filter((_, index) => index % 3 === 0);

describe('Bandes peintes sur les murs et plafonds (TR-7b)', () => {
  it('une bande pleine est un seul quadrilatère collé au mur, à peine décollé', () => {
    const mesh = tubesMesh([paint(undefined)]);
    expect(mesh.triangles).toBe(2);
    for (const x of xs(mesh.positions)) expect(x).toBeCloseTo(PAINT.lift, 5);
  });

  it('les tirets alternent plein et vide, la hachure ajoute le noir entre les traits', () => {
    const dashes = tubesMesh([paint('dashes')]).triangles;
    const hazard = tubesMesh([paint('hazard')]).triangles;
    expect(dashes).toBe(2 * Math.ceil(2 / (PAINT.dash + PAINT.gap)));
    expect(hazard).toBeGreaterThan(dashes);
  });

  it('les flèches sont une tige et une pointe, une par mètre', () => {
    const mesh = tubesMesh([paint('arrows', 3)]);
    expect(mesh.triangles).toBe(3 * 3);
  });

  it('une bande peinte ne bloque jamais le robot, même marquée solide', () => {
    const room = withSolidBodies({ routes: [paint(undefined, 2, { solid: true })] } as never) as { routes: { bodies?: unknown }[] };
    expect(room.routes[0]!.bodies).toBeUndefined();
  });

  it('les modèles de bandes peintes sont des bordures retrouvées par leur id', () => {
    expect(PAINT_PRESETS.length).toBeGreaterThanOrEqual(4);
    for (const preset of PAINT_PRESETS) {
      expect(preset.settings.kind).toBe('paint');
      expect(presetOf('barrier', preset.id).id).toBe(preset.id);
    }
  });
});
