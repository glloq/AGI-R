import { expect, it } from 'vitest';
import { kitAssetFits, kitAssetFor } from '../src/content/asset-kit';
import { turnedPrefab } from '../src/content/door-prefabs';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';
import type { Entity } from '../src/content/room';
import { speakerPrefabs } from '../src/content/speaker-prefabs';
import { speakerRoom } from '../src/content/speaker-lab';
import { World } from '../src/runtime/world';
import { act, use } from './hands-kit';

const room = speakerRoom();
const entity = (id: string) => room.entities.find(item => item.id === id)!;
const settle = (world: World, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 30); i++) world.step(0, 0, 1 / 30);
};
/** Drives R-01 to (x, z); returns false if it gets stuck. */
const drive = (world: World, x: number, z: number) => {
  for (let i = 0; i < 300; i++) {
    const dx = x - world.player[0];
    const dz = z - world.player[2];
    if (Math.hypot(dx, dz) < 0.05) return true;
    world.step(dx, dz, Math.min(1 / 30, Math.hypot(dx, dz) / 1.3));
  }
  return false;
};
/** R-01 in front of a control on the north wall's front face, facing it, then E. */
const press = (world: World, id: string, gap = 0.62) => {
  const [x, , z] = entity(id).position;
  world.player.splice(0, 3, x, 0, z + gap);
  world.heading = 0;
  return use(world, id);
};
const through = (world: World, x: number) => {
  world.player.splice(0, 3, x, 0, 0.3);
  return drive(world, x, -2.4);
};

it('chaque haut-parleur et l’interphone portent un modèle prévu pour leur mécanique', () => {
  const modelled = room.entities.filter(item => item.model !== undefined && item.mechanism !== undefined && !item.backstage);
  for (const item of modelled) expect(kitAssetFits(kitAssetFor(item), item.mechanism!.type), item.id).toBe(true);
  expect(room.entities.filter(item => item.mechanism?.type === 'speaker').map(item => item.model).sort())
    .toEqual(['ceiling-speaker', 'intercom', 'pa-horn', 'wall-speaker']);
});

it('accueil : le haut-parleur de plafond parle quand R-01 quitte le départ', () => {
  const world = new World(room);
  settle(world, 0.5);
  expect(world.active('welcome')).toBe(false);
  expect(drive(world, 0, 1.2)).toBe(true);
  expect(world.active('welcome')).toBe(true);
  expect(world.announcements()[0]?.message).toContain('Trois portes');
});

it('interphone : E y sonne, il donne le code, le code ouvre le digicode', () => {
  const world = new World(room);
  expect(through(world, -3)).toBe(false);
  expect(press(world, 'intercom-code-1-intercom')).toBe(true);
  settle(world, 0.1);
  const [heard] = world.announcements();
  expect(heard?.entity.id).toBe('intercom-code-1-intercom');
  expect(heard?.message).toContain('4 0 9 1');
  const [kx, , kz] = entity('intercom-code-1-keypad').position;
  world.player.splice(0, 3, kx, 0, kz + 0.6);
  world.heading = 0;
  expect(world.apply({ type: 'answer', entity: 'intercom-code-1-keypad', text: '4091' })).toBe('accepted');
  expect(world.active('intercom-code-1-door')).toBe(true);
  expect(through(world, -3)).toBe(true);
});

it('pavillon : en approchant, la mélodie est annoncée ; ses chiffres tapés au clavier ouvrent la porte', () => {
  const world = new World(room);
  world.player.splice(0, 3, 0, 0, 2.5);
  expect(drive(world, 0, -0.2)).toBe(true);
  settle(world, 0.1);
  expect(world.active('pa-tune-1-horn')).toBe(true);
  const heard = world.announcements().find(item => item.entity.id === 'pa-tune-1-horn');
  expect(heard?.tones).toBe('3142');
  const [kx, , kz] = entity('pa-tune-1-keypad').position;
  world.player.splice(0, 3, kx, 0, kz + 0.6);
  world.heading = 0;
  expect(act(world, { type: 'enter-number', entity: 'pa-tune-1-keypad', value: 1234 })).toBe(true);
  settle(world, 0.1);
  expect(world.active('pa-tune-1-door')).toBe(false);
  expect(act(world, { type: 'enter-number', entity: 'pa-tune-1-keypad', value: 3142 })).toBe(true);
  settle(world, 0.1);
  expect(world.active('pa-tune-1-door')).toBe(true);
  expect(through(world, 0)).toBe(true);
});

it('enceinte : le bouton d’appel annonce l’ordre ; 2, 3 puis 1 ouvre la porte', () => {
  const world = new World(room);
  expect(press(world, 'speaker-order-1-call')).toBe(true);
  settle(world, 0.1);
  expect(world.active('speaker-order-1-speaker')).toBe(true);
  expect(world.announcements()[0]?.message).toContain('bouton 2, puis bouton 3, puis bouton 1');
  for (const n of [2, 3, 1]) {
    expect(press(world, `speaker-order-1-b${n}`)).toBe(true);
    settle(world, 0.7);
  }
  expect(world.active('speaker-order-1-door')).toBe(true);
  expect(through(world, 3)).toBe(true);
});

it('chaque prefab d’annonce fonctionne seul, et tourné d’un demi-tour', () => {
  const shell = () => ({ ...createClosedRoom('p', 'Prefab', { width: 6, depth: 6, height: 2.6 }), spawn: [0, 0, 1.6] as Entity['position'] });
  for (const key of Object.keys(speakerPrefabs)) {
    for (const turned of [false, true]) {
      const world = new World(insertPrefab(shell(), key, [0, 0, 0], turned ? turnedPrefab(speakerPrefabs[key]!) : undefined));
      settle(world, 0.5);
      expect(world.room.entities.some(item => item.mechanism?.type === 'speaker'), key).toBe(true);
    }
  }
});
