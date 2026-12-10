import { describe, expect, it } from 'vitest';
import { intersectTurnedBox } from '../src/core/segment';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { boxEdges } from '../src/rendering/debug-layers';
import { World } from '../src/runtime/world';

/** A pushed block that pivoted (ADR 0151) is seen turned by light, sight lines and the collision view. */
describe('caisse tournée : lumière, vue et collisions', () => {
  const quarter = Math.PI / 4;
  // A 40 cm box at the origin turned an eighth of a turn: its corners reach 28 cm along x and z.
  const across = (z: number) => [[-1, 0, z], [1, 0, z]] as const;

  it('un segment qui frôle un coin tourné touche la boîte, et pas la boîte alignée', () => {
    const [start, end] = across(0.25);
    expect(intersectTurnedBox(start, end, [0, 0, 0], [0.4, 0.4, 0.4], 0)).toBeNull();
    expect(intersectTurnedBox(start, end, [0, 0, 0], [0.4, 0.4, 0.4], quarter)).not.toBeNull();
    // Through the middle, the turned box is met later (at its corner, 28 cm from the centre).
    const [a, b] = across(0);
    expect(intersectTurnedBox(a, b, [0, 0, 0], [0.4, 0.4, 0.4], quarter)!).toBeCloseTo((1 - 0.2 * Math.SQRT2) / 2, 6);
  });

  it('les arêtes de la vue des collisions tournent avec la caisse', () => {
    const edges = boxEdges([0, 0, 0], [0.4, 0.4, 0.4], quarter);
    let reach = 0;
    for (let i = 0; i < edges.length; i += 3) reach = Math.max(reach, Math.abs(edges[i]!));
    expect(reach).toBeCloseTo(0.2 * Math.SQRT2, 9);
    expect(boxEdges([0, 0, 0], [0.4, 0.4, 0.4])).toEqual(boxEdges([0, 0, 0], [0.4, 0.4, 0.4], 0));
  });

  it('une ligne de vue et un faisceau laser s’arrêtent sur le coin d’une caisse tournée', () => {
    const shell = createClosedRoom('tournee', 'Caisse tournée', { width: 6, depth: 6, height: 3 });
    const crate = { id: 'crate', label: 'Caisse', position: [0, 0.2, -1], size: [0.4, 0.4, 0.4], color: '#996633', solid: true, mechanism: { type: 'push-block', weight: 5 } };
    // A laser along x, 25 cm in front of the crate's centre (z −0.75), towards a receiver.
    const laser = { id: 'laser', label: 'Laser', position: [-2, 0.2, -0.75], size: [0.2, 0.2, 0.2], color: '#ff3333', solid: false, mechanism: { type: 'projector', radians: Math.PI / 2, range: 6 } };
    const receiver = { id: 'cible', label: 'Cible', position: [2, 0.2, -0.75], size: [0.2, 0.2, 0.2], color: '#33ff33', solid: true, mechanism: { type: 'receiver' } };
    const room = roomSchema.parse({ ...shell, spawn: [0, 0, 1], entities: [...shell.entities, crate, laser, receiver] });
    const straight = new World(room);
    expect(straight.obstruction([-1, 0.2, -0.75], [1, 0.2, -0.75])).toBe(1);
    expect(straight.opticalResult.receivers.has('cible')).toBe(true);
    const snapshot = JSON.parse(JSON.stringify(straight.snapshot()));
    const turned = World.restore(room, { ...snapshot, blockYaw: { crate: quarter } })!;
    expect(turned.obstruction([-1, 0.2, -0.75], [1, 0.2, -0.75])).toBeLessThan(1);
    expect(turned.opticalResult.receivers.has('cible')).toBe(false);
  });
});
