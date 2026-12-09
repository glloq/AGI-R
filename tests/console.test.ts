import { expect, test } from 'vitest';
import { consoleFaces, faceIds } from '../src/content/console-faces';
import { consoleRoom } from './fixtures/scenes/console-lab';
import { roomSchema } from '../src/content/room-migrations';
import { BOOT_SECONDS, consoleScreen, READ_SECONDS } from '../src/runtime/console-screen';
import { World } from '../src/runtime/world';

const config = consoleRoom().entities.find(entity => entity.id === 'console')!.mechanism as Extract<ReturnType<typeof consoleRoom>['entities'][number]['mechanism'], { type: 'ai-console' }>;

function near(world: World, x: number, z: number) {
  world.player.splice(0, 3, x, 0, z);
  world.drive(0, 0, 1 / 30);
}

function wait(world: World, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 30) world.drive(0, 0, 1 / 30);
}

test('l’écran : éteint, logo, visage de repos avec clignement, lecture puis réaction', () => {
  const off = { power: false, disk: null, poweredAt: -Infinity, diskAt: -Infinity };
  expect(consoleScreen(config, off, undefined, 5).mode).toBe('off');
  const on = { ...off, power: true, poweredAt: 10 };
  expect(consoleScreen(config, on, undefined, 10.5).mode).toBe('boot');
  expect(consoleScreen(config, on, undefined, 10 + BOOT_SECONDS + 0.5)).toMatchObject({ mode: 'face', face: 'friendly', text: 'Bonjour R-01' });
  expect(consoleScreen(config, on, undefined, 18.05).face).toBe('blink');
  const disk = { id: 'disk-corrupt', content: { kind: 'corrupt' as const, label: 'Archive 7' } };
  const reading = { ...on, disk: 'disk-corrupt', diskAt: 20 };
  expect(consoleScreen(config, reading, disk, 20.2)).toMatchObject({ mode: 'disk', face: 'loading' });
  expect(consoleScreen(config, reading, disk, 20 + READ_SECONDS + 0.1)).toMatchObject({ mode: 'disk', face: 'error', text: 'Données corrompues.' });
});

test('un visage non déclaré par la salle n’est jamais affiché', () => {
  const sparse = { ...config, faces: ['neutral'] as typeof config.faces, idle: 'neutral' as const };
  const on = { power: true, disk: 'disk-access', poweredAt: 0, diskAt: 0 };
  const view = consoleScreen(sparse, on, { id: 'disk-access', content: { kind: 'access', label: 'A', face: 'happy' } }, 10);
  expect(view.face).toBe('neutral');
  expect(consoleScreen(sparse, { ...on, disk: null }, undefined, 4.05).face).toBe('neutral');
});

test('allumer, insérer la bonne disquette ouvre la niche ; éjecter la referme et rend la disquette', () => {
  const world = new World(consoleRoom());
  near(world, -1.2, 0.75);
  expect(world.apply({ type: 'interact', entity: 'disk-access' })).toBe(true);
  near(world, -0.6, -1.25);
  expect(world.nearestInteractable()?.id).toBe('console');
  expect(world.apply({ type: 'interact', entity: 'console' })).toBe(true);
  expect(world.consoles.get('console')?.power).toBe(true);
  expect(world.active('console')).toBe(false);
  expect(world.apply({ type: 'interact', entity: 'console' })).toBe(true);
  expect(world.consoles.get('console')?.disk).toBe('disk-access');
  expect(world.carriedCount).toBe(0);
  expect(world.visible(world.room.entities.find(entity => entity.id === 'disk-access')!)).toBe(false);
  expect(world.active('console')).toBe(true);
  // Snapshot round trip keeps the floppy in the slot.
  const restored = World.restore(consoleRoom(), JSON.parse(JSON.stringify(world.snapshot())))!;
  expect(restored.consoles.get('console')?.disk).toBe('disk-access');
  expect(restored.active('console')).toBe(true);
  // Eject: the floppy comes back, the output drops.
  expect(world.apply({ type: 'interact', entity: 'console' })).toBe(true);
  expect(world.consoles.get('console')?.disk).toBeNull();
  expect(world.carriedCount).toBe(1);
  expect(world.active('console')).toBe(false);
});

test('la disquette corrompue est lue mais n’ouvre rien ; mains et lecteur vides, E éteint la console', () => {
  const world = new World(consoleRoom());
  near(world, 1.2, 0.75);
  expect(world.apply({ type: 'interact', entity: 'disk-corrupt' })).toBe(true);
  near(world, -0.6, -1.25);
  world.apply({ type: 'interact', entity: 'console' });
  world.apply({ type: 'interact', entity: 'console' });
  wait(world, 0.2);
  expect(world.consoles.get('console')?.disk).toBe('disk-corrupt');
  expect(world.active('console')).toBe(false);
  world.apply({ type: 'interact', entity: 'console' });
  expect(world.carriedCount).toBe(1);
  // Carrying a floppy, E inserts it again (the slot comes before the switch)…
  world.apply({ type: 'interact', entity: 'console' });
  expect(world.consoles.get('console')?.disk).toBe('disk-corrupt');
  // …with empty hands and an empty slot, E powers the console off.
  const idle = new World(consoleRoom());
  near(idle, -0.6, -1.25);
  idle.apply({ type: 'interact', entity: 'console' });
  idle.apply({ type: 'interact', entity: 'console' });
  expect(idle.consoles.get('console')?.power).toBe(false);
});

test('le schéma exige un visage de repos chargé et des disquettes réelles', () => {
  const room = consoleRoom();
  const swap = (mechanism: object) => ({ ...room, entities: room.entities.map(entity => entity.id === 'console' ? { ...entity, mechanism: { ...config, ...mechanism } } : entity) });
  expect(roomSchema.safeParse(swap({ idle: 'sad', faces: ['happy'] })).success).toBe(false);
  expect(roomSchema.safeParse(swap({ accepts: ['niche-door'] })).success).toBe(false);
  expect(roomSchema.safeParse(swap({})).success).toBe(true);
});

test('la bibliothèque de visages tient en paramètres : chaque visage a des yeux ou un signe', () => {
  expect(faceIds.length).toBeGreaterThanOrEqual(40);
  for (const id of faceIds) {
    const face = consoleFaces[id] as { eyes?: unknown; mark?: unknown };
    expect(face.eyes !== undefined || face.mark !== undefined, id).toBe(true);
  }
  // A whole face is a few numbers: the library stays a few kilobytes of JSON.
  expect(JSON.stringify(consoleFaces).length).toBeLessThan(8000);
});

test('une disquette à image affiche son plan en vert CRT ou en couleurs, jamais si elle est corrompue', () => {
  const on = { power: true, disk: 'map', poweredAt: 0, diskAt: 5 };
  const memory = { id: 'map', content: { kind: 'memory' as const, label: 'Plan B2', image: 'blueprint' as const } };
  // Reading first, then the picture with its label.
  expect(consoleScreen(config, on, memory, 5 + READ_SECONDS / 2).mode).toBe('disk');
  expect(consoleScreen(config, on, memory, 5 + READ_SECONDS + 0.1)).toEqual({ mode: 'image', image: 'blueprint', colour: false, title: 'Plan B2' });
  expect(consoleScreen(config, on, { ...memory, content: { ...memory.content, colour: true } }, 9).colour).toBe(true);
  expect(consoleScreen(config, on, { ...memory, content: { ...memory.content, kind: 'corrupt' as const } }, 9).mode).toBe('disk');
  // The schema only accepts known pictures.
  const room = consoleRoom();
  const withImage = (image: string) => ({ ...room, entities: room.entities.map(entity => entity.mechanism?.type === 'item' && entity.mechanism.disk
    ? { ...entity, mechanism: { ...entity.mechanism, disk: { ...entity.mechanism.disk, image } } } : entity) });
  expect(roomSchema.safeParse(withImage('map')).success).toBe(true);
  expect(roomSchema.safeParse(withImage('selfie')).success).toBe(false);
});
