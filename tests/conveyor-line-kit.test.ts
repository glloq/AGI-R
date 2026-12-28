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

it('virages courbes, plats ou relevés, dans le budget du kit (docs/223)', async () => {
  await loadKitAssets(['conveyor']);
  for (const sides of [undefined, 'guide', 'grid', 'wall'] as (ConveyorSides | undefined)[]) for (const [width, radius, bank] of [[0.3, 0.3, undefined], [0.6, 0.8, 18], [1.5, 3, 26], [1.5, 0.75, undefined]] as const) {
    const piece = lineEntities({ id: 'l', points: [[-4, 1.2, 0], [4, 1.2, 0], [4, 1.2, 8]], width, curve: { radius, ...(bank ? { bank } : {}) }, ...(sides ? { sides } : {}) }).find(item => item.shape === 'curve')!;
    const { triangles, body } = buildKitAsset('conveyor', { size: piece.size, color: piece.color, mechanism: piece.mechanism });
    const name = `${sides} ${width} ${radius}`;
    expect(triangles, name).toBeGreaterThan(30);
    expect(triangles, name).toBeLessThanOrEqual(KIT_TRIANGLE_BUDGET);
    // Its surface stays in its box, whichever way it turns.
    const reach = [0, 0, 0];
    body.positions.forEach((value, i) => { reach[i % 3] = Math.max(reach[i % 3]!, i % 3 === 1 ? value : Math.abs(value)); });
    expect(reach[1], name).toBeLessThan(piece.size[1] / 2 + 0.32);
    expect(Math.max(reach[0]!, reach[2]!), name).toBeLessThan(piece.size[0] / 2 + 0.03);
  }
});
