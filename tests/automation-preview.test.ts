import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { previewScope } from '../src/apps/automation-editor/preview-scope';
import { reveilRoom } from './fixtures/scenes/demos/reveil';

it('cadre la bonne dalle de deux pièces superposées, sans modifier la salle', () => {
  const room = roomSchema.parse(JSON.parse(readFileSync('tests/e2e/fixtures/salles/etages.json', 'utf8')));
  const before = JSON.stringify(room);
  const scope = (id: string) => previewScope(room, room.entities.find(item => item.id === id))!;
  const ground = scope('plan-floor-piece-1');
  const upper = scope('plan-floor-haut');
  expect(upper.label).toContain('Bureau du haut');
  expect(upper.camera.focus[1]).toBeGreaterThan(ground.camera.focus[1] + 2);
  expect(upper.hidden.has('plan-floor-piece-1')).toBe(true);
  expect(upper.hidden.has('plan-floor-haut-t2')).toBe(false);
  expect(ground.hidden.has('plan-floor-haut')).toBe(true);
  expect(JSON.stringify(room)).toBe(before);
});

it('garde le niveau entier sans plan, sans sélection ou pour un bloc en coulisses', () => {
  const room = reveilRoom();
  const item = room.entities.find(entity => entity.id === 'caisse')!;
  expect(previewScope(room, item)?.hidden.has('terminal')).toBe(true);
  const routes = [
    { id: 'outside', profile: 'floor-line', points: [[-90, 0], [-80, 1]] },
    { id: 'through', profile: 'cable', points: [[-20, 1, 0], [20, 1, 0]] },
  ];
  const hidden = previewScope({ ...room, routes }, item)!.hidden;
  expect(hidden.has('outside')).toBe(true);
  expect(hidden.has('through')).toBe(false);
  expect(previewScope(room, undefined)).toBeUndefined();
  expect(previewScope(room, { ...item, backstage: true })).toBeUndefined();
  expect(previewScope({ ...room, floorPlan: undefined }, item)).toBeUndefined();
});
