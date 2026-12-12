// Escalier d'étage (greg 2026-12-11) : la caméra ne traverse plus un escalier ni une rampe ; le
// volume sous la pente l'arrête, sauf « La caméra traverse » (Config Mesh, `mesh.camera: false`).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { meshIssues, meshSettings } from '../src/content/mesh-config';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity, Room } from '../src/content/room';
import { slopeCameraBoxes } from '../src/runtime/mesh-registry';
import { World } from '../src/runtime/world';

const room = roomSchema.parse(JSON.parse(readFileSync('tests/e2e/fixtures/salles/etages.json', 'utf8')));
const stairs = room.entities.find(entity => entity.id === 'plan-stairs-esc')!;
const withStairs = (patch: Partial<Entity>): Room => ({ ...room, entities: room.entities.map(entity => entity === stairs ? { ...entity, ...patch } : entity) });

describe('caméra et pentes', () => {
  it('des boîtes sous la ligne des marches, jamais au-dessus', () => {
    const boxes = slopeCameraBoxes(stairs);
    expect(boxes.length).toBeGreaterThan(8);
    const foot = stairs.position[0] - stairs.size[0] / 2;
    for (const box of boxes) {
      // Its top is the surface at its low edge (+x rising): under the surface everywhere over it.
      const low = box.position[0] - box.size[0] / 2;
      const surface = (stairs.position[1] - stairs.size[1] / 2) + (low - foot) / stairs.size[0] * stairs.size[1];
      expect(box.position[1] + box.size[1] / 2).toBeLessThanOrEqual(surface + 1e-9);
    }
    // Open underneath: the boxes stand on the underside, R-01 passes under.
    const open = slopeCameraBoxes({ ...stairs, open: true });
    expect(Math.min(...open.map(box => box.position[1] - box.size[1] / 2))).toBeGreaterThan(0);
  });

  it('la caméra est arrêtée par le volume sous l’escalier ; « La caméra traverse » la laisse passer', () => {
    const [x, , z] = stairs.position;
    // From over the upper steps down to under them, through the flight.
    const over: [number, number, number] = [x + 1.5, stairs.position[1] + 1.5, z];
    const under: [number, number, number] = [x + 1.5, 0.3, z];
    expect(new World(withStairs({})).obstruction(over, under, 0, undefined, 'camera')).toBeLessThan(1);
    expect(new World(withStairs({ mesh: { camera: false } })).obstruction(over, under, 0, undefined, 'camera')).toBe(1);
    // Along the flight, over its steps: clear.
    const along: [number, number, number] = [x - 2, stairs.position[1] - stairs.size[1] / 2 + 1.2, z];
    const up: [number, number, number] = [x + 2, stairs.position[1] + stairs.size[1] / 2 + 0.3, z];
    expect(new World(withStairs({})).obstruction(along, up, 0, undefined, 'camera')).toBe(1);
  });

  it('Config Mesh d’un escalier : la case caméra seule', () => {
    expect(meshSettings(stairs).camera).toBe(true);
    expect(meshSettings(stairs).robot).toBe(false);
    expect(meshIssues({ ...stairs, mesh: { camera: false } })).toEqual([]);
    expect(meshIssues({ ...stairs, mesh: { robot: false } })).not.toEqual([]);
  });
});
