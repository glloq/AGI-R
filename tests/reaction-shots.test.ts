import { expect, test } from 'vitest';
import { framingCamera, reactionClips, shotPlace } from '../src/content/reaction-clips';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { motionsLabRoom } from './fixtures/scenes/motions-lab';

/** Plans par sujet (docs/46 § 6.8, MV-7) : la caméra se place là où aucun solide ne cache le sujet. */

const box = (id: string, position: [number, number, number], size: [number, number, number], solid = true): Entity =>
  ({ id, label: id, position, size, color: '#888888', solid });

/** Whether a solid box of the room (other than the subject) stands between the camera and the target. */
function hidden(entities: readonly Entity[], camera: readonly number[], target: readonly number[], subject?: string) {
  for (const item of entities) {
    if (!item.solid || item.id === subject) continue;
    const contains = (point: readonly number[]) => [0, 1, 2].every(axis => Math.abs(point[axis]! - item.position[axis]!) <= item.size[axis]! / 2);
    if (contains(target)) continue;
    for (let step = 1; step < 200; step++) {
      const t = step / 200;
      if (contains(camera.map((value, axis) => value + (target[axis]! - value) * t))) return item.id;
    }
  }
  return undefined;
}

test('salle dégagée : le plan reste du côté du départ du joueur, comme avant', () => {
  const shell = createClosedRoom('open', 'Ouverte', { width: 10, depth: 10, height: 3 });
  const room = { ...shell, spawn: [0, 0, 3] as [number, number, number] };
  const crate = box('crate', [0, 0.25, -2], [0.5, 0.5, 0.5]);
  const camera = framingCamera('c', { ...room, entities: [...room.entities, crate] }, crate, 'medium');
  // Preferred side: towards the start (+z), at the framing distance (2.4 m) and height.
  expect(camera.position[0]).toBeCloseTo(0, 6);
  expect(camera.position[2]).toBeCloseTo(-2 + 2.4, 6);
  expect(camera.position[1]).toBeCloseTo(0.25 + 0.35 * 2.4 + 0.3, 6);
  expect(camera.target).toEqual([0, 0.25, -2]);
});

test('un mur entre le départ et le sujet : la caméra tourne autour du sujet, la vue est dégagée', () => {
  const shell = createClosedRoom('wall', 'Mur', { width: 10, depth: 10, height: 3 });
  const crate = box('crate', [0, 0.25, -2], [0.5, 0.5, 0.5]);
  // A partition 1 m in front of the crate, towards the start, wide and as high as the room.
  const partition = box('partition', [0, 1.5, -1], [4, 3, 0.1]);
  const entities = [...shell.entities, crate, partition];
  const room = { spawn: [0, 0, 3] as [number, number, number], entities };
  const naive: [number, number, number] = [0, 0.25 + 0.35 * 2.4 + 0.3, -2 + 2.4];
  expect(hidden(entities, naive, crate.position, 'crate')).toBe('partition');
  const camera = framingCamera('c', room, crate, 'medium');
  expect(hidden(entities, camera.position, crate.position, 'crate')).toBeUndefined();
  // Inside the room, out of every solid box.
  expect(Math.abs(camera.position[0])).toBeLessThan(5);
  expect(Math.abs(camera.position[2])).toBeLessThan(5);
  expect(camera.position[1]).toBeGreaterThan(0);
  expect(camera.position[1]).toBeLessThan(3);
  // The same room gives the same place, every time.
  expect(framingCamera('c', room, crate, 'medium').position).toEqual(camera.position);
});

test('un sujet enfermé : aucune place dégagée, la place préférée est gardée et dite', () => {
  const crate = box('crate', [0, 0.25, 0], [0.5, 0.5, 0.5]);
  const walls = [
    box('n', [0, 1, -0.6], [2, 2, 0.1]), box('s', [0, 1, 0.6], [2, 2, 0.1]),
    box('w', [-0.6, 1, 0], [0.1, 2, 2]), box('e', [0.6, 1, 0], [0.1, 2, 2]), box('top', [0, 1.05, 0], [2, 0.1, 2]),
  ];
  const place = shotPlace({ entities: [crate, ...walls] }, [0, 0.25, 0], 'crate', [0, 1], 2.4, 1.14);
  expect(place.clear).toBe(false);
  expect(place.position).toEqual([0, 0.25 + 1.14, 2.4]);
});

test('un objet non solide ne cache rien ; un bloc en coulisses non plus', () => {
  const crate = box('crate', [0, 0.25, -2], [0.5, 0.5, 0.5]);
  const glass = box('glass', [0, 1, -1], [4, 2, 0.1], false);
  const block = { ...box('block', [0, 1, -1], [4, 2, 0.1]), backstage: true };
  const place = shotPlace({ entities: [crate, glass, block] }, [0, 0.25, -2], 'crate', [0, 1], 2.4, 1.14);
  expect(place.clear).toBe(true);
  place.position.forEach((value, axis) => expect(value).toBeCloseTo([0, 0.25 + 1.14, 0.4][axis]!, 9));
});

test('la scène « mouvements » : chaque plan voit son sujet', () => {
  const room = roomSchema.parse(motionsLabRoom());
  const made = reactionClips(room);
  expect(made.cameras.length).toBeGreaterThan(0);
  for (const camera of made.cameras) {
    const subject = room.entities.find(item => item.position.every((value, axis) => value === camera.target[axis]));
    expect(hidden(room.entities, camera.position, camera.target, subject?.id), camera.id).toBeUndefined();
  }
});
