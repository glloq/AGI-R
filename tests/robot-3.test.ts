import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { Box3, Vector3, type Mesh, type SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { consoleRoom } from './fixtures/scenes/console-lab';
import { roomSchema } from '../src/content/room-migrations';
import { BETA_ROBOT_FILE, BETA_VEST_FILE, BetaRobot, DOFF_MS } from '../src/rendering/robot-beta';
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

  it('la camisole couvre les bras, qui ne sont plus dessinés ; décoché, tout revient', async () => {
    const r01 = await robot();
    // Le corps est dessiné d'un bloc (DESSINS-1), la caisse et ses bras en dernier.
    const hull = r01.group.getObjectByName('R01_skin') as SkinnedMesh;
    const full = hull.geometry.index!.count;
    // Sans stagiaire, la camisole n'est jamais demandée.
    let asked = 0;
    const bytes = readFileSync(`public/${BETA_VEST_FILE}`);
    r01.vestBytes = async () => {
      asked++;
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    };
    r01.trainee(false);
    expect(asked).toBe(0);
    r01.trainee(true);
    // Les bras restent dessinés tant que la camisole n'est pas arrivée.
    expect(hull.geometry.drawRange.count).toBe(Infinity);
    await vi.waitFor(() => expect(r01.group.getObjectByName('trainee_vest')).toBeDefined());
    r01.trainee(true);
    expect(asked).toBe(1);
    const vest = r01.group.getObjectByName('trainee_vest') as Mesh;
    expect(vest.parent?.name).toBe('CHASSIS');
    expect(vest.visible).toBe(true);
    expect(r01.vestWorn).toBe(true);
    expect(hull.geometry.drawRange.count).toBeGreaterThan(0);
    expect(hull.geometry.drawRange.count).toBeLessThan(full);
    // Camisole (124 triangles) et inscription du dos (2 triangles) : un seul maillage.
    expect(vest.geometry.index!.count / 3).toBe(126);
    // Elle couvre les bras : sa boîte contient la partie de la caisse qui n'est plus dessinée.
    const arms = new Box3();
    const position = hull.geometry.getAttribute('position');
    const index = hull.geometry.index!;
    const point = new Vector3();
    for (let i = hull.geometry.drawRange.count; i < full; i++) arms.expandByPoint(point.fromBufferAttribute(position, index.getX(i)));
    vest.geometry.computeBoundingBox();
    const jacket = vest.geometry.boundingBox!.clone().expandByScalar(0.03);
    expect(jacket.containsBox(arms)).toBe(true);
    // Retirée : les bras reviennent tout de suite, la camisole s'envole DOFF_MS puis disparaît.
    r01.trainee(false);
    expect(hull.geometry.drawRange.count).toBe(Infinity);
    expect(r01.vestFlying).toBe(true);
    const start = performance.now();
    const clock = vi.spyOn(performance, 'now').mockReturnValue(start + DOFF_MS + 10);
    r01.trainee(false);
    expect(vest.visible).toBe(false);
    expect(r01.vestFlying).toBe(false);
    clock.mockRestore();
    r01.dispose();
  });
});
