import { afterEach, expect, test, vi } from 'vitest';
import type { ProceduralMaterialId } from '../src/content/surface-materials';
import { paintSurface } from '../src/rendering/surfaces/procedural';

const SIZE = 256;

/** A context that rasterizes plain rectangles (whole pixels, alpha), enough to read the joints of a block floor. */
function painted(id: ProceduralMaterialId) {
  const tone = new Float32Array(SIZE * SIZE);
  const context = {
    fillStyle: '',
    fillRect(x: number, y: number, width: number, height: number) {
      const hex = /^#(..)/.exec(this.fillStyle);
      const [red, , , alpha = 1] = hex ? [parseInt(hex[1]!, 16)] : this.fillStyle.match(/[\d.]+/g)!.map(Number);
      for (let py = Math.max(0, Math.round(y)); py < Math.min(SIZE, Math.round(y + height)); py++) {
        for (let px = Math.max(0, Math.round(x)); px < Math.min(SIZE, Math.round(x + width)); px++) {
          tone[py * SIZE + px] = tone[py * SIZE + px]! * (1 - alpha) + red! * alpha;
        }
      }
    },
    beginPath: () => undefined, arc: () => undefined, fill: () => undefined,
  };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
  paintSurface(id, SIZE);
  /** Mean tone of a column, away from the corners of its block (speckles average out). */
  return (x: number) => {
    let sum = 0;
    for (let y = 16; y < 48; y++) sum += tone[y * SIZE + x]!;
    return sum / 32;
  };
}
afterEach(() => vi.unstubAllGlobals());

// The first block of the picture runs from `gap` to `end`: joint, lit edge, body, shaded edge, joint.
test.each([['tiles', 4, 124], ['checker', 3, 125], ['panels', 3, 253], ['brick', 3, 125], ['stone', 3, 125]] as const)('%s : bloc en relief, éclairé d’en haut à gauche, joint sombre autour', (id, gap, end) => {
  const column = painted(id);
  const body = column(60);
  expect(column(gap), 'arête claire').toBeGreaterThan(body + 5);
  expect(column(end - 1), 'arête dans l’ombre').toBeLessThan(body - 5);
  // The shadow of the block falls into the joint on its right, darker than the block's body.
  expect(column(end + 1), 'joint').toBeLessThan(Math.min(body, column(end - 1) + 10));
});
