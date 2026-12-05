import { describe, expect, it } from 'vitest';
import document from '../src/content/demos/atelier.json';
import { kitAssetFits, kitAssetFor } from '../src/content/asset-kit';
import { ROBOT_ARM_MODEL } from '../src/content/bundled-models';
import { findLabScene } from '../src/content/lab-catalog';
import { levelIssues } from '../src/content/level-checks';
import { roomSchema, ROOM_SCHEMA_VERSION, type Entity, type Room } from '../src/content/room';
import { World } from '../src/runtime/world';

/*
 * Demo 2 « Atelier de production » (docs/45): the automation room. A level document built from
 * the catalogue, the prefabs and the animation workshop, played through the world.
 */
const room: Room = roomSchema.parse(document);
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
  expect(world.signalValue('line-run')).toBe(true);
  // At the first notch the belt has no speed: the crank gives it.
  expect(world.signalValue('belt-speed')).toBeCloseTo(0);
  for (let notch = 0; notch < 3; notch++) expect(press(world, 'crank')).toBe(true);
  expect(world.signalValue('belt-speed')).toBeCloseTo(0.9);
  return world;
}

describe('Démo 2 · Atelier de production', () => {
  it('est un document de niveau au schéma courant, sans erreur de niveau, chargé par le Lab', async () => {
    expect(document.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(levelIssues(room).filter(issue => issue.severity === 'error')).toEqual([]);
    expect(roomSchema.parse(await findLabScene('demo-atelier')!.load()).id).toBe('demo-atelier');
    expect(room.entities.find(entity => entity.id === 'robot-arm-cell-1-arm')?.importedModel).toBe(ROBOT_ARM_MODEL);
  });

  it('modèles adaptés à leur mécanisme, aucun solide n’en chevauche un autre, départ libre', () => {
    const modelled = room.entities.filter(item => item.model !== undefined && item.mechanism !== undefined && !item.backstage);
    expect(modelled.length).toBeGreaterThan(10);
    for (const item of modelled) expect(kitAssetFits(kitAssetFor(item), item.mechanism!.type), item.id).toBe(true);
    const structure = new Set(['floor', 'ceiling', 'west', 'east', 'north', 'south']);
    const solids = room.entities.filter(entity => entity.solid && !structure.has(entity.id));
    for (const [index, a] of solids.entries()) {
      for (const b of solids.slice(index + 1)) {
        // The pieces of one prefab bay meet on purpose (wall, frame, leaf).
        const sameBay = a.id.startsWith('printer-code-1-') && b.id.startsWith('printer-code-1-');
        if (!sameBay) expect(overlap(a, b), `${a.id} / ${b.id}`).toBe(false);
      }
    }
    expect(new World(room).canSpawn(room.spawn)).toBe(true);
  });

  it('se résout de bout en bout : ligne, carter, vitesse, bras, trois pièces, code imprimé, sortie', () => {
    const world = startLine();
    settle(world, 9);
    expect(world.signalValue('pick-plate')).toBe(true);
    // The belt stops once the bin is on the plate; the arm cycles and validates a part each time.
    expect(world.signalValue('belt-on')).toBe(false);
    let made = world.signalValue('made') as number;
    for (let t = 0; t < 30 && made < 3; t++) {
      settle(world, 1);
      made = world.signalValue('made') as number;
    }
    expect(made).toBe(3);
    expect(world.active('made-lamp-3')).toBe(true);
    // The printer takes its three seconds, then the sheet lies in its tray.
    expect(world.signalValue('printer-code-1-sheet')).toBe(false);
    settle(world, 3.5);
    expect(world.signalValue('printer-code-1-sheet')).toBe(true);
    // The printed code at the exit keypad, then the door and the hatch beyond.
    expect(drive(world, 2.6, 2.45) && drive(world, 2.9, 1.0) && drive(world, 1.85, -1.6) && drive(world, -1.25, -1.8)).toBe(true);
    world.heading = 0;
    expect(world.apply({ type: 'answer', entity: 'printer-code-1-keypad', text: '5308' })).toBe('accepted');
    settle(world, 1);
    expect(world.active('printer-code-1-door')).toBe(true);
    expect(drive(world, -2.0, -2.0) && drive(world, -2.0, -3.1) && drive(world, -0.4, -3.3)).toBe(true);
    expect(world.canExit(room.entities.find(entity => entity.id === 'exit')!)).toBe(true);
  });

  it('le bras suit la pose de son cycle et le sélecteur change sa cadence', () => {
    const world = startLine();
    settle(world, 9);
    const poses = new Set<number>();
    for (let t = 0; t < 60; t++) {
      settle(world, 0.1);
      poses.add(world.signalValue('pose') as number);
    }
    expect([...poses].sort()).toEqual([1, 2, 3, 4]);
    expect(world.signalValue('cadence')).toBe(1);
    expect(drive(world, 3.5, -1.3)).toBe(true);
    world.heading = 0;
    expect(world.interact('robot-arm-cell-1-selector')).toBe(true);
    expect(world.signalValue('cadence')).toBe(1.5);
  });

  it('l’arrêt d’urgence fige le tapis et le bras cinq secondes, le plafonnier clignote, le lot en cours est rebuté', () => {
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
    settle(world, 12);
    expect(world.signalValue('made')).toBeGreaterThan(0);
    // A second stop scraps the batch: the count starts again from zero.
    expect(press(world, 'estop')).toBe(true);
    settle(world, 0.2);
    expect(world.signalValue('made')).toBe(0);
    expect(world.active('made-lamp-1')).toBe(false);
  });

  it('sans le carter fermé, la ligne ne démarre jamais', () => {
    const world = new World(room);
    world.apply({ type: 'cinematic-skip' });
    expect(press(world, 'start')).toBe(true);
    settle(world, 15);
    expect(world.signalValue('line-run')).toBe(false);
    expect(world.signalValue('pick-plate')).toBe(false);
    expect(world.signalValue('made')).toBe(0);
  });
});
