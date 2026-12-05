import { describe, expect, it } from 'vitest';
import document from '../src/content/demos/coffre.json';
import { kitAssetFits, kitAssetFor } from '../src/content/asset-kit';
import { findLabScene } from '../src/content/lab-catalog';
import { levelIssues } from '../src/content/level-checks';
import { roomSchema, ROOM_SCHEMA_VERSION, type Entity, type Room } from '../src/content/room';
import { World } from '../src/runtime/world';

/*
 * Demo 3c « Coffre et sas » (docs/45): a chest whose code is the sum of two stepped controls,
 * the code chosen by the day/night mode, the access card of an interlocked airlock, a rising edge
 * logging each passage, and an exit opened by exactly one armed alarm zone.
 */
const room: Room = roomSchema.parse(document);
const outerDoor = 'door-fuse-1-door';
const innerDoor = 'door-fuse-2-door';
const reader = 'door-fuse-1-box';
const settle = (world: World, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 30); i++) world.step(0, 0, 1 / 30);
};
const drive = (world: World, x: number, z: number) => {
  for (let i = 0; i < 900; i++) {
    const dx = x - world.player[0];
    const dz = z - world.player[2];
    if (Math.hypot(dx, dz) < 0.05) return true;
    world.step(dx, dz, Math.min(1 / 30, Math.hypot(dx, dz) / 1.3));
  }
  return false;
};
const route = (world: World, points: readonly [number, number][]) => points.every(([x, z]) => drive(world, x, z));
/** R-01 in front of a control of the south wall, facing it, then E `times` times. */
const press = (world: World, id: string, times = 1) => {
  const control = room.entities.find(entity => entity.id === id)!;
  expect(drive(world, control.position[0], 3.6), id).toBe(true);
  world.heading = Math.PI;
  for (let i = 0; i < times; i++) expect(world.interact(id), id).toBe(true);
  settle(world, 0.2);
};
const overlap = (a: Entity, b: Entity) => [0, 1, 2].every(axis => Math.abs(a.position[axis]! - b.position[axis]!) < (a.size[axis]! + b.size[axis]!) / 2 - 2e-3);

/** The chest opened by day: wheel 3 + lever 2 = 5, then the card taken. */
function cardByDay() {
  const world = new World(room);
  expect(world.signalValue('target')).toBe(8);
  press(world, 'mode');
  expect(world.signalValue('target')).toBe(5);
  expect(world.active('mode-lamp')).toBe(false);
  press(world, 'wheel', 2);
  press(world, 'lever');
  expect(world.signalValue('total')).toBe(5);
  expect(world.signalValue('chest')).toBe(true);
  settle(world, 1.5);
  expect(drive(world, -2.8, 3.55)).toBe(true);
  world.heading = Math.PI;
  expect(world.interact('model-safe-1-card')).toBe(true);
  return world;
}

describe('Démo 3c · Coffre et sas', () => {
  it('est un document de niveau au schéma courant, sans erreur de niveau, chargé par le Lab', async () => {
    expect(document.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(levelIssues(room).filter(issue => issue.severity === 'error')).toEqual([]);
    expect(roomSchema.parse(await findLabScene('demo-coffre')!.load()).id).toBe('demo-coffre');
  });

  it('modèles adaptés à leur mécanisme, aucun solide n’en chevauche un autre, départ libre', () => {
    const modelled = room.entities.filter(item => item.model !== undefined && item.mechanism !== undefined && !item.backstage);
    expect(modelled.length).toBeGreaterThan(8);
    for (const item of modelled) expect(kitAssetFits(kitAssetFor(item), item.mechanism!.type), item.id).toBe(true);
    const structure = new Set(['floor', 'ceiling', 'west', 'east', 'north', 'south']);
    const solids = room.entities.filter(entity => entity.solid && !structure.has(entity.id));
    const prefix = (entity: Entity) => /^(model-safe-1|door-fuse-1|door-fuse-2)-/.exec(entity.id)?.[1];
    for (const [index, a] of solids.entries()) {
      for (const b of solids.slice(index + 1)) {
        if (prefix(a) !== undefined && prefix(a) === prefix(b)) continue;
        expect(overlap(a, b), `${a.id} / ${b.id}`).toBe(false);
      }
    }
    expect(new World(room).canSpawn(room.spawn)).toBe(true);
  });

  it('se résout de bout en bout : coffre de jour, badge, sas inversé, une zone désarmée, sortie', () => {
    const world = cardByDay();
    // The card in the reader: the outer door opens, the inner one stays shut.
    expect(drive(world, 1.73, 1.65)).toBe(true);
    world.heading = 0;
    expect(world.interact(reader)).toBe(true);
    settle(world, 2.5);
    expect(world.active(outerDoor)).toBe(true);
    expect(world.active(innerDoor)).toBe(false);
    expect(route(world, [[1.0, 1.65], [1.0, 0.2], [2.3, -0.8]])).toBe(true);
    world.heading = 0;
    expect(world.interact('swap')).toBe(true);
    settle(world, 0.3);
    // Never both: the outer door closes as the inner one opens; the passage is logged once.
    expect(world.active(outerDoor)).toBe(false);
    expect(world.active(innerDoor)).toBe(true);
    expect(world.announcements().filter(heard => heard.entity.id === 'log')).toHaveLength(1);
    settle(world, 2.5);
    expect(route(world, [[1.0, -0.8], [1.0, -2.3], [1.5, -3.8]])).toBe(true);
    const exit = room.entities.find(entity => entity.id === 'exit')!;
    // Both zones armed: the siren on, the exit locked.
    expect(world.active('siren')).toBe(true);
    expect(world.canExit(exit)).toBe(false);
    world.heading = 0;
    expect(world.interact('zone-1')).toBe(true);
    expect(world.canExit(exit)).toBe(true);
    expect(world.active('siren')).toBe(true);
    // None armed is refused too.
    expect(drive(world, 2.3, -3.8)).toBe(true);
    world.heading = 0;
    expect(world.interact('zone-2')).toBe(true);
    expect(world.canExit(exit)).toBe(false);
    expect(world.active('siren')).toBe(false);
  });

  it('de nuit, le code 8 n’ouvre qu’avec l’alarme acquittée trois fois', () => {
    const world = new World(room);
    expect(world.active('mode-lamp')).toBe(true);
    // Wheel 6 + lever 2 (each control starts at its first step).
    press(world, 'wheel', 5);
    press(world, 'lever');
    expect(world.signalValue('total')).toBe(8);
    expect(world.signalValue('match')).toBe(true);
    expect(world.signalValue('chest')).toBe(false);
    press(world, 'ack', 2);
    expect(world.signalValue('chest')).toBe(false);
    press(world, 'ack');
    expect(world.signalValue('chest')).toBe(true);
    // The day code does not open by night.
    const other = new World(room);
    press(other, 'wheel', 2);
    press(other, 'lever');
    expect(other.signalValue('total')).toBe(5);
    expect(other.signalValue('chest')).toBe(false);
  });

  it('le sas ne s’ouvre pas sans badge, et ses deux portes ne s’ouvrent jamais ensemble', () => {
    const world = cardByDay();
    expect(world.active(outerDoor)).toBe(false);
    expect(drive(world, 1.73, 1.65)).toBe(true);
    world.heading = 0;
    expect(world.interact(reader)).toBe(true);
    for (let t = 0; t < 60; t++) {
      settle(world, 0.1);
      expect(world.active(outerDoor) && world.active(innerDoor)).toBe(false);
    }
  });
});
