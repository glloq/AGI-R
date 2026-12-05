import { describe, expect, it } from 'vitest';
import document from '../src/content/demos/annonces.json';
import { kitAssetFits, kitAssetFor } from '../src/content/asset-kit';
import { findLabScene } from '../src/content/lab-catalog';
import { levelIssues } from '../src/content/level-checks';
import { roomSchema, ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { World } from '../src/runtime/world';

/*
 * Demo 3b « Annonces » (docs/45): the order announced by a speaker (sequence), then the melody of
 * a PA horn typed on a keypad (speaker tones, compare), played through the world.
 */
const room: Room = roomSchema.parse(document);
const order = (id: string) => `speaker-order-1-${id}`;
const tune = (id: string) => `pa-tune-1-${id}`;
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
const press = (world: World, id: string) => {
  expect(world.interact(id), id).toBe(true);
  settle(world, 0.6);
};

/** The call button, then the three buttons in the order heard. */
function firstDoor() {
  const world = new World(room);
  expect(drive(world, -0.75, 1.1)).toBe(true);
  world.heading = 0;
  press(world, order('call'));
  expect(world.announcements().some(heard => heard.message.includes('bouton 2, puis bouton 3, puis bouton 1'))).toBe(true);
  expect(drive(world, 0.75, 1.1)).toBe(true);
  world.heading = 0;
  for (const button of ['b2', 'b3', 'b1']) press(world, order(button));
  settle(world, 1);
  expect(world.active(order('door'))).toBe(true);
  return world;
}

describe('Démo 3b · Annonces', () => {
  it('est un document de niveau au schéma courant, sans erreur de niveau, chargé par le Lab', async () => {
    expect(document.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(levelIssues(room).filter(issue => issue.severity === 'error')).toEqual([]);
    expect(roomSchema.parse(await findLabScene('demo-annonces')!.load()).id).toBe('demo-annonces');
    const modelled = room.entities.filter(item => item.model !== undefined && item.mechanism !== undefined && !item.backstage);
    for (const item of modelled) expect(kitAssetFits(kitAssetFor(item), item.mechanism!.type), item.id).toBe(true);
    expect(new World(room).canSpawn(room.spawn)).toBe(true);
  });

  it('se résout de bout en bout : ordre annoncé, mélodie entendue puis tapée, sortie', () => {
    const world = firstDoor();
    // Through the first door: the horn plays its melody as R-01 comes near.
    expect(route(world, [[0, 1.0], [0, -0.6]])).toBe(true);
    settle(world, 0.5);
    const horn = world.announcements().find(heard => heard.entity.id === tune('horn'));
    expect(horn?.message).toContain('mélodie');
    expect(world.active(tune('door'))).toBe(false);
    expect(drive(world, 0.75, -1.3)).toBe(true);
    world.heading = 0;
    expect(world.apply({ type: 'enter-number', entity: tune('keypad'), value: 3142 })).toBe(true);
    settle(world, 1);
    expect(world.active(tune('door'))).toBe(true);
    expect(route(world, [[0, -1.4], [0, -3.1]])).toBe(true);
    expect(world.canExit(room.entities.find(entity => entity.id === 'exit')!)).toBe(true);
  });

  it('un mauvais ordre ou une mauvaise mélodie n’ouvrent rien', () => {
    const world = new World(room);
    expect(drive(world, 0.75, 1.1)).toBe(true);
    world.heading = 0;
    for (const button of ['b1', 'b2', 'b3']) press(world, order(button));
    settle(world, 1);
    expect(world.active(order('door'))).toBe(false);
    const solved = firstDoor();
    expect(route(solved, [[0, 1.0], [0, -0.6], [0.75, -1.3]])).toBe(true);
    solved.heading = 0;
    solved.apply({ type: 'enter-number', entity: tune('keypad'), value: 1234 });
    settle(solved, 1);
    expect(solved.active(tune('door'))).toBe(false);
  });
});
