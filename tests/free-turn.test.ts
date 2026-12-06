import { describe, expect, it } from 'vitest';
import { pickEntity } from '../src/runtime/editor-pick';
import { collisionBodies, turnedFootprint, turnedSlices, worldBox } from '../src/content/collision-bodies';
import { turnEntity } from '../src/content/room-edit';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import { World } from '../src/runtime/world';

const shelf: Entity = { id: 'shelf', label: 'Étagère', solid: true, position: [0, 0.5, 0], size: [2, 1, 0.3], color: '#888888' } as Entity;
const inside = (bodies: readonly { position: readonly number[]; size: readonly number[] }[], x: number, z: number) =>
  bodies.some(({ position, size }) => Math.abs(x - position[0]!) <= size[0]! / 2 + 1e-9 && Math.abs(z - position[2]!) <= size[2]! / 2 + 1e-9);

describe('rotation libre des objets du décor', () => {
  it('les tranches couvrent toute l’empreinte tournée, sans trou, avec un débordement limité', () => {
    const slices = turnedSlices(shelf.position, shelf, 30);
    expect(slices.length).toBeGreaterThan(4);
    expect(slices.length).toBeLessThanOrEqual(16);
    // Points spread over the turned shelf are all inside a slice.
    const radians = 30 * Math.PI / 180;
    for (let i = 0; i <= 20; i++) for (let j = 0; j <= 6; j++) {
      const lx = -1 + i * 0.1;
      const lz = -0.15 + j * 0.05;
      expect(inside(slices, lx * Math.cos(radians) + lz * Math.sin(radians), -lx * Math.sin(radians) + lz * Math.cos(radians))).toBe(true);
    }
    // Total area at most 1.5 times the shelf's (0.6 m²), far from its bounding box (1.75 m² here).
    const area = slices.reduce((sum, slice) => sum + slice.size[0] * slice.size[2], 0);
    expect(area).toBeLessThan(0.6 * 1.5);
    // Well away from the shelf, nothing.
    expect(inside(slices, 0.8, 0.8)).toBe(false);
  });

  it('les corps de collision d’un objet tourné gardent son identifiant ; sans angle, rien ne change', () => {
    const bodies = collisionBodies([{ ...shelf, angle: 30 }]);
    expect(bodies.every(body => body.id === 'shelf' && body.angle === undefined)).toBe(true);
    expect(collisionBodies([shelf])).toEqual([shelf]);
    const box = worldBox({ ...shelf, angle: 30 });
    const corners = turnedFootprint(shelf.position, shelf, 30);
    expect(box.size[0]).toBeCloseTo(Math.max(...corners.map(c => c[0])) - Math.min(...corners.map(c => c[0])), 9);
  });

  it('tourner par pas répartit l’angle entre quarts de tour et reste libre ; un mécanisme refuse', () => {
    let entity = shelf;
    for (let i = 0; i < 4; i++) entity = turnEntity(entity, 15);
    // 60° = one quarter turn (box swapped) and −30° left.
    expect(entity.yaw).toBe(1);
    expect(entity.angle).toBe(-30);
    expect(entity.size).toEqual([0.3, 1, 2]);
    entity = turnEntity(turnEntity(entity, 15), 15);
    expect(entity.angle).toBeUndefined();
    expect(entity.yaw).toBe(1);
    const lever = { ...shelf, id: 'lever', label: 'Levier', mechanism: { type: 'switch' } } as Entity;
    expect(() => turnEntity(lever, 15)).toThrow(/quarts de tour/);
    expect(turnEntity(lever, 90).yaw).toBe(1);
  });

  it('le schéma refuse un angle libre sur un mécanisme ; un clic choisit l’objet tourné par sa vraie forme', () => {
    const room = createClosedRoom('angles', 'Angles', { width: 6, depth: 6, height: 2.4 });
    expect(roomSchema.safeParse({ ...room, entities: [...room.entities, { ...shelf, angle: 30 }] }).success).toBe(true);
    expect(roomSchema.safeParse({ ...room, entities: [...room.entities, { ...shelf, angle: 30, mechanism: { type: 'switch' } }] }).success).toBe(false);
    const turned = { entities: [{ ...shelf, angle: 45 }] };
    // Straight down onto the shelf's end, turned away at 45°: a point of the unturned box only.
    expect(pickEntity(turned, [0.9, 3, 0], [0, -1, 0])).toBeUndefined();
    // Along the turned shelf (+X turned 45° towards −Z).
    expect(pickEntity(turned, [0.6, 3, -0.6], [0, -1, 0])?.id).toBe('shelf');
  });

  it('le robot bute contre un mur tourné à 45° là où il passe, pas plus loin', () => {
    const room = createClosedRoom('mur-tourne', 'Mur tourné', { width: 6, depth: 6, height: 2.4 });
    const wall = { id: 'diagonal', label: 'Cloison', solid: true, position: [0, 0.6, -1], size: [2.4, 1.2, 0.1], color: '#aaaaaa', angle: 45 } as Entity;
    const world = new World(roomSchema.parse({ ...room, spawn: [0, 0, 1], entities: [...room.entities, wall] }));
    for (let i = 0; i < 120; i++) world.step(0, -1, 1 / 30);
    // Driving north from (0, 1): stopped by the diagonal wall crossing x = 0 at z = −1 (the
    // robot's square footprint meets it a little before its centre would). The box around the
    // whole turned wall would have stopped it near z = +0.1.
    expect(world.player[2]).toBeGreaterThan(-1);
    expect(world.player[2]).toBeLessThan(-0.3);
  });
});
