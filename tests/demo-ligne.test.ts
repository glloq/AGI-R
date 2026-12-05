import { describe, expect, it } from 'vitest';
import document from '../src/content/demos/ligne.json';
import { kitAssetFits, kitAssetFor } from '../src/content/asset-kit';
import { findLabScene } from '../src/content/lab-catalog';
import { levelIssues } from '../src/content/level-checks';
import { roomSchema, ROOM_SCHEMA_VERSION, type Entity, type Room } from '../src/content/room';
import { World } from '../src/runtime/world';

/*
 * Demo 2a « Ligne de production » (docs/45): the line half of the automation rooms. A level
 * document built from the catalogue and the animation workshop, played through the world.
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
/** R-01 in front of a desk control (south side), facing it, then E. */
const press = (world: World, id: string) => {
  const control = room.entities.find(entity => entity.id === id)!;
  expect(drive(world, control.position[0], 2.45), id).toBe(true);
  world.heading = 0;
  return world.interact(id);
};
const overlap = (a: Entity, b: Entity) => [0, 1, 2].every(axis => Math.abs(a.position[axis]! - b.position[axis]!) < (a.size[axis]! + b.size[axis]!) / 2 - 2e-3);

/** Arrival, the fly-over skipped, then the line started with its guard closed and the belt given speed. */
function startLine() {
  const world = new World(room);
  expect(world.animation?.cinematic?.clip).toBe('survol');
  expect(world.apply({ type: 'cinematic-skip' })).toBe(true);
  expect(world.animation?.cinematic).toBeUndefined();
  expect(press(world, 'start')).toBe(true);
  settle(world, 2.5);
  // The start-up waits for the guard: nothing runs yet.
  expect(world.signalValue('line-run')).toBe(false);
  expect(world.active('neon-1')).toBe(true);
  expect(press(world, 'guard-button')).toBe(true);
  settle(world, 0.6);
  expect(world.signalValue('guard')).toBe(true);
  expect(world.active('guard-lamp')).toBe(true);
  expect(world.signalValue('line-run')).toBe(true);
  // At the first notch the belt has no speed: the crank gives it.
  expect(world.signalValue('belt-speed')).toBeCloseTo(0);
  for (let notch = 0; notch < 3; notch++) expect(press(world, 'crank')).toBe(true);
  expect(world.signalValue('belt-speed')).toBeCloseTo(0.9);
  return world;
}

describe('Démo 2a · Ligne de production', () => {
  it('est un document de niveau au schéma courant, sans erreur de niveau, chargé par le Lab', async () => {
    expect(document.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(levelIssues(room).filter(issue => issue.severity === 'error')).toEqual([]);
    expect(roomSchema.parse(await findLabScene('demo-ligne')!.load()).id).toBe('demo-ligne');
  });

  it('modèles adaptés à leur mécanisme, aucun solide n’en chevauche un autre, départ libre', () => {
    const modelled = room.entities.filter(item => item.model !== undefined && item.mechanism !== undefined && !item.backstage);
    expect(modelled.length).toBeGreaterThan(8);
    for (const item of modelled) expect(kitAssetFits(kitAssetFor(item), item.mechanism!.type), item.id).toBe(true);
    const structure = new Set(['floor', 'ceiling', 'west', 'east', 'north', 'south']);
    const solids = room.entities.filter(entity => entity.solid && !structure.has(entity.id));
    for (const [index, a] of solids.entries()) {
      for (const b of solids.slice(index + 1)) expect(overlap(a, b), `${a.id} / ${b.id}`).toBe(false);
    }
    expect(new World(room).canSpawn(room.spawn)).toBe(true);
  });

  it('se résout de bout en bout : ligne, carter, vitesse, bac livré, trappe ouverte', () => {
    const world = startLine();
    expect(world.canExit(exit)).toBe(false);
    settle(world, 9);
    expect(world.signalValue('pick-plate')).toBe(true);
    // The belt stops once the bin is on the plate; the hatch towards the cell opens.
    expect(world.signalValue('belt-on')).toBe(false);
    expect(world.signalValue('delivered')).toBe(true);
    expect(drive(world, 3.0, 2.45) && drive(world, 3.2, -2.8)).toBe(true);
    expect(world.canExit(exit)).toBe(true);
  });

  it('l’arrêt d’urgence fige le tapis cinq secondes et le plafonnier clignote', () => {
    const world = startLine();
    settle(world, 1);
    expect(world.signalValue('belt-on')).toBe(true);
    expect(world.active('work-light')).toBe(true);
    expect(press(world, 'estop')).toBe(true);
    settle(world, 0.2);
    expect(world.signalValue('belt-on')).toBe(false);
    const blink = new Set<boolean>();
    for (let t = 0; t < 30; t++) {
      settle(world, 0.1);
      blink.add(world.active('work-light'));
    }
    expect([...blink].sort()).toEqual([false, true]);
    settle(world, 3);
    expect(world.signalValue('belt-on')).toBe(true);
    expect(world.active('work-light')).toBe(true);
  });

  it('sans le carter fermé, la ligne ne démarre jamais et la trappe reste fermée', () => {
    const world = new World(room);
    world.apply({ type: 'cinematic-skip' });
    expect(press(world, 'start')).toBe(true);
    settle(world, 15);
    expect(world.signalValue('line-run')).toBe(false);
    expect(world.signalValue('pick-plate')).toBe(false);
    expect(world.canExit(exit)).toBe(false);
  });
});
