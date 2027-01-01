import { expect, test } from 'vitest';
import { World } from '../src/runtime/world';
import { UP } from '../src/content/maps/complexe/commun';
import { at, directAccueil, settle } from './complexe-kit';

test('Complexe PLINTHES-1 : les plinthes de l’étage de ZIA sont bleues et hautes de 20 cm', () => {
  const boards = directAccueil().entities.filter(entity => entity.id.startsWith('plan-skirting-zia-'));
  expect(boards.length).toBeGreaterThan(0);
  for (const board of boards) {
    expect(board.size[1]).toBeCloseTo(0.2);
    expect(board.surface).toMatchObject({ material: 'resin', tint: '#2f6f8f' });
  }
});

test('Complexe 3191 : le bas des murs ouest et nord de l’étage de ZIA est habillé, sans gêner R-01', () => {
  const panels = directAccueil().entities.filter(entity => entity.id.startsWith('plan-wallbase-zia-'));
  expect([...new Set(panels.map(panel => panel.surface?.material))].sort()).toEqual(['tiles']);
  for (const panel of panels) expect(panel.solid).toBe(false);
});

test('Complexe MURET-1 : deux murets à l’étage de ZIA, R-01 bute contre le droit et contre celui en biais', () => {
  const room = directAccueil();
  expect(room.routes!.filter(route => route.kind === 'low-wall').map(route => route.id)).toEqual(['muret-angle', 'muret-biais']);
  expect(room.routes!.filter(route => route.kind === 'low-wall').map(route => (route as { finish?: { material: string } }).finish?.material)).toEqual(['brick', 'wood']);
  const push = (x: number, z: number, dx: number, dz: number) => {
    const world = new World(room);
    at(world, x, z);
    world.player[1] = UP;
    settle(world);
    expect(world.player[1]).toBeCloseTo(UP, 1);
    for (let tick = 0; tick < 90; tick++) world.step(dx, dz, 1 / 30);
    return world.player;
  };
  // Westwards against the straight one (x 6.5), southwards against the slanted one (z 4.55 at x 5.3).
  const west = push(7.5, 4.3, -1, 0);
  expect(west[0]).toBeGreaterThan(6.55);
  expect(west[0]).toBeLessThan(7);
  const south = push(5.3, 3.6, 0, 1);
  expect(south[2]).toBeGreaterThan(3.8);
  expect(south[2]).toBeLessThan(4.5);
});
