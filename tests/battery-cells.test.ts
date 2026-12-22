import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { BufferAttribute, Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { litCells } from '../src/rendering/battery-cells';
import { BETA_ROBOT_FILE, BetaRobot } from '../src/rendering/robot-beta';

test('voyants de batterie : six à pleine charge, le dernier tient jusqu’à la batterie vide', () => {
  expect([1, 0.84, 0.83, 0.5, 0.34, 1 / 6, 0.01, 0].map(litCells)).toEqual([6, 6, 5, 3, 3, 1, 1, 0]);
});

test('R-01 bêta : six voyants symétriques au dos, verts, le dernier à gauche orange', async () => {
  const bytes = readFileSync(`public/${BETA_ROBOT_FILE}`);
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const robot = new BetaRobot(gltf.scene);
  const { geometry } = robot.group.getObjectByName('battery_cells') as Mesh;
  const position = geometry.getAttribute('position');
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  expect(min.x + max.x).toBeCloseTo(0, 4);
  // On the back half of the hull (+Z), the mirrored cells facing outwards like the modelled ones.
  expect(min.z).toBeGreaterThan(0);
  let volume = 0;
  const index = geometry.index!;
  const at = (k: number) => { const i = index.getX(k); return [position.getX(i), position.getY(i), position.getZ(i)] as const; };
  const sides = [0, 0];
  for (let k = 0; k < index.count; k += 3) {
    const [a, b, c] = [at(k), at(k + 1), at(k + 2)];
    const part = (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    volume += part;
    sides[a[0] < 0 ? 0 : 1]! += part;
  }
  expect(volume).toBeGreaterThan(0);
  expect(sides[0]).toBeCloseTo(sides[1]!, 7);

  /** Cells of each look, from the left (−X) to the right. */
  const looks = () => {
    const color = geometry.getAttribute('color') as BufferAttribute;
    const cells = new Map<number, string>();
    for (let i = 0; i < position.count; i++) {
      const cell = Math.floor(((position.getX(i) - min.x) / (max.x - min.x)) * 6 - 1e-4);
      const [r, g] = [color.getX(i), color.getY(i)];
      cells.set(Math.max(0, cell), Math.max(r, g) < 0.1 ? 'off' : g > r ? 'green' : 'orange');
    }
    return [...cells].sort(([a], [b]) => a - b).map(([, look]) => look);
  };
  expect(looks()).toEqual(Array(6).fill('green'));
  robot.battery(0.5);
  expect(looks()).toEqual(['green', 'green', 'green', 'off', 'off', 'off']);
  robot.battery(0.1);
  expect(looks()).toEqual(['orange', 'off', 'off', 'off', 'off', 'off']);
  robot.battery(0);
  expect(looks()).toEqual(Array(6).fill('off'));
  robot.dispose();
});
