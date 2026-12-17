import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Box3, type Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { consoleRoom } from './fixtures/scenes/console-lab';
import { roomSchema } from '../src/content/room-migrations';
import { BETA_ROBOT_FILE, BetaRobot } from '../src/rendering/robot-beta';
import { World } from '../src/runtime/world';

async function robot() {
  const bytes = readFileSync(`public/${BETA_ROBOT_FILE}`);
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  return new BetaRobot(gltf.scene);
}

describe('ROBOT-3 : R-01 stagiaire', () => {
  it('le monde refuse la pince, le reste marche', () => {
    const free = new World(consoleRoom());
    expect(free.can('gripper')).toBe(true);
    const room = consoleRoom();
    const world = new World(roomSchema.parse({ ...room, settings: { ...room.settings, trainee: true } }));
    expect(world.can('gripper')).toBe(false);
    expect(world.apply({ type: 'lamp' })).toBe(true);
    expect(world.apply({ type: 'jump' })).toBe(true);
  });

  it('une boîte en carton couvre les bras, qui ne sont plus dessinés ; décoché, tout revient', async () => {
    const r01 = await robot();
    const hull = r01.group.getObjectByName('CHASSIS_mesh') as Mesh;
    const full = hull.geometry.index!.count;
    expect(r01.group.getObjectByName('trainee_box')).toBeUndefined();
    r01.trainee(true);
    const box = r01.group.getObjectByName('trainee_box') as Mesh;
    expect(box.visible).toBe(true);
    expect(hull.geometry.drawRange.count).toBeGreaterThan(0);
    expect(hull.geometry.drawRange.count).toBeLessThan(full);
    // The box holds every arm vertex the hull no longer draws.
    r01.group.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(box);
    expect(bounds.getSize(box.position.clone()).length()).toBeGreaterThan(0.05);
    r01.trainee(false);
    expect(box.visible).toBe(false);
    expect(hull.geometry.drawRange.count).toBe(Infinity);
    r01.dispose();
  });
});
