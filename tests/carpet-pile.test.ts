import { afterEach, expect, test, vi } from 'vitest';
import type { ProceduralMaterialId } from '../src/content/surface-materials';
import { surfaceFamily } from '../src/content/material-sounds';
import { paintSurface } from '../src/rendering/surfaces/procedural';

const SIZE = 128;

/** The pile is written pixel by pixel: a context that keeps the image is enough to read it back. */
function painted(id: ProceduralMaterialId) {
  let data = new Uint8ClampedArray();
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }),
        putImageData: (image: { data: Uint8ClampedArray }) => { data = image.data as typeof data; },
        fillRect: () => undefined,
      }),
    }),
  });
  paintSurface(id, SIZE);
  return data;
}
afterEach(() => vi.unstubAllGlobals());

/** Mean difference between two columns (or two rows) of the picture. */
function step(data: Uint8ClampedArray, a: number, b: number, rows: boolean) {
  let sum = 0;
  for (let i = 0; i < SIZE; i++) {
    const at = (line: number) => (rows ? line * SIZE + i : i * SIZE + line) * 4;
    sum += Math.abs(data[at(a)]! - data[at(b)]!);
  }
  return sum / SIZE;
}

test.each(['carpet', 'carpet-tiles'] as const)('%s : opaque, toujours la même image, raccordée sans couture', id => {
  const data = painted(id);
  expect(painted(id)).toEqual(data);
  expect(data.every((value, i) => i % 4 !== 3 || value === 255)).toBe(true);
  for (const rows of [false, true]) {
    let inside = 0;
    for (let line = 0; line < SIZE - 1; line++) inside += step(data, line, line + 1, rows) / (SIZE - 1);
    // Crossing the edge of the picture looks like any other step inside it.
    expect(step(data, SIZE - 1, 0, rows)).toBeLessThan(inside * 1.6);
  }
});

test('la moquette garde la couleur moyenne d’avant : les teintes des niveaux ne changent pas', () => {
  const data = painted('carpet');
  [106, 110, 132].forEach((before, channel) => {
    let sum = 0;
    for (let i = channel; i < data.length; i += 4) sum += data[i]!;
    expect(Math.abs(sum / (SIZE * SIZE) - before)).toBeLessThan(4);
  });
});

test('les dalles roulent et cognent comme la moquette', () => {
  expect(surfaceFamily('carpet-tiles')).toBe('carpet');
});
