import { describe, expect, it } from 'vitest';
import { galleryRoom, OBJECT_GALLERY, VOICE_GALLERY, wingOffsets, type GallerySpec } from './fixtures/scenes/asset-galleries';
import { labObjectives } from './fixtures/scenes/sandbox-objectives';
import { World } from '../src/runtime/world';

/** Drives R-01 to (x, z) in world directions; false if it gets stuck. */
const drive = (world: World, x: number, z: number) => {
  for (let i = 0; i < 900; i++) {
    const dx = x - world.player[0];
    const dz = z - world.player[2];
    if (Math.hypot(dx, dz) < 0.05) return true;
    world.step(dx, dz, Math.min(1 / 30, Math.hypot(dx, dz) / 1.3));
  }
  return false;
};

describe.each<[string, GallerySpec]>([['objets', OBJECT_GALLERY], ['voix', VOICE_GALLERY]])('galerie fusionnée « %s » (ADR 0080)', (_, spec) => {
  it('reprend chaque ancienne galerie entière, déplacée dans son aile, sous 150 objets', async () => {
    const room = await galleryRoom(spec);
    const west = wingOffsets(spec);
    for (const [k, wing] of spec.wings.entries()) {
      const source = await wing.build();
      const dx = west[k]! + wing.width / 2;
      const inner = source.entities.filter(entity => !['floor', 'ceiling', 'north', 'south', 'east', 'west'].includes(entity.id));
      for (const entity of inner) {
        const id = wing.prefix && /^(wall|ceiling)-\d+$/.test(entity.id) ? `${wing.prefix}${entity.id}` : entity.id;
        const moved = room.entities.find(item => item.id === id);
        expect(moved, `${wing.key}/${id}`).toBeDefined();
        expect(moved!.position, `${wing.key}/${id}`).toEqual([entity.position[0] + dx, entity.position[1], entity.position[2]]);
        expect(moved!.mechanism, `${wing.key}/${id}`).toEqual(entity.mechanism);
      }
      expect(room.links.length).toBeGreaterThanOrEqual(source.links.length);
    }
    // Built from the 2D plan: one plan room per wing, the wings' content under 150 objects.
    expect(room.floorPlan?.rooms.map(item => item.id)).toEqual(spec.wings.map(wing => wing.key));
    expect(room.entities.filter(entity => !entity.id.startsWith('plan-')).length).toBeLessThanOrEqual(150);
  });

  it('chaque station place R-01 au départ de son aile, avec les objectifs de l’ancienne galerie', async () => {
    const west = wingOffsets(spec);
    for (const [k, wing] of spec.wings.entries()) {
      const room = await galleryRoom(spec, wing.key);
      expect(room.spawn[0], wing.key).toBeGreaterThan(west[k]!);
      expect(room.spawn[0], wing.key).toBeLessThan(west[k]! + wing.width);
      expect(room.objectives, wing.key).toEqual(labObjectives(wing.key));
      expect(new World(room).canSpawn(room.spawn), wing.key).toBe(true);
    }
  });

  it('le passage mène d’une aile à la suivante', async () => {
    const room = await galleryRoom(spec);
    const world = new World(room);
    const doorway = room.floorPlan!.doors[0]!;
    // In front of the passage, on the west side, then through it.
    expect(world.canSpawn([doorway.x - 0.6, 0, doorway.z])).toBe(true);
    world.player.splice(0, 3, doorway.x - 0.6, 0, doorway.z);
    expect(drive(world, doorway.x + 0.8, doorway.z)).toBe(true);
  });
});

it('galerie des voix : l’accueil du haut-parleur de plafond part encore dans son aile', async () => {
  const room = await galleryRoom(VOICE_GALLERY, 'haut-parleurs');
  const world = new World(room);
  expect(world.signalValue('welcome')).toBe(false);
  expect(drive(world, room.spawn[0], room.spawn[2] - 1.2)).toBe(true);
  for (let i = 0; i < 10; i++) world.step(0, 0, 1 / 30);
  expect(world.signalValue('start-zone')).toBe(true);
});
