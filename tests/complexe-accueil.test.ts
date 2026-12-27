import { describe, expect, it } from 'vitest';
import { World } from '../src/runtime/world';
import { directValides } from './complexe-kit';

// Complexe, the crash test map (docs/90 CF-3): one test file per part of the map, as the map itself.
describe('Complexe, l’accueil', () => {
  it('joué : la caméra de l’accueil voit R-01 et le suit sans dépasser son haut-bas (CM-1)', () => {
    const world = new World(directValides());
    const camera = world.room.entities.find(entity => entity.id === 'accueil-camera')!;
    expect(camera.mechanism).toMatchObject({ type: 'security-camera', tilt: 0.35, coneColor: 'amber' });
    world.placeRobot(2.6, 4.8, 0);
    let seen = false;
    for (let i = 0; i < 12 * 30; i++) { world.step(0, 0, 1 / 30); seen ||= world.cameraSees('accueil-camera'); }
    expect(seen).toBe(true);
    const pose = world.cameraPose('accueil-camera')!;
    expect(pose.pitch).toBeGreaterThanOrEqual(0.55 - 0.35 - 1e-6);
    expect(pose.pitch).toBeLessThanOrEqual(0.55 + 0.35 + 1e-6);
  });
});
