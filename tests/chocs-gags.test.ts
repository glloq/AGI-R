import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { GRAVITY, JUMP_CHARGE } from '../src/runtime/terrain';
import { World } from '../src/runtime/world';
import { FALL_GAG_SPEED, GAGS, bumpSettings, gagSettings, knockSettings } from '../src/audio/impacts';

const dt = 1 / 30;

it('gags : un choc très vif du robot ajoute un effet comique, différent du précédent, au choc de la matière', () => {
  const names = new Set(GAGS.map(gag => gag.name));
  expect(names.size).toBe(GAGS.length);
  const first = bumpSettings('metal', 0).layers!;
  const second = bumpSettings('metal', 1).layers!;
  expect(first).not.toEqual(second);
  // The knock of the material is still there, louder than a crate's.
  const knock = knockSettings('metal').layers!;
  expect(first.length).toBeGreaterThan(knock.length);
  expect(first[0]!.gain).toBeGreaterThan(knock[0]!.gain);
  // Turns wrap round; a level's own impact sound gets the gag alone.
  expect(bumpSettings('wood', GAGS.length).layers!.slice(-3)).toEqual(bumpSettings('wood', 0).layers!.slice(-3));
  expect(gagSettings(2, 0.5).gain).toBe(0.5);
  // A voice budget like a knock's: a few layers, no file.
  for (let turn = 0; turn < GAGS.length; turn++) expect(bumpSettings('metal', turn).layers!.length).toBeLessThanOrEqual(12);
});

it('gags : un choc ordinaire ne fait entendre que la matière touchée (greg, 2026-12-28)', () => {
  for (const family of ['metal', 'wood', 'concrete'] as const) {
    expect(bumpSettings(family, undefined, 0.6).layers!.map(layer => ({ ...layer, gain: 0 })))
      .toEqual(knockSettings(family, 0.6).layers!.map(layer => ({ ...layer, gain: 0 })));
  }
  // The highest jump of R-01 lands without a gag.
  expect(FALL_GAG_SPEED).toBeGreaterThan(Math.sqrt(2 * GRAVITY * JUMP_CHARGE.max));
});

it('gags : à pleine vitesse un choc de face reste ordinaire, au boost il est très vif', () => {
  const crash = (boost: boolean) => {
    const world = new World(createClosedRoom('mur', 'Mur', { width: 12, depth: 12, height: 2.4 }));
    for (let tick = 0; tick < 400 && world.bumps === 0; tick++) world.drive(1, 0, dt, boost);
    expect(world.bumps).toBe(1);
    return world.bumpFierce;
  };
  expect(crash(false)).toBe(false);
  expect(crash(true)).toBe(true);
});

it('gags : un atterrissage dur du robot (chute de 60 cm) est compté, pas un simple saut', async () => {
  const { roomSchema: parse } = await import('../src/content/room-migrations');
  const shell = createClosedRoom('chute', 'Chute', { width: 12, depth: 12, height: 3 });
  const deck = { id: 'quai', label: 'quai', position: [0, 0.3, -1], size: [2, 0.6, 3], color: '#888888', solid: true };
  const world = new World(parse.parse({ ...shell, spawn: [0, 0.6, -1], entities: [...shell.entities, deck], links: [] }));
  for (let tick = 0; tick < 30; tick++) world.drive(0, 0, dt);
  expect(world.landings).toBe(0);
  for (let tick = 0; tick < 150 && world.landings === 0; tick++) world.drive(1, 0, dt);
  expect(world.landings).toBe(1);
  expect(world.landingSpeed).toBeGreaterThan(FALL_GAG_SPEED);
  expect(world.player[1]).toBeLessThan(0.1);
});
