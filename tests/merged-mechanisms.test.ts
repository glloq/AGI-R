import { Box3, Mesh, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { campaignRooms } from '../src/content/campaign';
import { mechanismTraits } from '../src/content/mechanism-traits';
import type { Entity } from '../src/content/room';
import { stillMechanism } from '../src/content/static-entity';
import { trajectory } from '../src/core/benchmark-scenarios';
import { KitLibrary } from '../src/rendering/kit/scene';
import { simulateTick } from '../src/runtime/replay';
import { World } from '../src/runtime/world';
import { loadLabScenes } from './lab-scenes';

const labScenes = await loadLabScenes();
const rooms = [...labScenes.map(scene => ({ key: scene.key, room: scene.room })), ...campaignRooms.map((room, index) => ({ key: `campagne-${index}`, room }))];

const triangles = (geometry: BufferGeometry) => geometry.getAttribute('position').count / 3;
const meshesOf = (object: { traverse(visit: (node: unknown) => void): void }) => {
  const meshes: Mesh[] = [];
  object.traverse(node => { if (node instanceof Mesh) meshes.push(node); });
  return meshes;
};

describe('corps des mécanismes immobiles fusionnés au décor', () => {
  it('le trait « immobile » exclut tout ce que le moteur déplace, tourne, cache ou déforme', () => {
    const never = ['door', 'slider', 'elevator', 'push-block', 'item', 'decal', 'aperture', 'articulated', 'ai-console', 'zone', 'optical-filter', 'projector', 'photo-projector'];
    for (const [type, traits] of Object.entries(mechanismTraits)) {
      if (!traits.still) continue;
      expect(traits.rotates, type).toBeUndefined();
      expect(never, type).not.toContain(type);
    }
    const base = { id: 'a', label: 'A', position: [0, 0.5, 0], size: [0.4, 0.4, 0.4], color: '#888888', solid: true } as unknown as Entity;
    const still = { ...base, mechanism: { type: 'switch', initial: false } } as Entity;
    expect(stillMechanism(still)).toBe(true);
    expect(stillMechanism(base)).toBe(false);
    expect(stillMechanism({ ...still, grippable: true })).toBe(false);
    expect(stillMechanism({ ...still, angle: 30 })).toBe(false);
    expect(stillMechanism({ ...still, mount: 'carriage' })).toBe(false);
    expect(stillMechanism({ ...base, mechanism: { type: 'door', travel: [0, 2, 0] } } as Entity)).toBe(false);
    expect(stillMechanism({ ...base, mechanism: { type: 'lever', axis: 'x', detents: [0] } } as Entity)).toBe(false);
  });

  it('dans chaque salle livrée, un mécanisme immobile ne bouge ni ne disparaît pendant une conduite', () => {
    let checked = 0;
    for (const { key, room } of rooms) {
      const world = new World(room);
      const still = world.room.entities.filter(stillMechanism);
      if (!still.length) continue;
      const pilot = trajectory(7);
      for (let tick = 0; tick < 600; tick++) {
        // Driving around and pressing E wherever something answers: switches, sockets, terminals.
        const target = tick % 45 === 0 ? world.interactables()[0] : undefined;
        simulateTick(world, { drive: pilot.at(tick), actions: target ? [{ type: 'interact', entity: target.id }] : [] });
        if (tick % 60) continue;
        for (const entity of still) {
          expect(world.position(entity), `${key} · ${entity.id}`).toEqual(entity.position);
          expect(world.visible(entity), `${key} · ${entity.id}`).toBe(true);
        }
      }
      checked += still.length;
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('le corps fusionné et le voyant à part valent exactement l’objet entier', () => {
    const kit = new KitLibrary();
    let bodies = 0;
    let whole = 0;
    let all = 0;
    for (const { key, room } of rooms) {
      for (const entity of new World(room).room.entities.filter(stillMechanism)) {
        const merges = kit.merges(entity);
        const full = meshesOf(kit.instantiate(entity).object);
        const fullTriangles = full.reduce((sum, mesh) => sum + triangles(mesh.geometry), 0);
        const batch = kit.buildStatic([], [entity]);
        const batchTriangles = batch.reduce((sum, mesh) => sum + triangles(mesh.geometry), 0);
        const name = `${key} · ${entity.id} (${entity.mechanism!.type})`;
        if (merges === 'none') {
          whole++;
          expect(batchTriangles, name).toBe(0);
          continue;
        }
        const alone = kit.instantiate(entity, 'indicator');
        const indicator = meshesOf(alone.object);
        const indicatorTriangles = indicator.reduce((sum, mesh) => sum + triangles(mesh.geometry), 0);
        // Nothing lost, nothing drawn twice.
        expect(batchTriangles + indicatorTriangles, name).toBe(fullTriangles);
        expect(batch, name).toHaveLength(1);
        // Same shadow role and same material as the body it replaces.
        const body = full.find(mesh => !mesh.userData.agirIndicator)!;
        expect(batch[0]!.castShadow, name).toBe(body.castShadow);
        expect(batch[0]!.material, name).toBe(body.material);
        // Same place: the merged body fills the box the instance's body fills in the room.
        const group = kit.instantiate(entity).object;
        group.position.set(entity.position[0], entity.position[1], entity.position[2]);
        group.updateMatrixWorld(true);
        const placed = new Box3().setFromObject(meshesOf(group).find(mesh => !mesh.userData.agirIndicator)!);
        const merged = new Box3().setFromBufferAttribute(batch[0]!.geometry.getAttribute('position') as never);
        for (const axis of ['x', 'y', 'z'] as const) {
          expect(merged.min[axis], name).toBeCloseTo(placed.min[axis], 4);
          expect(merged.max[axis], name).toBeCloseTo(placed.max[axis], 4);
        }
        if (merges === 'body') {
          bodies++;
          // The clue stays a mesh of its own, switched by the same indicator.
          expect(indicator, name).toHaveLength(1);
          expect(indicator[0]!.userData.agirIndicator, name).toBe(true);
          expect(alone.indicator, name).toBeTypeOf('function');
          const before = indicator[0]!.material;
          alone.indicator!(true);
          expect(indicator[0]!.material, name).not.toBe(before);
        } else {
          all++;
          expect(indicator, name).toHaveLength(0);
          expect(mechanismTraits[entity.mechanism!.type].showsState, name).toBeUndefined();
        }
        for (const mesh of batch) kit.release(mesh);
      }
    }
    kit.dispose();
    // The three cases exist in the delivered rooms.
    expect(bodies).toBeGreaterThan(50);
    expect(all).toBeGreaterThan(20);
    expect(whole).toBeGreaterThan(5);
  });
});
