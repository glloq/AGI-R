// A block that moves in a room without optics changes no signal by itself: the world then skips
// the optical scene and the signal graph. What must still hold: plates read the block, forced
// signals apply, and a room with optics is traced as before.
import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

const TICK = 1 / 30;
type Vec = Entity['position'];
const crate = (id: string, position: Vec) => ({ id, label: id, position, size: [0.4, 0.4, 0.4], color: '#996633', solid: true, mechanism: { type: 'push-block', weight: 5 } });
const plate = { id: 'plaque', label: 'Plaque', position: [0, 0.015, -1.6], size: [0.5, 0.03, 0.5], color: '#75d9af', solid: false, mechanism: { type: 'weight-plate', threshold: 5 } };
const door = { id: 'porte', label: 'Porte', position: [3, 0.45, 0], size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } };
const laser = { id: 'laser', label: 'Laser', position: [-4, 0.5, 3], size: [0.2, 0.2, 0.2], color: '#ff4040', solid: true, mechanism: { type: 'projector', radians: 0, range: 6 } };

function room(entities: unknown[], links: unknown[] = []) {
  const shell = createClosedRoom('quiet-commit', 'Salle sans optique', { width: 12, depth: 12, height: 3 });
  return roomSchema.parse({ ...shell, spawn: [0, 0, 0], entities: [...shell.entities, ...entities], links });
}
const drive = (world: World, seconds: number) => { for (let tick = 0; tick < Math.round(seconds / TICK); tick++) world.drive(1, 0, TICK); };

describe('salle sans optique : un bloc qui bouge ne relance ni l’optique ni le graphe', () => {
  it('le résultat optique reste le même objet, la plaque lit toujours le bloc et ouvre la porte', () => {
    const world = new World(room([crate('caisse', [0, 0.2, -0.5]), plate, door], [{ from: 'plaque', to: 'porte' }]));
    const optics = world.opticalResult;
    expect(optics.segments).toEqual([]);
    const revision = world.revision;
    expect(world.active('porte')).toBe(false);
    drive(world, 3);
    expect(world.opticalResult).toBe(optics);
    expect(world.revision).toBeGreaterThan(revision);
    expect(world.signalValue('plaque')).toBe(true);
    expect(world.active('porte')).toBe(true);
  });

  it('un signal forcé s’applique et se relâche', () => {
    const world = new World(room([crate('caisse', [0, 0.2, -0.5]), plate, door], [{ from: 'plaque', to: 'porte' }]));
    expect(world.force('porte', true)).toBe(true);
    expect(world.active('porte')).toBe(true);
    drive(world, 0.5);
    expect(world.active('porte')).toBe(true);
    expect(world.force('porte', undefined)).toBe(true);
    expect(world.active('porte')).toBe(false);
  });

  it('avec un laser dans la salle, le faisceau est retracé quand un bloc le coupe', () => {
    // The beam runs along -Z at x = -4; the block is pushed elsewhere, then one stands in it.
    const free = new World(room([laser, crate('caisse', [0, 0.2, -0.5])]));
    const cut = new World(room([laser, crate('caisse', [0, 0.2, -0.5]), crate('ecran', [-4, 0.5, 1])]));
    expect(free.opticalResult.segments.length).toBeGreaterThan(0);
    const before = free.opticalResult;
    drive(free, 1);
    // Traced again at every move of a block (a new result), and the same beam as long as nothing cuts it.
    expect(free.opticalResult).not.toBe(before);
    expect(free.opticalResult.segments).toEqual(before.segments);
    const length = (world: World) => world.opticalResult.segments.reduce((sum, { start, end }) => sum + Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]), 0);
    expect(length(cut)).toBeLessThan(length(free));
  });
});
