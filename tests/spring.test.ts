import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { prefabLibrary as prefabs } from '../src/content/prefabs';
import { createPiece } from '../src/content/pieces';
import { EQUIPMENT } from '../src/content/equipment';
import { World } from '../src/runtime/world';
import type { Entity } from '../src/content/room';

const shell = () => createClosedRoom('t', 'T', { width: 8, depth: 8, height: 3.2 });
const board = (height: number): Entity => ({ id: 'tremplin', label: 'Tremplin', position: [0, 0.05, 0], size: [0.8, 0.1, 0.8], color: '#e2b13c', solid: true, spring: { height } } as Entity);
const room = (entities: Entity[], spawn: [number, number, number] = [-2, 0, 0]) =>
  roomSchema.parse({ ...shell(), spawn, entities: [...shell().entities, ...entities] });
const put = (world: World, x: number, y: number, z: number) => { world.player[0] = x; world.player[1] = y; world.player[2] = z; };
/** The highest point of R-01 over `seconds`, standing still. */
const peak = (world: World, seconds: number) => {
  let top = world.player[1];
  for (let i = 0; i < Math.round(seconds * 60); i++) { world.step(0, 0, 1 / 60); top = Math.max(top, world.player[1]); }
  return top;
};

describe('tremplins (lot P-4)', () => {
  it('le schéma refuse un tremplin non solide, mobile ou piège', () => {
    expect(() => room([board(1)])).not.toThrow();
    expect(() => room([{ ...board(1), solid: false } as Entity])).toThrow(/tremplin/);
    expect(() => room([{ ...board(1), trap: { kind: 'collapse', after: 1, back: 4 } } as Entity])).toThrow(/tremplin/i);
    expect(() => room([{ ...board(1), mechanism: { type: 'conveyor', axis: 'x', speed: 0.6 } } as Entity])).toThrow(/tremplin/);
  });

  for (const height of [0.5, 1, 1.5]) {
    it(`lance R-01 à ${height} m au-dessus du plateau`, () => {
      const world = new World(room([board(height)]));
      put(world, 0, 0.1, 0);
      const top = peak(world, 2);
      expect(world.springThrows).toBeGreaterThan(0);
      expect(top - 0.1).toBeGreaterThan(height * 0.9);
      expect(top - 0.1).toBeLessThan(height * 1.1);
    });
  }

  it('sans tremplin, R-01 reste posé', () => {
    const plain = { ...board(1) } as Entity & { spring?: unknown };
    delete plain.spring;
    const world = new World(room([plain]));
    put(world, 0, 0.1, 0);
    expect(peak(world, 1)).toBeCloseTo(0.1, 2);
    expect(world.springThrows).toBe(0);
  });

  it('les cartes de Plateformes : tremplin, toboggan glacé, tapis au sol', () => {
    const models = [...EQUIPMENT.platform.models, ...EQUIPMENT.belt.models].map(model => model.value);
    expect(models).toEqual(expect.arrayContaining(['prefab:springboard', 'prefab:slide', 'floor-belt']));
    expect(prefabs.springboard!.entities[0]!.spring?.height).toBe(1);
    const slope = prefabs.slide!.entities.find(entity => entity.shape === 'ramp')!;
    expect(slope.physics?.material).toBe('ice');
    const belt = createPiece({ entities: [] }, 'floor-belt', 0, 0);
    expect(belt.mechanism?.type).toBe('conveyor');
    expect(belt.size[1]).toBeLessThanOrEqual(0.06);
    expect(() => room([...prefabs.slide!.entities.map(entity => ({ ...entity, id: `slide-${entity.id}` }))])).not.toThrow();
  });

  it('le toboggan glacé : R-01 ne peut pas le monter, et glisse jusqu’en bas une fois lancé', () => {
    const slide = (ice: boolean) => new World(room(prefabs.slide!.entities.map(entity => ({ ...entity, id: `t-${entity.id}`, ...(ice ? {} : { physics: undefined }) }) as Entity)));
    for (const ice of [true, false]) {
      const world = slide(ice);
      put(world, 0, 0, 1.2);
      world.heading = 0;
      for (let i = 0; i < 240; i++) world.drive(1, 0, 1 / 60);
      // Up the ramp (toward −z) on concrete, stuck at its foot on ice.
      if (ice) expect(world.player[2]).toBeGreaterThan(1); else expect(world.player[2]).toBeLessThan(-1);
    }
    const world = slide(true);
    put(world, 0, 0.48, -0.6);
    world.heading = Math.PI;
    for (let i = 0; i < 20; i++) world.drive(1, 0, 1 / 60);
    for (let i = 0; i < 180; i++) world.drive(0, 0, 1 / 60);
    expect(world.player[1]).toBeCloseTo(0, 2);
    expect(world.player[2]).toBeGreaterThan(1);
  });
});
