import { expect, it } from 'vitest';
import { kitAssetFits, kitAssetFor } from '../src/content/asset-kit';
import { puzzleBasicsRoom } from '../src/content/puzzle-basics-lab';
import { createClosedRoom } from '../src/content/room-builder';
import { insertPrefab } from '../src/content/prefabs';
import type { Entity } from '../src/content/room';
import { World } from '../src/runtime/world';

const room = puzzleBasicsRoom();
const entity = (id: string) => room.entities.find(item => item.id === id)!;
const settle = (world: World, seconds = 2) => {
  for (let i = 0; i < seconds * 30; i++) world.step(0, 0, 1 / 30);
};
const at = (world: World, x: number, z: number, heading = 0) => {
  world.player.splice(0, 3, x, 0, z);
  world.heading = heading;
};

it('chaque objet du lot 22 porte un modèle prévu pour sa mécanique', () => {
  const models: Record<string, string> = {
    'uv-clue-1-lamp': 'uv-lamp', 'uv-clue-1-switch': 'wall-switch', 'combination-padlock-1-padlock': 'padlock-body',
    'combination-padlock-1-dial-1': 'padlock-dial', 'combination-padlock-1-shackle': 'padlock-shackle',
    'model-safe-1-keypad': 'digicode', 'model-safe-1-body': 'safe-body', 'model-safe-1-door': 'safe-door', 'model-safe-1-card': 'access-card',
    'robot-flap-1-flap': 'robot-flap', 'robot-flap-1-outer-button': 'wall-button', 'vent-passage-1-cover': 'vent-cover',
    'vent-passage-1-screw': 'screw-socket', reader: 'badge-reader',
  };
  for (const [id, model] of Object.entries(models)) {
    const item = entity(id);
    expect(kitAssetFor(item), id).toBe(model);
    expect(kitAssetFits(kitAssetFor(item), item.mechanism?.type), id).toBe(true);
  }
});

it('la lampe UV révèle le code du cadenas, seulement allumée', () => {
  const world = new World(room);
  const clue = entity('uv-clue-1-clue');
  at(world, -3.3, -2.2);
  settle(world, 0.1);
  expect(world.visible(clue)).toBe(false);
  at(world, -3.75, -2.6);
  expect(world.interact('uv-clue-1-switch')).toBe(true);
  expect(world.active('uv-clue-1-lamp')).toBe(true);
  at(world, -3.3, -2.2);
  settle(world, 0.1);
  expect(world.visible(clue)).toBe(true);
});

it('les trois molettes au code 3 7 1 ouvrent la cage, le tournevis dévisse la grille du réduit', () => {
  const world = new World(room);
  const tool = 'combination-padlock-1-tool';
  at(world, -1.48, -2.05);
  const turn = (k: number, times: number) => {
    for (let i = 0; i < times; i++) expect(world.interact(`combination-padlock-1-dial-${k}`)).toBe(true);
  };
  // A wrong code keeps the cage shut; the angle shows the digit at the front.
  turn(1, 3);
  turn(2, 7);
  expect(world.active('combination-padlock-1-gate')).toBe(false);
  expect(world.angle('combination-padlock-1-dial-1')).toBeCloseTo(3 * Math.PI / 5);
  turn(3, 1);
  expect(world.active('combination-padlock-1-gate')).toBe(true);
  expect(world.active('combination-padlock-1-shackle')).toBe(true);
  settle(world);
  at(world, -2.1, -2.2);
  expect(world.interact(tool)).toBe(true);
  expect(world.carriedItem).toBe(tool);
  // The grille is screwed: the screwdriver takes the screw out and it rises into the wall.
  expect(world.active('vent-passage-1-cover')).toBe(false);
  at(world, 3.6, -0.75);
  expect(world.interact('vent-passage-1-screw')).toBe(true);
  expect(world.active('vent-passage-1-cover')).toBe(true);
  settle(world);
  expect(world.position(entity('vent-passage-1-cover'))[1]).toBeCloseTo(0.71);
});

it('le digicode ouvre le coffre, la carte va au lecteur et ouvre la porte ouest', () => {
  const world = new World(room);
  const card = 'model-safe-1-card';
  at(world, -0.55, -2.15);
  expect(world.interact(card)).toBe(false);
  // The code is on the floor, under the robot lamp.
  const code = entity('model-safe-1-code');
  at(world, -0.55, -1.25);
  world.body.lamp = true;
  settle(world, 0.1);
  expect(world.visible(code)).toBe(true);
  at(world, -0.85, -2.3);
  expect(world.submitAnswer('model-safe-1-keypad', '1234')).toBe('incorrect');
  expect(world.submitAnswer('model-safe-1-keypad', '2604')).toBe('accepted');
  expect(world.active('model-safe-1-keypad')).toBe(true);
  settle(world);
  at(world, -0.55, -2.15);
  expect(world.interact(card)).toBe(true);
  at(world, -3.5, 0.4, Math.PI / 2);
  expect(world.interact('reader')).toBe(true);
  expect(world.active('reader')).toBe(true);
  expect(world.active('exit')).toBe(true);
});

it('la chatière s’ouvre six secondes au bouton et laisse passer R-01 dans le réduit', () => {
  const world = new World(room);
  at(world, 1.8, -0.75);
  expect(world.interact('robot-flap-1-outer-button')).toBe(true);
  expect(world.active('robot-flap-1-flap')).toBe(true);
  settle(world, 1);
  // The opening is 62 × 46 cm: R-01 drives through and reaches the plate of the closet.
  at(world, 1.3, -0.7);
  for (let i = 0; i < 45 && world.player[2] > -2.2; i++) world.step(0, -1, 1 / 30);
  expect(world.player[2]).toBeLessThan(-1.6);
  expect(world.active('goal')).toBe(true);
  settle(world, 6);
  expect(world.active('robot-flap-1-flap')).toBe(false);
});

it('les prefabs du lot 22 fonctionnent seuls', () => {
  const shell = () => ({ ...createClosedRoom('p', 'Prefab', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 1.2] as Entity['position'] });
  const vent = new World(insertPrefab(shell(), 'vent-passage', [0, 0, 0]));
  vent.player.splice(0, 3, 0, 0, 0.45);
  expect(vent.interact('vent-passage-1-tool')).toBe(true);
  vent.player.splice(0, 3, 0.5, 0, 0.45);
  expect(vent.interact('vent-passage-1-screw')).toBe(true);
  expect(vent.active('vent-passage-1-cover')).toBe(true);
  const flap = new World(insertPrefab(shell(), 'robot-flap', [0, 0, 0]));
  flap.player.splice(0, 3, -0.5, 0, -0.5);
  flap.heading = Math.PI;
  expect(flap.interact('robot-flap-1-inner-button')).toBe(true);
  expect(flap.active('robot-flap-1-flap')).toBe(true);
});
