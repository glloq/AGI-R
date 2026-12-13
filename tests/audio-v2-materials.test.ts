import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { World } from '../src/runtime/world';
import { entityFamily, familySound, materialSoundRefs, surfaceFamily } from '../src/content/material-sounds';
import { roomDocumentSchema as roomSchema, type Room } from '../src/content/room';
import { soundsForPlay } from '../src/content/sound-export';
import { renameSounds } from '../src/content/sound-compile';
import { climbPitch, rollLevel } from '../src/audio/rolling';
import { knockSettings } from '../src/audio/impacts';
import { familyCounts, withFamilySound } from '../src/apps/sound-editor/material-sounds-pane';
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
