import { describe, expect, test } from 'vitest';
import { assetCost, stateOf } from '../src/apps/mesh-editor/cost';
import { DEFAULT_MATERIAL } from '../src/content/mesh-asset';
import { MODEL_LIMITS } from '../src/content/model-manifest';

/** Coût d'un asset selon le type visé (docs/59 § 8). */
const config = { role: 'decor', solid: true, axis: 'x', parts: [], clips: [] } as never;

describe('coût en jeu', () => {
  test('la jauge la plus chargée donne le chiffre ; le type visé change le budget', () => {
    const asset = { family: 'decor' as const, materials: [DEFAULT_MATERIAL], config };
    const decor = assetCost(asset, { triangles: 60, drawCalls: 1 });
    expect(decor.share).toBeCloseTo(60 / 80);
    expect(decor.state).toBe('watch');
    const machine = assetCost({ ...asset, family: 'machine' }, { triangles: 60, drawCalls: 1 });
    expect(machine.share).toBeLessThan(0.2);
    expect(machine.state).toBe('optimal');
    expect(machine.advice[0]).toMatch(/Léger/);
  });

  test('trop d’appels de dessin, zones lumineuses et deux faces conseillées ; au-delà de la limite du moteur, refusé', () => {
    const materials = [DEFAULT_MATERIAL, { ...DEFAULT_MATERIAL, emissive: 1 }, { ...DEFAULT_MATERIAL, emissive: 2 }, { ...DEFAULT_MATERIAL, emissive: 3, doubleSided: true as const }];
    const cost = assetCost({ family: 'decor', materials, config }, { triangles: 40, drawCalls: 4 });
    expect(cost.gauges.find(gauge => gauge.id === 'calls')!.state).toBe('over');
    expect(cost.state).toBe('over');
    expect(cost.advice.join(' ')).toMatch(/Partager les matériaux/);
    expect(cost.advice.join(' ')).toMatch(/3 zones lumineuses/);
    expect(cost.advice.join(' ')).toMatch(/deux faces/);
    const refused = assetCost({ family: 'robot', materials: [DEFAULT_MATERIAL], config }, { triangles: MODEL_LIMITS.triangles + 1, drawCalls: 1 });
    expect(refused.refused).toBe(true);
    expect(refused.state).toBe('over');
  });

  test('seuils : 60 %, 85 %, 100 %', () => {
    expect([0.6, 0.61, 0.85, 0.86, 1, 1.01].map(stateOf)).toEqual(['optimal', 'watch', 'watch', 'near', 'near', 'over']);
  });
});
