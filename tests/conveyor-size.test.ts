import { describe, expect, it } from 'vitest';
import { conveyorFormat, isIndustrialConveyor, withConveyorSize, withConveyorTurned } from '../src/content/conveyor-size';
import { buildKitAsset } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import type { Entity } from '../src/content/room';

const belt = (axis: 'x' | 'z' = 'x'): Entity => ({
  id: 'convoyeur', label: 'Convoyeur', model: 'conveyor', solid: true, color: '#3d4a52',
  position: [1, 0.2, 2], size: axis === 'x' ? [2, 0.4, 0.6] : [0.6, 0.4, 2],
  mechanism: { type: 'conveyor', axis, speed: 0.6, acceleration: 2, on: true },
} as Entity);

describe('convoyeur paramétrique (TAPIS-1)', () => {
  it('reconnaît le convoyeur d’Industrie et sa taille prête', () => {
    expect(isIndustrialConveyor(belt())).toBe(true);
    expect(conveyorFormat(belt())?.id).toBe('standard');
  });

  it('change longueur, largeur et hauteur sans quitter son pied', () => {
    const long = withConveyorSize(belt(), { length: 4.04, width: 1, height: 0.8 });
    expect(long.size).toEqual([4.04, 0.8, 1]);
    expect(long.position).toEqual([1, 0.4, 2]);
    const along = withConveyorSize(belt('z'), { length: 3 });
    expect(along.size).toEqual([0.6, 0.4, 3]);
    expect(withConveyorSize(belt(), { length: 50, width: 0.01 }).size).toEqual([8, 0.4, 0.3]);
  });

  it('tourne d’un quart en gardant sa longueur', () => {
    const turned = withConveyorTurned(belt());
    expect(turned.size).toEqual([0.6, 0.4, 2]);
    expect(turned.mechanism).toMatchObject({ axis: 'z' });
  });

  it('modèle léger : un lit et des pieds tous les 1,6 m, quelle que soit la longueur', async () => {
    await loadKitAssets(['conveyor']);
    const spec = (size: [number, number, number]) => ({ size, color: '#3d4a52', mechanism: belt().mechanism });
    const standard = buildKitAsset('conveyor', spec([2, 0.4, 0.6]), true);
    // 2 rails et l'âme du lit (TAPIS-2) + 3 paires de pieds, 12 triangles chacun (l'ancien modèle : 16 boîtes).
    expect(standard.triangles).toBe(9 * 12);
    expect(buildKitAsset('conveyor', spec([8, 0.4, 0.6]), true).triangles).toBe((3 + 2 * 6) * 12);
    // Trop bas pour des pieds : les rails et l'âme, jusqu'au sol, sans pieds.
    expect(buildKitAsset('conveyor', spec([2, 0.15, 0.6]), true).triangles).toBeLessThanOrEqual(3 * 12);
  });
});
