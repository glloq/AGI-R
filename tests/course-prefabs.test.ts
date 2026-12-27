import { beforeAll, describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { insertPrefab, prefabLibrary } from '../src/content/prefabs';
import { EQUIPMENT } from '../src/content/equipment';
import { registerFamily } from '../src/runtime/families';
import { AnimationEngine } from '../src/runtime/animation/engine';
import { World } from '../src/runtime/world';
import type { Room } from '../src/content/room';

beforeAll(() => registerFamily('animation', AnimationEngine));

const shell = (): Room => roomSchema.parse({ ...createClosedRoom('t', 'T', { width: 8, depth: 8, height: 3 }), spawn: [-3, 0, 3] });
const placed = (key: string) => insertPrefab(shell(), key, [0, 0, 0]);
const find = (world: World, suffix: string) => world.room.entities.find(entity => entity.id.endsWith(`-${suffix}`))!;

describe('parcours en un clic (lot P-5)', () => {
  it('trois cartes dans « Plateformes », chacune un groupe valide', () => {
    const models = EQUIPMENT.platform.models.map(model => model.value);
    for (const key of ['course-steps', 'course-bridge', 'course-jumps']) {
      expect(models).toContain(`prefab:${key}`);
      expect(prefabLibrary[key]!.entities.length).toBeGreaterThan(3);
      const room = placed(key);
      expect(room.entities.filter(entity => entity.assembly === `${key}-1`)).toHaveLength(prefabLibrary[key]!.entities.length);
    }
    // Two of the same in a room: their own ids.
    const twice = insertPrefab(placed('course-steps'), 'course-steps', [0, 0, 2]);
    expect(new Set(twice.entities.map(entity => entity.id)).size).toBe(twice.entities.length);
  });

  it('escalier : 4 plateformes de 12 cm en 12 cm, chacune à un saut simple de la précédente', () => {
    const decks = prefabLibrary['course-steps']!.entities;
    expect(decks.map(entity => entity.form?.params?.h)).toEqual([0.12, 0.24, 0.36, 0.48]);
    expect(decks.every(entity => entity.form?.shape === 'platform')).toBe(true);
  });

  it('pont : R-01 posé sur le pont mobile passe au-dessus du trou jusqu’au quai d’arrivée', () => {
    const world = new World(placed('course-bridge'));
    const bridge = find(world, 'pont');
    expect(bridge.route?.mode).toBe('cycle');
    const start = world.position(bridge)[0];
    world.placeRobot(start, 0, 0);
    world.player[1] = 0.07;
    let farthest = world.player[0];
    for (let i = 0; i < 6 * 30; i++) { world.step(0, 0, 1 / 30); farthest = Math.max(farthest, world.player[0]); }
    expect(world.falls).toBe(0);
    expect(farthest - start).toBeGreaterThan(1.1);
  });

  it('salle de sauts : le tremplin lance R-01 sur la corniche de 90 cm', () => {
    const world = new World(placed('course-jumps'));
    const board = find(world, 'tremplin');
    expect(board.spring?.height).toBe(1);
    const [x, , z] = world.position(board);
    world.placeRobot(x, z + 0.7, 0);
    for (let i = 0; i < 20; i++) world.step(0, 0, 1 / 30);
    // Thrown up while driving on: it lands on the ledge behind the board, and stays there.
    for (let i = 0; i < 32; i++) world.step(0, -1, 1 / 30);
    for (let i = 0; i < 30; i++) world.step(0, 0, 1 / 30);
    expect(world.springThrows).toBeGreaterThan(0);
    expect(world.player[1]).toBeCloseTo(0.9, 2);
    expect(Math.abs(world.player[2] - world.position(find(world, 'corniche'))[2])).toBeLessThan(0.3);
  });
});
