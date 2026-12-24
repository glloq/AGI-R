import { beforeAll, describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { insertPrefab, prefabLibrary } from '../src/content/prefabs';
import { EQUIPMENT } from '../src/content/equipment';
import { CABINET_CODE, CABINET_POSITIONS } from '../src/content/electric-cabinet-prefab';
import { registerFamily } from '../src/runtime/families';
import { AnimationEngine } from '../src/runtime/animation/engine';
import { World } from '../src/runtime/world';
import type { Room } from '../src/content/room';
import { act } from './hands-kit';

beforeAll(() => registerFamily('animation', AnimationEngine));

// The cabinet against the north wall of a closed room (front towards +z).
const room = (): Room => insertPrefab(roomSchema.parse({ ...createClosedRoom('t', 'T', { width: 6, depth: 6, height: 3 }), spawn: [0, 0, 2] }), 'electric-cabinet', [0, 0, -2.9]);
const id = (world: World, suffix: string) => world.room.entities.find(entity => entity.id.endsWith(`-${suffix}`))!.id;
/** The robot in front of `x`, facing the cabinet. */
function at(world: World, x: number, z: number) {
  world.player.splice(0, 3, x, 0, z);
  world.heading = 0;
  world.drive(0, 0, 1 / 30);
}

describe('armoire électrique à commutateurs (ARMOIRE-1, note 71)', () => {
  it('hors d’« Actionneurs » (greg 2026-12-21, lot ACT-1), un groupe du catalogue valide dont la logique est montrée', () => {
    expect(EQUIPMENT.actuator.models.map(model => model.value)).not.toContain('prefab:electric-cabinet');
    const placed = room();
    expect(roomSchema.safeParse(placed).success).toBe(true);
    expect(placed.entities.filter(entity => entity.assembly === 'electric-cabinet-1')).toHaveLength(prefabLibrary['electric-cabinet']!.entities.length);
    // Three switches of three positions, the diagram says the setting.
    const switches = placed.entities.filter(entity => entity.mechanism?.type === 'selector');
    expect(switches).toHaveLength(3);
    const diagram = placed.entities.find(entity => entity.id.endsWith('-diagram'))!;
    expect((diagram.mechanism as { text: string }).text).toBe('Q1 : II\nQ2 : I\nQ3 : II');
    expect(CABINET_CODE.map(index => CABINET_POSITIONS[index])).toEqual(['II', 'I', 'II']);
  });

  it('la poignée ouvre la porte ; réglée comme le schéma, l’armoire allume son voyant', () => {
    const world = new World(room());
    const light = id(world, 'light');
    const door = id(world, 'door');
    expect(world.active(door)).toBe(false);
    at(world, 0, -2.1);
    expect(act(world, { type: 'interact', entity: id(world, 'handle') })).toBe(true);
    expect(world.active(door)).toBe(true);
    // The door swings open (2 s).
    for (let frame = 0; frame < 60; frame++) world.drive(0, 0, 1 / 30);
    expect(world.active(light)).toBe(false);
    const xs = [-0.24, 0, 0.24];
    CABINET_CODE.forEach((index, k) => {
      at(world, xs[k]!, -2.3);
      expect(act(world, { type: 'set-step', entity: id(world, `q${k + 1}`), index })).toBe(true);
      // Not set until the last one is.
      expect(world.active(light)).toBe(k === 2);
    });
    // One switch off its position: the light goes out.
    at(world, 0.24, -2.3);
    expect(act(world, { type: 'interact', entity: id(world, 'q3') })).toBe(true);
    expect(world.active(light)).toBe(false);
  });
});
