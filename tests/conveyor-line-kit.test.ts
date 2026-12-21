// Lot CONVOYEURS-1: the conveyor model of a line's pieces (legs to the floor, slope, sides) stays
// within the kit's triangle budget, at the longest piece and with every dressing.
import { expect, it } from 'vitest';
import { buildKitAsset, KIT_TRIANGLE_BUDGET } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { lineEntities, type ConveyorSides } from '../src/content/conveyor-line';

it('pieds, pente et habillages des tronçons tracés dans le budget du kit', async () => {
  await loadKitAssets(['conveyor']);
  for (const sides of [undefined, 'guide', 'grid', 'wall'] as (ConveyorSides | undefined)[]) {
    const pieces = lineEntities({ id: 'l', points: [[-4, 1.2, 0], [4, 1.2, 0], [4, 1.2, 4], [4, 2.4, 6]], width: 1.5, ...(sides ? { sides } : {}) });
    for (const piece of pieces) {
      const { triangles } = buildKitAsset('conveyor', { size: piece.size, color: piece.color, mechanism: piece.mechanism, slope: piece.slope });
      expect(triangles, `${sides} ${piece.id}`).toBeGreaterThan(30);
      expect(triangles, `${sides} ${piece.id}`).toBeLessThanOrEqual(KIT_TRIANGLE_BUDGET);
    }
  }
});
