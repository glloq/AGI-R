import { expect, test } from 'vitest';
import { kitColliders } from '../src/content/asset-kit';
import { createClosedRoom } from '../src/content/room-builder';
import type { Entity } from '../src/content/room';
import { contactPatches, robotCastShadow } from '../src/rendering/contact-shadows';
import { roomSchema } from '../src/content/room';

const shell = createClosedRoom('c', 'Ombres', { width: 5, depth: 5, height: 2.5 }).entities;
const box = (id: string, position: Entity['position'], size: Entity['size'], extra: Partial<Entity> = {}): Entity =>
  ({ id, label: id, position, size, color: '#888888', solid: true, ...extra }) as Entity;

test('une tache douce sous chaque objet posé, plus sombre et plus large pour un objet haut', () => {
  const crate = box('crate', [0, 0.25, 0], [0.5, 0.5, 0.5]);
  const locker = box('locker', [1.5, 0.9, 1.5], [0.5, 1.8, 0.5]);
  const patches = contactPatches([...shell, crate, locker]);
  const under = (x: number, z: number) => patches.find(patch => patch.x === x && patch.z === z)!;
  expect(under(0, 0)).toMatchObject({ y: 0.004 });
  expect(under(0, 0).width).toBeGreaterThan(0.5);
  expect(under(1.5, 1.5).opacity).toBeGreaterThan(under(0, 0).opacity);
  expect(under(1.5, 1.5).width).toBeGreaterThan(under(0, 0).width);
  // Floor and ceiling slabs get none; walls get a band at their base (ambient occlusion).
  expect(patches.some(patch => patch.width > 5.5 && patch.depth > 5.5)).toBe(false);
  expect(patches.filter(patch => patch.width > 4 || patch.depth > 4)).toHaveLength(4);
});

test('un objet sur une table a sa tache sur le plateau ; la table en a sous ses pieds ; rien sous un objet suspendu', () => {
  const size: Entity['size'] = [1.2, 0.75, 0.7];
  const table = box('table', [0, 0.375, 0], size, { model: 'table', colliders: kitColliders('table', size) });
  const lamp = box('lamp', [0.3, 0.85, 0], [0.2, 0.2, 0.2]);
  const vent = box('vent', [0, 1.6, -2.45], [0.4, 0.3, 0.1]);
  const patches = contactPatches([...shell, table, lamp, vent]);
  const onTop = patches.find(patch => patch.x === 0.3)!;
  expect(onTop.y).toBeCloseTo(0.754, 3);
  // Light shade under the top and four darker spots under the legs.
  expect(patches.filter(patch => Math.abs(patch.y - 0.004) < 1e-9 && Math.abs(patch.x) < 0.7 && Math.abs(patch.z) < 0.4)).toHaveLength(5);
  expect(patches.some(patch => Math.abs(patch.y - 1.454) < 0.01)).toBe(false);
  // Play mode keeps only the props that never move.
  expect(contactPatches([...shell, table, lamp], entity => entity.id !== 'lamp').some(patch => patch.x === 0.3)).toBe(false);
});

test('le schéma accepte la lumière principale, les ombres de contact et les reflets', () => {
  const room = createClosedRoom('l', 'Lumière', { width: 4, depth: 4, height: 2.5 });
  const lit = { ...room, lighting: { ambient: 1, sun: true, key: { intensity: 3, azimuth: 90, elevation: 70 }, contact: false, reflections: 0.4, ground: '#223344' } };
  expect(roomSchema.parse(lit).lighting).toMatchObject({ key: { intensity: 3, color: '#fff1db', azimuth: 90, elevation: 70 }, contact: false, reflections: 0.4 });
  expect(roomSchema.safeParse({ ...lit, lighting: { ...lit.lighting, key: { elevation: 5 } } }).success).toBe(false);
  expect(roomSchema.safeParse({ ...lit, lighting: { ...lit.lighting, reflections: 2 } }).success).toBe(false);
});

test('l’ombre du robot s’allonge à l’opposé de la lumière principale, plus longue quand elle est basse', () => {
  const unit = (x: number, y: number, z: number) => { const l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l }; };
  // Light from +X: the shadow goes towards −X.
  const side = robotCastShadow(unit(1, 1, 0))!;
  expect(side.offset[0]).toBeLessThan(0);
  expect(side.offset[1]).toBeCloseTo(0, 9);
  expect(Math.sin(side.angle)).toBeCloseTo(-1, 6);
  const low = robotCastShadow(unit(1, 0.4, 0))!;
  expect(low.length).toBeGreaterThan(side.length);
  // Overhead light: the patch under the chassis is enough.
  expect(robotCastShadow({ x: 0, y: 1, z: 0 })).toBeUndefined();
});
