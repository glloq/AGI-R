// Épaves de R-01 (docs/258) : dans leur boîte, posées au sol, sans se déformer, jaunes même dans un ancien niveau.
import { expect, it } from 'vitest';
import { kitColors } from '../src/content/asset-kit';
import { kitAssets } from '../src/content/kit-catalog';
import { buildKitAsset } from '../src/rendering/kit/build';
import { decorLot44Builders } from '../src/rendering/kit/assets-decor-44';
import { loadAllKitAssets } from '../src/rendering/kit/decor-lots';

const ids = Object.keys(decorLot44Builders) as (keyof typeof decorLot44Builders)[];

function built(id: (typeof ids)[number], size: readonly [number, number, number], color: string) {
  const { body } = buildKitAsset(id, { size: [...size], color });
  const range = [0, 1, 2].map(k => {
    const values = body.positions.filter((_, i) => i % 3 === k);
    return [values.reduce((a, b) => Math.min(a, b)), values.reduce((a, b) => Math.max(a, b))] as const;
  });
  return { range, extent: range.map(([min, max]) => max - min), colors: body.colors };
}

it('une épave remplit sa boîte, posée au fond, et garde ses proportions dans une autre', async () => {
  await loadAllKitAssets();
  for (const id of ids) {
    const size = kitAssets[id].size;
    const own = built(id, size, kitColors[id] ?? '#6c7a83');
    own.extent.forEach((value, k) => expect(value / size[k]!, `${id} axe ${k}`).toBeCloseTo(1, 1));
    const tall = built(id, [size[0], size[1] * 3, size[2]], kitColors[id] ?? '#6c7a83');
    expect(tall.range[1]![0], id).toBeCloseTo(-size[1] * 1.5, 2);
    expect(tall.extent[1]! / size[1], id).toBeLessThan(1.27);
  }
});

it('l’ancienne couleur des robots devient le jaune de R-01, une autre couleur est gardée', async () => {
  await loadAllKitAssets();
  const size = kitAssets['old-robot'].size;
  const yellow = built('old-robot', size, '#f2b022').colors;
  expect(built('old-robot', size, '#8a7f6a').colors).toEqual(yellow);
  const head = kitAssets['robot-head'].size;
  expect(built('robot-head', head, '#b9c2c7').colors).toEqual(built('robot-head', head, '#f2b022').colors);
  expect(built('old-robot', size, '#3366cc').colors).not.toEqual(yellow);
});
