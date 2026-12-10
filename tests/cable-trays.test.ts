import { describe, expect, it } from 'vitest';
import { CABLE_PRESETS } from '../src/content/route-presets';
import { cableSchema, type Cable } from '../src/content/route-schema';
import { tubesInTheWay } from '../src/content/tube-checks';
import { PROTECTOR, TRAY, tubesMesh } from '../src/rendering/tube-mesh';

const cable = (look: string, points: unknown[], radius = 0.02) => cableSchema.parse({ id: look, profile: 'cable', look, radius, sag: 0, points }) as Cable;
const bounds = (positions: Float32Array | readonly number[], axis: number) => {
  const values = [...positions].filter((_, index) => index % 3 === axis);
  return [Math.min(...values), Math.max(...values)];
};

describe('Électrique : chemins de câbles et passe-câbles (TR-10)', () => {
  it('un chemin de câbles est une gouttière ouverte de 6 rayons de large', () => {
    // In the air along x, at 2 m.
    const mesh = tubesMesh([cable('tray', [[0, 2, 0], [2, 2, 0]], 0.025)]);
    expect(mesh.triangles).toBeGreaterThan(0);
    expect(mesh.triangles).toBeLessThan(80);
    const spans = [1, 2].map(axis => { const [lo, hi] = bounds(mesh.positions, axis); return hi! - lo!; });
    expect(Math.max(...spans)).toBeCloseTo(2 * 0.025 * TRAY.half, 4);
    expect(Math.min(...spans)).toBeCloseTo(0.025 * (1 + TRAY.side), 4);
  });

  it('un passe-câble est une rampe basse posée sur le sol, que le robot franchit sans avertissement', () => {
    // On the floor (face +y = 3), centre a radius above it.
    const protector = cable('protector', [[0, 0.015, 0, 3], [3, 0.015, 0, 3]], 0.015);
    const mesh = tubesMesh([protector]);
    const [low, high] = bounds(mesh.positions, 1);
    expect(low).toBeCloseTo(0, 3);
    expect(high).toBeCloseTo(0.015 * (1 + PROTECTOR.height), 3);
    const [near, far] = bounds(mesh.positions, 2);
    expect(far! - near!).toBeCloseTo(2 * 0.015 * PROTECTOR.half, 3);
    expect(tubesInTheWay({ entities: [], routes: [protector] })).toEqual([]);
  });

  it('les modèles Électrique proposent les deux', () => {
    expect(CABLE_PRESETS.map(preset => preset.settings.look)).toEqual(expect.arrayContaining(['tray', 'protector']));
  });
});
