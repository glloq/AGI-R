// SEUIL-2: the light of the lamps through an open door, in the dark room next door only.
import * as T from 'three';
import { expect, it } from 'vitest';
import '../src/runtime/families-all';
import { darkRooms } from '../src/content/engine-settings';
import { demoRoom } from '../src/content/demos/demo-kit';
import type { Entity, FloorPlanInput } from '../src/content/room';
import { DoorSpill } from '../src/rendering/door-spill';
import { RoomLightMask } from '../src/rendering/room-mask';
import { RoomLights } from '../src/rendering/room-lights';
import { World } from '../src/runtime/world';

const lamp = (id: string, z: number, more: object = {}) => ({ id, label: id, position: [0, 2.7, z], size: [0.36, 0.06, 0.12], color: '#ffe5ad', solid: false, mechanism: { type: 'light', kind: 'point', style: 'strip', intensity: 7, range: 7, on: true, shadows: false, ...more } }) as unknown as Entity;
const setup = (lamps: Entity[], kind: 'door' | 'passage' = 'door', north: 'dark' | 'warm' = 'dark', leaf = true) => {
  const none = { fixtures: { kind: 'none' as const }, theme: 'technical' as const, floor: { material: 'concrete' }, walls: { material: 'plaster' }, ceiling: { material: 'panels' } };
  const plan = { version: 1, height: 2.8, wall: 0.15, rooms: [
    { id: 'sud', label: 'Sud', x: -3, z: 0, width: 6, depth: 6, light: 'dark', ...none },
    { id: 'nord', label: 'Nord', x: -3, z: -5, width: 6, depth: 5, light: north, ...none },
  ], doors: [{ id: 'p', x: 0, z: 0, kind, width: 1.1, auto: true }] } as unknown as FloorPlanInput;
  const room = demoRoom(plan, 'seuil', 'Seuil', { spawn: [0, 0, 3], entities: () => lamps });
  const lights = new RoomLights(new T.Scene(), new World(room));
  lights.setBudget('normal', false);
  const mask = new RoomLightMask(room.floorPlan, darkRooms(room.floorPlan!, room.entities), false, room.entities);
  const spill = new DoorSpill(room.floorPlan!, leaf ? room.entities : room.entities.filter(entity => entity.id !== 'plan-door-p'), lights.glowLamps(), (x, y, z) => lights.roomAt(x, y, z), at => mask.ambienceOf(at));
  lights.update(new World(room));
  return { lights, spill, power: () => spill.stills.map(({ room: at, color }) => [at, color.r] as const) };
};

it('la lampe de la pièce éclairée passe la porte, à mesure qu’elle s’ouvre', () => {
  const { spill, power, lights } = setup([lamp('neon', -2.5)]);
  expect(spill.update(() => 0)).toBe(false);
  expect(power()).toEqual([[1, 0]]);
  expect(spill.update(() => 0.5)).toBe(true);
  const half = power()[0]![1];
  expect(half).toBeGreaterThan(0);
  expect(spill.update(() => 1)).toBe(true);
  expect(power()[0]![1]).toBeCloseTo(half * 2);
  // Nothing new: nothing sent again.
  expect(spill.update(() => 1)).toBe(false);
  // In the dark room, just past the opening; the decor is cut for it, like for a lamp.
  expect(spill.stills[0]!.position.z).toBeCloseTo(0.45);
  const before = lights.fixable.length;
  lights.through(spill.stills);
  expect(lights.fixable.length).toBe(before + 1);
  // Shut again: dark.
  spill.update(() => 0);
  expect(power()).toEqual([[1, 0]]);
});

it('suit l’interrupteur de la lampe', () => {
  const { lights, spill, power } = setup([lamp('neon', -2.5)], 'passage');
  spill.update(() => 0);
  expect(power()[0]![1]).toBeGreaterThan(0);
  lights.animate('neon', undefined, undefined, false);
  expect(spill.update(() => 0)).toBe(true);
  expect(power()[0]![1]).toBe(0);
});

it('rien vers une pièce claire, ni entre deux pièces éclairées pareil', () => {
  // The north room keeps its warm ambience: a lamp of the south shows little there.
  const clear = setup([lamp('sud-1', 2.5)], 'passage', 'warm');
  clear.spill.update(() => 1);
  const { spill, power } = setup([lamp('sud-1', 2.5)], 'passage');
  spill.update(() => 1);
  expect(clear.power()[0]![1]).toBeLessThan(power()[0]![1] * 0.2);
  const even = setup([lamp('sud-1', 2.5), lamp('nord-1', -2.5)], 'passage');
  even.spill.update(() => 1);
  for (const [, light] of even.power()) expect(light).toBeCloseTo(0);
});

it('une porte sans battant dans le niveau reste fermée', () => {
  const { spill } = setup([lamp('neon', -2.5)]);
  expect(spill.update(() => 0)).toBe(false);
  const bare = setup([lamp('neon', -2.5)], 'door', 'dark', false);
  expect(bare.spill.stills).toHaveLength(1);
  expect(bare.spill.update(() => 0)).toBe(false);
});
