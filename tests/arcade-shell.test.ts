import { readFileSync } from 'node:fs';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { cabinetBox, compactCabinets, compactModel } from '../src/content/arcade-variants';
import { screenFace } from '../src/content/terminal-screen';
import { createClosedRoom } from '../src/content/room-builder';
import { insertPrefab } from '../src/content/prefabs';

const room = insertPrefab(createClosedRoom('arcade', 'Arcade', { width: 8, depth: 8, height: 3 }), 'arcade-cabinet', [1, 0, 1]);
const cabinet = room.entities.find(e => e.model === 'arcade-cabinet')!;
for (const id of ['g0', 'g2'] as const) {
  it(id + ' · coque, vitre et appui après rotation', async () => {
    const file = readFileSync('tools/arcade-cabinet/variants/arcade-' + id + '.glb');
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '');
    const bounds = new Box3().setFromObject(scene);
    const glass = new Box3().setFromObject(scene.getObjectByName('Ecran')!);
    const size = bounds.getSize(new Vector3());
    const delta = glass.getCenter(new Vector3()).sub(bounds.getCenter(new Vector3()));
    size.toArray().forEach((n, i) => expect(n).toBeCloseTo(compactCabinets[id].size[i]!, 4));
    for (const yaw of [0, 1, 2, 3]) {
      const base = { ...cabinet, yaw } as typeof cabinet;
      const box = cabinetBox(base, id);
      if (base.mechanism?.type !== 'terminal') throw Error();
      const terminal = { ...base, ...box, mechanism: { ...base.mechanism, grid: { ...base.mechanism.grid!, generation: id, game: id === 'g0' ? 'lights' as const : 'pipes' as const } } };
      expect(compactModel(terminal)).toBe(id);
      expect(terminal.position[1] - terminal.size[1] / 2).toBeCloseTo(base.position[1] - base.size[1] / 2);
      const face = screenFace(terminal);
      const expected = delta.clone().applyAxisAngle(new Vector3(0, 1, 0), yaw * Math.PI / 2).add(new Vector3(...terminal.position));
      expect(expected.distanceTo(new Vector3(...face.center))).toBeLessThan(0.001);
      expect(face.width).toBeCloseTo(glass.getSize(new Vector3()).x, 4);
      expect(compactModel({ ...terminal, importedModel: 'custom' })).toBeUndefined();
    }
  });
}
