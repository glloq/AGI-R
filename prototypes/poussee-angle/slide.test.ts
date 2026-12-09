import { it } from 'vitest';
import { PushBlocks } from '../../src/runtime/push-blocks';
import type { Entity } from '../../src/content/room';

/** Coût d'un `slide` (boîte balayée contre tous les solides) dans une salle de 120 obstacles : ce qu'ajoute un 2e axe. */
it('mesure slide', () => {
  const entities: Entity[] = [];
  for (let i = 0; i < 120; i++) entities.push({ id: `o${i}`, position: [-5.5 + (i % 12), 0.3, -4.5 + Math.floor(i / 12)], size: [0.3, 0.6, 0.3], solid: true } as unknown as Entity);
  const crate = { id: 'c', position: [0, 0.2, 4], size: [0.4, 0.4, 0.4], solid: true, mechanism: { type: 'push-block', weight: 5 } } as unknown as Entity;
  entities.push(crate);
  const blocks = new PushBlocks(entities);
  const locate = (e: Entity) => blocks.position(e) ?? e.position;
  let best = Infinity;
  for (let series = 0; series < 7; series++) {
    blocks.restore({});
    const t = performance.now();
    for (let i = 0; i < 20000; i++) blocks.slide(crate, (i & 1) ? 0 : 2, (i & 2) ? 0.001 : -0.001, locate, true);
    best = Math.min(best, (performance.now() - t) / 20000 * 1000);
  }
  console.log(`slide: ${best.toFixed(2)} µs`);
});
