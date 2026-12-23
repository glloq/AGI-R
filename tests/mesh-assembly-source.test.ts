import { describe, expect, test } from 'vitest';
import { posedMatrices } from '../src/content/mesh-asset-parts';
import { transformPoint } from '../src/geometry/matrix';
import { movingSections } from '../src/content/moving-catalog';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { assemblyKitAssets, assetFromAssembly } from '../src/rendering/mesh-asset/assembly-source';
import { motionOf, placedAssemblies, prefabEntities } from '../src/content/assembly-motion';
import { kitAssetFor } from '../src/content/asset-kit';
import { isMovingMachine } from '../src/content/moving-machines';
import { isDetectionZone } from '../src/apps/view-aids-pref';
import type { Entity } from '../src/content/room';

/** Assemblages animés dans Meshs (lot MA-1): a catalogue assembly becomes one mechanism asset. */
const NOW = '2026-12-18T00:00:00.000Z';

async function convert(key: string) {
  const entities = prefabEntities(key);
  await loadKitAssets(assemblyKitAssets(entities));
  return assetFromAssembly(entities, key, 'ast-0123456789abcdef', NOW, `prefab:${key}`);
}

describe('assemblage animé → mécanisme', () => {
  test('the ready production line: its machines move, the exit volume makes no blue box (MESHS-9)', async () => {
    const entities = prefabEntities('part-line');
    const { asset, notes } = await convert('part-line');
    // « Zones de détection » of the 3D view hides it, nothing else of the line.
    expect(entities.filter(isDetectionZone).map(entity => entity.mechanism?.type)).toEqual(['part-exit']);
    expect(asset.nodes.map(node => node.label)).not.toContain('Enlèvement des pièces');
    expect(notes.join(' ')).toMatch(/zone/);
    // The two flaps of the chute, then the ram, the jaws and the gates of the press, each in the cycle of its machine.
    expect(asset.config.parts).toHaveLength(7);
    expect(asset.config.clips.map(clip => clip.parts.length)).toEqual([2, 5]);
    const placed = entities.find(entity => entity.id === 'press')!;
    const press = asset.nodes.find(node => node.label === placed.label)!;
    expect(press.kind).toBe('group');
    expect(press.position[1]).toBeCloseTo(0, 3);
    const body = asset.nodes.find(node => node.parent === press.id && node.label === 'Corps')!;
    const heights = body.mesh!.positions.filter((_, i) => i % 3 === 1);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(placed.size[1] * 0.8);
    // The ram goes down in the space of the assembly.
    const ram = asset.config.parts.find(part => part.kind === 'slide')!;
    const at = (share: number) => transformPoint(posedMatrices(asset, new Map([[ram.id, share]])).get(ram.node)!, [0, 0, 0])[1];
    expect(Math.abs(at(1) - at(0))).toBeGreaterThan(0.1);
  });

  test('a hinged office door turns about its hinge line, toward its side', async () => {
    const { asset, notes } = await convert('door-office');
    expect(asset.config.role).toBe('articulated');
    expect(asset.family).toBe('door');
    expect(asset.config.parts).toHaveLength(1);
    const part = asset.config.parts[0]!;
    expect(part).toMatchObject({ kind: 'turn', axis: 'y', travel: 90 });
    const hinge = asset.nodes.find(node => node.id === part.node)!;
    expect(hinge.kind).toBe('group');
    const leaf = asset.nodes.find(node => node.parent === hinge.id)!;
    // The leaf's far end (hinge -x: the far end is +x) goes toward -z once open.
    const posed = posedMatrices(asset, new Map([[part.id, 1]]));
    const far = transformPoint(posed.get(leaf.id)!, [0.5, 0, 0]);
    const rest = transformPoint(posedMatrices(asset, new Map()).get(leaf.id)!, [0.5, 0, 0]);
    expect(far[2]).toBeLessThan(rest[2] - 0.4);
    // The logic block stays in the level; the buttons are pieces.
    expect(notes.join(' ')).toMatch(/logique/);
    expect(asset.nodes.filter(node => node.kind === 'mesh')).toHaveLength(7);
    // Standing on the ground, centred.
    expect(Math.min(...asset.nodes.filter(node => !node.parent).map(node => node.position[1]))).toBeGreaterThanOrEqual(0);
  });

  test('every animated assembly of the catalogue converts, with at least one moving part when it moves rigidly or holds a machine', async () => {
    const keys = movingSections().flatMap(section => section.items.flatMap(item => (Array.isArray(item) ? item : [item]))).filter((value): value is string => typeof value === 'string' && value.startsWith('prefab:')).map(value => value.slice(7))
      // The yellow arm alone (BRAS-JAUNE): a file of the game, opened by its own rig (bras-jaune.test.ts).
      .filter(key => key !== 'robot-arm');
    expect(keys.length).toBeGreaterThan(10);
    for (const key of keys) {
      const { asset } = await convert(key);
      const rigid = prefabEntities(key).some(entity => motionOf(entity) || isMovingMachine(kitAssetFor(entity)));
      expect(asset.config.parts.length > 0, key).toBe(rigid);
    }
  });

  test('a sliding leaf slides along the main axis of its travel', () => {
    const motion = motionOf({ position: [0, 1, 0], size: [1, 2, 0.1], mechanism: { type: 'door', travel: [0, 2.1, 0] } } as Entity);
    expect(motion).toMatchObject({ kind: 'slide', axis: 'y', travel: 2.1 });
  });

  test('placed assemblies are grouped by instance', () => {
    const entities = [{ id: 'a', assembly: 'door-office-1' }, { id: 'b', assembly: 'door-office-1', mechanism: { type: 'slider', travel: [1, 0, 0] }, position: [0, 0, 0], size: [1, 1, 1] }, { id: 'c' }] as unknown as Entity[];
    expect(placedAssemblies(entities)).toEqual([{ instance: 'door-office-1', members: [entities[0], entities[1]], moving: true }]);
  });
});
