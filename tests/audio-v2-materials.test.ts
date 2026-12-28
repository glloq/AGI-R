import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { World } from '../src/runtime/world';
import { entityFamily, familySound, materialSoundRefs, surfaceFamily } from '../src/content/material-sounds';
import { roomDocumentSchema as roomSchema, type Room } from '../src/content/room';
import { soundsForPlay } from '../src/content/sound-export';
import { renameSounds } from '../src/content/sound-compile';
import { climbPitch, rollLevel } from '../src/audio/rolling';
import { knockSettings } from '../src/audio/impacts';
import { familyCounts } from '../src/apps/sound-editor/material-sounds-pane';
import { withFamilySound } from '../src/apps/sound-editor/sound-slots';
import { groundFamilies, groundObjects } from '../src/apps/sound-editor/ground-noise';
import { complexeRoom } from '../src/content/maps/complexe';

const dt = 1 / 30;

it('A9 : chaque surface et chaque objet a une famille de matière, sans réglage', () => {
  expect(surfaceFamily('tread-plate')).toBe('metal');
  expect(surfaceFamily('plaster')).toBe('concrete');
  expect(surfaceFamily('acoustic')).toBe('carpet');
  expect(surfaceFamily(undefined)).toBe('concrete');
  // The faces first, then the physical material.
  expect(entityFamily({ surface: { material: 'wood' } } as never)).toBe('wood');
  expect(entityFamily({ physics: { material: 'metal' } } as never)).toBe('metal');
  expect(entityFamily(undefined)).toBe('concrete');
});

it('A9 : un choc du robot dit ce qu’il a heurté (le mur, avec sa matière)', () => {
  const room = createClosedRoom('choc', 'Choc', { width: 4, depth: 4, height: 2.4 });
  const world = new World(room);
  world.heading = -Math.PI / 2;
  let ticks = 0;
  while (world.bumps === 0 && ticks < 200) { world.drive(1, 0, dt); ticks++; }
  expect(world.bumps).toBe(1);
  expect(world.bumpedEntity?.solid).toBe(true);
  expect(entityFamily(world.bumpedEntity)).toBe(entityFamily(room.entities.find(entity => entity.id === world.bumpedEntity!.id)));
});

it('Chocs sous tous les angles (greg, 2026-12-17) : en biais, de côté, en marche arrière, contre un objet ; un seul choc en glissant le long du mur', () => {
  for (const degrees of [0, 20, 45, 70]) for (const throttle of [1, -1]) {
    const room = createClosedRoom('choc', 'Choc', { width: 4, depth: 4, height: 2.4 });
    const world = new World(room);
    world.heading = (throttle > 0 ? -Math.PI / 2 : Math.PI / 2) + degrees * Math.PI / 180;
    let ticks = 0;
    while (world.bumps === 0 && ticks < 200) { world.drive(throttle, 0, dt); ticks++; }
    expect(world.bumps, `${degrees}° ${throttle > 0 ? 'avant' : 'arrière'}`).toBe(1);
    expect(world.bumpedBackward).toBe(throttle < 0);
    expect(world.bumpedEntity?.solid).toBe(true);
    // Head-on is the loudest.
    if (degrees === 0) expect(world.bumpStrength).toBeGreaterThan(0.9);
    // Sliding on along the wall knocks no more.
    for (let more = 0; more < 20; more++) world.drive(throttle, 0, dt);
    expect(world.bumps).toBe(1);
  }
  const room = createClosedRoom('caisse', 'Caisse', { width: 6, depth: 6, height: 2.4 });
  room.entities.push({ id: 'caisse', label: 'Caisse', position: [0, 0.4, 1.5], size: [0.8, 0.8, 0.8], color: '#996633', solid: true } as never);
  const world = new World(room);
  world.heading = 0.4; // reversing towards +z, a little askew
  let ticks = 0;
  while (world.bumps === 0 && ticks < 200) { world.drive(-1, 0, dt); ticks++; }
  expect(world.bumps).toBe(1);
  expect(world.bumpedBackward).toBe(true);
  expect(world.bumpedEntity?.id).toBe('caisse');
});

it('A9 : le roulement est plus grave en montée, plus aigu en descente (réponse 623)', () => {
  const flat = rollLevel('metal', 1);
  expect(rollLevel('metal', 1, 1).cutoff).toBeLessThan(flat.cutoff);
  expect(rollLevel('metal', 1, -1).cutoff).toBeGreaterThan(flat.cutoff);
  expect(climbPitch(0)).toBe(1);
  expect(climbPitch(5)).toBeCloseTo(climbPitch(1));
  // Each family knocks with its own recipe, as loud as asked.
  expect(knockSettings('metal').layers).not.toEqual(knockSettings('carpet').layers);
  expect(knockSettings('wood', 0.4).gain).toBeCloseTo(0.4);
});

it('A9 : le niveau change le son d’une famille seulement s’il le veut ; l’export et les renommages le suivent', () => {
  const base = complexeRoom();
  const library = { ...base.settings?.soundLibrary, 'son-choc-metal': { label: 'Choc métal', base: 'thud', recipe: { pitch: 0.8, gain: 1 } } };
  const room = withFamilySound({ ...base, settings: { ...base.settings, soundLibrary: library } } as Room, 'metal', 'impact', 'son-choc-metal');
  expect(familySound(room, 'metal', 'impact')).toBe('son-choc-metal');
  expect(familySound(room, 'wood', 'impact')).toBeUndefined();
  expect(roomSchema.safeParse(room).success).toBe(true);
  // A sound that does not exist is refused.
  expect(roomSchema.safeParse(withFamilySound(room, 'wood', 'roll', 'son-absent')).success).toBe(false);
  // Kept by the export (it is heard), renamed with the others.
  expect(soundsForPlay(room).room.settings?.soundLibrary?.['son-choc-metal']).toBeDefined();
  expect(renameSounds(room, new Map([['son-choc-metal', 'son-autre']])).settings?.materialSounds?.metal?.impact).toBe('son-autre');
  expect(materialSoundRefs(room)).toEqual(['son-choc-metal']);
  // Back to the engine's: the line is gone, then the field.
  const back = withFamilySound(room, 'metal', 'impact', undefined);
  expect(back.settings?.materialSounds).toBeUndefined();
});

it('A9 : la couche « Bruit au sol » de Complexe montre ses sols et ses objets par famille', () => {
  const room = complexeRoom();
  const counts = familyCounts(room);
  expect(counts.concrete).toBeGreaterThan(0);
  expect(counts.metal).toBeGreaterThan(0);
  const objects = groundObjects(room, 0, 3);
  expect(objects.length).toBeGreaterThan(0);
  expect(objects.some(item => item.role === 'ramp' || item.role === 'belt')).toBe(true);
  const families = groundFamilies(room.floorPlan, objects);
  expect(families).toEqual(expect.arrayContaining(['carpet', 'metal', 'concrete']));
});

it('A9 : une caisse qui tombe d’un quai cogne en se posant, avec sa vitesse ; elle ne cogne qu’une fois', async () => {
  const { roomSchema: parse } = await import('../src/content/room-migrations');
  const shell = createClosedRoom('chute', 'Chute', { width: 12, depth: 12, height: 3 });
  const deck = { id: 'quai', label: 'quai', position: [0, 0.3, -1], size: [2, 0.6, 3], color: '#888888', solid: true };
  const crate = { id: 'caisse', label: 'caisse', position: [0, 0.8, -2.2], size: [0.4, 0.4, 0.4], color: '#996633', solid: true,
    mechanism: { type: 'push-block', weight: 5 }, physics: { gravity: true }, surface: { material: 'wood' } };
  const world = new World(parse.parse({ ...shell, spawn: [0, 0.6, -1], entities: [...shell.entities, deck, crate], links: [] }));
  const knocks: { id: string; speed: number; landed: boolean }[] = [];
  for (let tick = 0; tick < 240; tick++) {
    world.drive(tick < 120 ? 1 : 0, 0, dt);
    for (const knock of world.blockKnocks) knocks.push({ id: knock.block.id, speed: knock.speed, landed: knock.landed });
    world.blockKnocks.length = 0;
  }
  const landings = knocks.filter(knock => knock.landed);
  expect(landings).toHaveLength(1);
  expect(landings[0]!.id).toBe('caisse');
  expect(landings[0]!.speed).toBeGreaterThan(1.5);
  expect(entityFamily(world.room.entities.find(entity => entity.id === 'caisse'))).toBe('wood');
});

it('A9 : dans Complexe, les cartons reposent sur le socle bas de la pièce sombre (à pousser pour les entendre tomber)', () => {
  const world = new World(complexeRoom());
  const boxes = world.room.entities.find(entity => entity.id === 'sombre-cartons')!;
  for (let tick = 0; tick < 30; tick++) world.drive(0, 0, dt);
  expect(world.position(boxes)[1]).toBeCloseTo(0.6, 2);
  expect(world.blockKnocks).toHaveLength(0);
});
