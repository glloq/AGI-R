import { describe, expect, it } from 'vitest';
import document from '../src/content/demos/cellule.json';
import { kitAssetFits, kitAssetFor } from '../src/content/asset-kit';
import { ROBOT_ARM_MODEL } from '../src/content/bundled-models';
import { findLabScene } from '../src/content/lab-catalog';
import { levelIssues } from '../src/content/level-checks';
import { roomSchema, ROOM_SCHEMA_VERSION, type Entity, type Room } from '../src/content/room';
import { World } from '../src/runtime/world';

/*
 * Demo 2b « Cellule robotisée » (docs/45): the arm half of the automation rooms. The bin pushed
 * onto the plate starts the arm's cycle, three parts print the code of the exit keypad.
 */
const room: Room = roomSchema.parse(document);
const exit = room.entities.find(entity => entity.id === 'exit')!;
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
const overlap = (a: Entity, b: Entity) => [0, 1, 2].every(axis => Math.abs(a.position[axis]! - b.position[axis]!) < (a.size[axis]! + b.size[axis]!) / 2 - 2e-3);

/** R-01 pushes the bin east onto the plate, one step [E] at a time, following it. */
function loadPlate() {
  const world = new World(room);
  expect(drive(world, -3.35, 0.2) && drive(world, -3.35, -0.7)).toBe(true);
  world.heading = -Math.PI / 2;
  let pushes = 0;
  while (!world.signalValue('pick-plate') && pushes < 12) {
    expect(world.interact('crate'), `poussée ${pushes + 1}`).toBe(true);
    pushes++;
    expect(drive(world, world.player[0] + 0.25, -0.7)).toBe(true);
    world.heading = -Math.PI / 2;
  }
  expect(world.signalValue('pick-plate')).toBe(true);
  return world;
}

describe('Démo 2b · Cellule robotisée', () => {
  it('est un document de niveau au schéma courant, sans erreur de niveau, chargé par le Lab', async () => {
    expect(document.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(levelIssues(room).filter(issue => issue.severity === 'error')).toEqual([]);
    expect(roomSchema.parse(await findLabScene('demo-cellule')!.load()).id).toBe('demo-cellule');
    expect(room.entities.find(entity => entity.id === 'robot-arm-cell-1-arm')?.importedModel).toBe(ROBOT_ARM_MODEL);
  });

  it('modèles adaptés à leur mécanisme, aucun solide n’en chevauche un autre, départ libre', () => {
    const modelled = room.entities.filter(item => item.model !== undefined && item.mechanism !== undefined && !item.backstage);
    expect(modelled.length).toBeGreaterThan(5);
    for (const item of modelled) expect(kitAssetFits(kitAssetFor(item), item.mechanism!.type), item.id).toBe(true);
    const structure = new Set(['floor', 'ceiling', 'west', 'east', 'north', 'south']);
    const solids = room.entities.filter(entity => entity.solid && !structure.has(entity.id));
    for (const [index, a] of solids.entries()) {
      for (const b of solids.slice(index + 1)) expect(overlap(a, b), `${a.id} / ${b.id}`).toBe(false);
    }
    expect(new World(room).canSpawn(room.spawn)).toBe(true);
  });

  it('se résout de bout en bout : bac poussé, trois pièces, code imprimé, sortie', () => {
    const world = loadPlate();
    expect(world.canExit(exit)).toBe(false);
    let made = world.signalValue('made') as number;
    for (let t = 0; t < 30 && made < 3; t++) {
      settle(world, 1);
      made = world.signalValue('made') as number;
    }
    expect(made).toBe(3);
    expect(world.active('made-lamp-3')).toBe(true);
    // The printer takes its three seconds, then the sheet lies in front of it.
    expect(world.signalValue('sheet')).toBe(false);
    settle(world, 3.5);
    expect(world.signalValue('sheet')).toBe(true);
    // The printed code at the exit keypad, on the south wall.
    expect(drive(world, -2.5, 0.6) && drive(world, 1.3, 2.8)).toBe(true);
    world.heading = Math.PI;
    expect(world.apply({ type: 'answer', entity: 'keypad', text: '5308' })).toBe('accepted');
    settle(world, 0.2);
    expect(world.canExit(exit)).toBe(true);
    expect(drive(world, 3.0, 2.9)).toBe(true);
  });

  it('le bras suit la pose de son cycle et le sélecteur change sa cadence', () => {
    const world = loadPlate();
    const poses = new Set<number>();
    for (let t = 0; t < 60; t++) {
      settle(world, 0.1);
      poses.add(world.signalValue('pose') as number);
    }
    expect([...poses].sort()).toEqual([1, 2, 3, 4]);
    expect(world.signalValue('cadence')).toBe(1);
    expect(drive(world, -1.0, 0.4) && drive(world, 0.6, -0.8)).toBe(true);
    world.heading = 0;
    expect(world.interact('robot-arm-cell-1-selector')).toBe(true);
    expect(world.signalValue('cadence')).toBe(1.5);
  });

  it('sans bac sur la plaque, le bras ne bouge pas et rien ne s’imprime', () => {
    const world = new World(room);
    settle(world, 15);
    expect(world.signalValue('made')).toBe(0);
    // The cycle never started: its pose channel reads nothing, the arm stays at rest.
    expect(world.signalValue('pose')).toBe(0);
    expect(world.signalValue('sheet')).toBe(false);
  });
});
