import { describe, expect, it } from 'vitest';
import document from '../src/content/demos/accueil.json';
import { kitAssetFits, kitAssetFor } from '../src/content/asset-kit';
import { findLabScene } from '../src/content/lab-catalog';
import { levelIssues } from '../src/content/level-checks';
import { roomSchema, ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { World } from '../src/runtime/world';

/*
 * Demo 1 « Accueil » (docs/45): a level document built from the catalogue and the prefabs, played
 * from start to finish through the world, the way a player solves it.
 */
const room: Room = roomSchema.parse(document);
const entity = (id: string) => room.entities.find(item => item.id === id)!;
const settle = (world: World, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 30); i++) world.step(0, 0, 1 / 30);
};
/** Drives R-01 to (x, z); false if it gets stuck. */
const drive = (world: World, x: number, z: number) => {
  for (let i = 0; i < 600; i++) {
    const dx = x - world.player[0];
    const dz = z - world.player[2];
    if (Math.hypot(dx, dz) < 0.05) return true;
    world.step(dx, dz, Math.min(1 / 30, Math.hypot(dx, dz) / 1.3));
  }
  return false;
};
/** Drives through a list of points. */
const route = (world: World, points: readonly [number, number][]) => points.every(([x, z]) => drive(world, x, z));
const face = (world: World, heading: number) => { world.heading = heading; };

/** The whole walkthrough up to the corridor; each step checked on the way. */
function solve() {
  const world = new World(room);
  // Hall: the ceiling speaker greets R-01 once it leaves the mat.
  expect(route(world, [[0, 2.6], [-2.75, 0.7]])).toBe(true);
  expect(world.active('welcome')).toBe(true);
  face(world, 0);
  expect(world.interact('intercom-code-1-intercom')).toBe(true);
  settle(world, 0.2);
  expect(world.announcements().some(heard => heard.message.includes('4 0 9 1'))).toBe(true);
  expect(drive(world, -1.25, 0.7)).toBe(true);
  face(world, 0);
  expect(world.apply({ type: 'answer', entity: 'intercom-code-1-keypad', text: '4091' })).toBe('accepted');
  settle(world, 1);
  // Office: the floppy, the console, the lamp.
  expect(route(world, [[-2, 0.6], [-2, -1.6], [-3.9, -1.35]])).toBe(true);
  expect(world.apply({ type: 'interact', entity: 'disk-lamp' })).toBe(true);
  expect(world.apply({ type: 'lamp' })).toBe(false);
  expect(route(world, [[-2.5, -2.0], [-2.5, -3.6]])).toBe(true);
  face(world, 0);
  expect(world.apply({ type: 'console', entity: 'console', op: 'power-on' })).toBe(true);
  expect(world.apply({ type: 'console', entity: 'console', op: 'insert', item: 'disk-lamp' })).toBe(true);
  settle(world, 0.2);
  expect(world.active('console')).toBe(true);
  expect(world.installed).toContain('lamp');
  // The password shows under the robot lamp only.
  expect(route(world, [[-3.0, -2.0]])).toBe(true);
  face(world, Math.PI / 2);
  settle(world, 0.1);
  expect(world.active('password')).toBe(false);
  expect(world.apply({ type: 'lamp' })).toBe(true);
  settle(world, 0.2);
  expect(world.active('password')).toBe(true);
  return world;
}

describe('Démo 1 · Accueil', () => {
  it('est un document de niveau au schéma courant, sans erreur de niveau, et chargé par le Lab', async () => {
    expect(document.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(levelIssues(room).filter(issue => issue.severity === 'error')).toEqual([]);
    const scene = findLabScene('demo-accueil')!;
    expect(roomSchema.parse(await scene.load()).id).toBe('demo-accueil');
  });

  it('chaque modèle à mécanisme est un modèle prévu pour lui', () => {
    const modelled = room.entities.filter(item => item.model !== undefined && item.mechanism !== undefined && !item.backstage);
    expect(modelled.length).toBeGreaterThan(5);
    for (const item of modelled) expect(kitAssetFits(kitAssetFor(item), item.mechanism!.type), item.id).toBe(true);
  });

  it('se résout de bout en bout : interphone, digicode, disquette, console, lampe, terminal, alimentation, monte-charge', () => {
    const world = solve();
    // Hall again: the terminal by the glass door. The 1998 password is a decoy (Ghost Protocol).
    expect(route(world, [[-2.5, -1.2], [-2, -1.2], [-2, 0.8], [3.5, 1.2]])).toBe(true);
    face(world, 0);
    expect(world.apply({ type: 'answer', entity: 'terminal', text: 'NEUTRON' })).toBe('ghost');
    expect(world.active('terminal')).toBe(false);
    // The glass door does not open on presence alone.
    expect(drive(world, 2.4, 1.0)).toBe(true);
    settle(world, 1);
    expect(world.active('door-auto-glass-1-door')).toBe(false);
    expect(drive(world, 3.5, 1.2)).toBe(true);
    face(world, 0);
    expect(world.apply({ type: 'answer', entity: 'terminal', text: 'photon' })).toBe('accepted');
    expect(route(world, [[2.4, 1.0]])).toBe(true);
    settle(world, 1);
    expect(world.active('door-auto-glass-1-door')).toBe(true);
    // Service corridor: the power switch lights it, unlocks the lift and the speaker says so.
    expect(route(world, [[2.4, -1.0], [3.3, -0.7]])).toBe(true);
    const lift = entity('exit');
    expect(world.canExit(lift)).toBe(false);
    face(world, Math.PI);
    expect(world.interact('corridor-switch')).toBe(true);
    settle(world, 0.2);
    expect(world.active('corridor-light')).toBe(true);
    expect(world.canExit(lift)).toBe(true);
    expect(world.announcements().some(heard => heard.entity.id === 'lift-speaker')).toBe(true);
    expect(route(world, [[3.6, -3.3]])).toBe(true);
  });

  it('le code donné, la porte du bureau reste ouverte : R-01 ne peut pas s’y enfermer', () => {
    const world = solve();
    settle(world, 12);
    expect(world.active('intercom-code-1-door')).toBe(true);
  });

  it('sans la disquette, la lampe reste refusée et le mot de passe caché', () => {
    const world = new World(room);
    expect(world.capability('lamp')).toBe('locked');
    expect(world.apply({ type: 'lamp' })).toBe(false);
    expect(world.active('password')).toBe(false);
  });
});
