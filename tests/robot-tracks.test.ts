import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { Mesh, Vector3, type BufferGeometry } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BETA_ROBOT_FILE, BetaRobot } from '../src/rendering/robot-beta';
import type { RobotPart } from '../src/rendering/robot-skin';
import { beltBlur, beltLength, beltPath, drawnWay, GROUSERS, Grousers } from '../src/rendering/robot-tracks';

const load = async () => {
  const bytes = readFileSync(`public/${BETA_ROBOT_FILE}`);
  return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
};
const LOOP = { half: 0.15, radius: 0.055, y: 0, z: 0 };

test('une chenille rapide se lit toujours vers l’avant : jamais plus de 0,4 écart de barre par image', () => {
  const gap = beltLength(LOOP) / GROUSERS;
  let last = 0;
  for (let way = 0; way < 4 * gap; way += gap / 50) {
    const drawn = drawnWay(way, gap);
    expect(drawn).toBeGreaterThanOrEqual(last);
    expect(drawn).toBeLessThan(0.4 * gap + 1e-9);
    expect(drawnWay(-way, gap)).toBeCloseTo(-drawn, 12);
    last = drawn;
  }
  // Exact at a slow or ordinary pace, sharp when still, half a gap of blur at full speed.
  expect(drawnWay(0.25 * gap, gap)).toBe(0.25 * gap);
  expect(beltBlur(0, gap)).toBe(0);
  expect(beltBlur(gap, gap)).toBeCloseTo(gap / 2, 9);
});

test('le motif et les barres suivent le même tour de chenille, des deux côtés', async () => {
  const robot = new BetaRobot((await load()).scene);
  for (const side of ['L', 'R']) {
    const { geometry } = robot.group.getObjectByName(`PIVOT_track_${side}_mesh`) as RobotPart;
    const position = geometry.getAttribute('position'), mark = geometry.getAttribute('agiTrack');
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!, y = (box.min.y + box.max.y) / 2, z = (box.min.z + box.max.z) / 2;
    const radius = (box.max.y - box.min.y) / 2, loop = { radius, half: (box.max.z - box.min.z) / 2 - radius, y, z };
    const path = beltPath(loop), at = { z: 0, y: 0 };
    let run = 0;
    for (let i = 0; i < position.count; i++) {
      expect(mark.getW(i)).toBe(side === 'L' ? 0 : 1);
      if (mark.getZ(i) > 0.5) continue;
      run++;
      path(mark.getX(i), at);
      expect(Math.hypot(at.z - (position.getZ(i) - z), at.y - (position.getY(i) - y))).toBeLessThan(0.001);
    }
    expect(run).toBe(40);
  }
  robot.dispose();
});

test('toutes les faces du modèle sont éclairées du bon côté, à droite comme à gauche', async () => {
  const { scene } = await load();
  scene.traverse(node => {
    if (!(node instanceof Mesh)) return;
    const { index, attributes } = node.geometry as BufferGeometry;
    const at = (i: number) => new Vector3().fromBufferAttribute(attributes.position!, i).multiply(node.scale);
    for (let k = 0; k < index!.count; k += 3) {
      const [a, b, c] = [0, 1, 2].map(j => at(index!.getX(k + j))) as [Vector3, Vector3, Vector3];
      const face = b.sub(a).cross(c.sub(a)).normalize();
      expect(face.dot(new Vector3().fromBufferAttribute(attributes.normal!, index!.getX(k))), node.name).toBeGreaterThan(-0.01);
    }
  });
});

test('les barres penchées restent sur la bande, faces vers l’extérieur, même autour des bouts', () => {
  const bars = new Grousers(LOOP, 0.068, 0.016, 0.007);
  for (const run of [0, 0.013, 0.4]) {
    for (const side of [0, 1]) bars.lay(side, run, { x: 0, y: 0, z: 0 }, 0);
    const { position, normal } = bars.geometry.attributes, index = bars.geometry.index!;
    const at = (i: number) => new Vector3().fromBufferAttribute(position!, i);
    for (let i = 0; i < position!.count; i++) {
      const p = at(i), beyond = Math.max(0, Math.abs(p.z) - LOOP.half), out = Math.hypot(beyond, p.y) - LOOP.radius;
      expect(out).toBeLessThan(0.0075);
      expect(out).toBeGreaterThan(-0.009);
      expect(Math.abs(p.x)).toBeLessThan(0.0341);
    }
    for (let k = 0; k < index.count; k += 3) {
      const [a, b, c] = [0, 1, 2].map(j => at(index.getX(k + j))) as [Vector3, Vector3, Vector3];
      const face = b.sub(a).cross(c.sub(a)).normalize();
      expect(face.dot(new Vector3().fromBufferAttribute(normal!, index.getX(k)))).toBeGreaterThan(0.6);
    }
  }
  bars.geometry.dispose();
});
