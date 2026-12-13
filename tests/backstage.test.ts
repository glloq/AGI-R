import { expect, test } from 'vitest';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { logicMechanisms } from '../src/content/asset-kit';
import { animationCellRoom, animationCinematicRoom, animationConveyorRoom, animationLightingRoom, animationPuzzleRoom, animationSequenceRoom } from './fixtures/scenes/animation-scenes';
import { World } from '../src/runtime/world';
import { animatedRoom, light, logic, prop, ticks, toggle } from './animation-helpers';

const issues = (room: unknown) => {
  const result = roomSchema.safeParse(room);
  return result.success ? [] : result.error.issues.map(issue => issue.message);
};
const wired = (backstage: boolean) => animatedRoom({
  entities: [toggle('bouton', [3, 0.5, 3], true), { ...logic('porte', { type: 'or' }), ...(backstage ? { backstage: true } : {}) }, light('lampe')],
  links: [{ from: 'bouton', to: 'porte', input: 'a' }, { from: 'porte', to: 'lampe' }],
});

test('une salle v25 migre jusqu’à la version courante sans autre changement : ses blocs logiques restent visibles', () => {
  const room = wired(false);
  const migrated = roomSchema.parse({ ...room, schemaVersion: 25 });
  expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(26);
  expect(migrated.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(migrated.entities.find(entity => entity.id === 'porte')!.backstage).toBeUndefined();
  expect(migrated.entities).toEqual(roomSchema.parse(room).entities);
});

test('seul un bloc logique non solide peut être mis en coulisses', () => {
  expect(issues(wired(true))).toEqual([]);
  expect(issues(animatedRoom({ entities: [prop('caisse', [1, 0.2, 1], [0.4, 0.4, 0.4], false, { backstage: true })] })))
    .toContain('Seul un bloc logique (porte, mémoire, bloc d’animation) ou un point sonore peut être en coulisses.');
  expect(issues(animatedRoom({ entities: [{ ...light('lampe'), backstage: true }] })))
    .toContain('Seul un bloc logique (porte, mémoire, bloc d’animation) ou un point sonore peut être en coulisses.');
  expect(issues(animatedRoom({ entities: [{ ...logic('porte', { type: 'or' }), solid: true, backstage: true }] })))
    .toContain('Un bloc en coulisses n’est pas solide.');
  // Every pure logic mechanism is listed once, the three animation blocks among them.
  expect(new Set(logicMechanisms).size).toBe(logicMechanisms.length);
  expect(logicMechanisms).toEqual(expect.arrayContaining(['and', 'or', 'latch', 'animation', 'animation-state', 'animation-value']));
});

test('un bloc en coulisses calcule comme un bloc visible, mais n’est pas là pour le joueur', () => {
  const states = [false, true].map(backstage => {
    const world = new World(wired(backstage));
    ticks(world, 10);
    const gate = world.room.entities.find(entity => entity.id === 'porte')!;
    return { lamp: world.active('lampe'), gate: world.active('porte'), seen: world.visible(gate) };
  });
  expect(states[0]).toEqual({ lamp: true, gate: true, seen: true });
  expect(states[1]).toEqual({ lamp: true, gate: true, seen: false });
});

test('les scènes ANIM gardent leurs blocs d’animation en coulisses', () => {
  const scenes = { animationLightingRoom, animationConveyorRoom, animationCellRoom, animationSequenceRoom, animationCinematicRoom, animationPuzzleRoom };
  for (const [name, build] of Object.entries(scenes)) {
    const room = roomSchema.parse(build());
    const blocks = room.entities.filter(entity => entity.mechanism?.type.startsWith('animation'));
    expect(blocks.length, name).toBeGreaterThan(0);
    expect(blocks.every(entity => entity.backstage === true), name).toBe(true);
  }
});
