import { readFileSync } from 'node:fs';
import { Box3, Vector3, type Mesh } from 'three';
import { mapGlass } from '../src/rendering/kit/arcade-shell';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { compactCabinets, compactModel } from '../src/content/arcade-variants';
import { screenFace } from '../src/content/terminal-screen';
import { createClosedRoom } from '../src/content/room-builder';
import { insertPrefab } from '../src/content/prefabs';
import { EQUIPMENT } from '../src/content/equipment';
import { catalogue } from '../src/content/mini-games';
import { cabinetKey, GENERATIONS } from '../src/content/mini-game-generations';
import { TABLE_KINDS } from '../src/content/tables/kinds';
import { TABLE_WORDS } from '../src/content/tables/words';
import { roomSchema } from '../src/content/room-migrations';

for (const id of ['g0', 'g2', 'g3'] as const) {
  it(id + ' · coque, vitre et appui après rotation', async () => {
    const file = readFileSync('tools/arcade-cabinet/variants/arcade-' + id + '.glb');
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '');
    const bounds = new Box3().setFromObject(scene);
    const glass = new Box3().setFromObject(scene.getObjectByName('Ecran')!);
    const size = bounds.getSize(new Vector3());
    const delta = glass.getCenter(new Vector3()).sub(bounds.getCenter(new Vector3()));
    size.toArray().forEach((n, i) => expect(n).toBeCloseTo(compactCabinets[id].size[i]!, 4));
    // BORNES-2: the game's picture fills the glass, edge to edge, upright.
    const pane = scene.getObjectByName('Ecran') as Mesh;
    mapGlass(pane, id);
    const uv = new Box3().setFromArray(Array.from({ length: pane.geometry.getAttribute('uv').count }, (_, i) => [pane.geometry.getAttribute('uv').getX(i), pane.geometry.getAttribute('uv').getY(i), 0]).flat());
    for (const [value, wanted] of [[uv.min.x, 0], [uv.min.y, 0], [uv.max.x, 1], [uv.max.y, 1]] as const) expect(value).toBeCloseTo(wanted, 1);
    const room = insertPrefab(createClosedRoom('arcade', 'Arcade', { width: 8, depth: 8, height: 3 }), cabinetKey(id), [1, 0, 1]);
    const cabinet = room.entities.find(e => e.model === 'arcade-cabinet')!;
    expect(compactModel(cabinet)).toBe(id);
    expect(compactModel({ ...cabinet, importedModel: 'custom' })).toBeUndefined();
    // Posed on the floor, as large as its body.
    expect(cabinet.position[1]).toBeCloseTo(cabinet.size[1] / 2);
    size.toArray().forEach((n, i) => expect(n).toBeCloseTo(cabinet.size[i]!, 3));
    const [w, h, d] = cabinet.size;
    for (const yaw of [0, 1, 2, 3]) {
      const turned = { ...cabinet, yaw, size: yaw % 2 ? [d, h, w] : [w, h, d] } as typeof cabinet;
      const face = screenFace(turned);
      const expected = delta.clone().applyAxisAngle(new Vector3(0, 1, 0), yaw * Math.PI / 2).add(new Vector3(...turned.position));
      expect(expected.distanceTo(new Vector3(...face.center))).toBeLessThan(0.001);
      expect(face.width).toBeCloseTo(glass.getSize(new Vector3()).x, 4);
    }
  });
}

it('BORNES-1 · une borne par génération, sur un jeu de sa génération', () => {
  // TABLES-3: then the components table and one card for each of the eleven other puzzle tables.
  expect(EQUIPMENT.minigame.models.map(model => model.value)).toEqual([...GENERATIONS.map(id => `prefab:${cabinetKey(id)}`), 'prefab:logic-table', ...TABLE_KINDS.map(kind => `prefab:table-${kind}`)]);
  expect(EQUIPMENT.minigame.models.slice(-TABLE_KINDS.length).map(model => model.label)).toEqual(TABLE_KINDS.map(kind => TABLE_WORDS[kind].label));
  const room = GENERATIONS.reduce((level, id, i) => insertPrefab(level, cabinetKey(id), [i * 1.5 - 2, 0, 0]),
    createClosedRoom('arcade', 'Arcade', { width: 8, depth: 8, height: 3 }));
  const read = roomSchema.parse(JSON.parse(JSON.stringify(room)));
  const grids = read.entities.flatMap(e => e.mechanism?.type === 'terminal' && e.mechanism.grid ? [e.mechanism.grid] : []);
  expect(grids.map(grid => grid.generation)).toEqual([...GENERATIONS]);
  for (const grid of grids) {
    expect(catalogue(grid.generation)).toContain(grid.game);
    expect(grid.choice).toBeUndefined();
  }
});
