// The Meshs view draws at most 20 images a second, and none at rest. What the pointer aims
// through must not wait for the next image: a click right after a change of view (a face of the
// navigation cube, a turn, a zoom) has to pick through the view asked for, not the one last drawn.
import { describe, expect, it } from 'vitest';
import { Vector2 } from 'three';
import { AssetViewportScene } from '../src/rendering/mesh-asset/viewport-scene';

const centre = new Vector2(0, 0);

describe('vue Meshs : la caméra suit l’orbite sans attendre l’image suivante', () => {
  it('après « Vue de droite » puis « Vue de gauche », le rayon du pointeur part du bon côté, sans image dessinée', () => {
    const scene = new AssetViewportScene();
    scene.view('right');
    const right = scene.ray(centre);
    expect(right.origin.x).toBeGreaterThan(0);
    expect(right.direction.x).toBeCloseTo(-1, 6);
    scene.view('left');
    const left = scene.ray(centre);
    expect(left.origin.x).toBeLessThan(0);
    expect(left.direction.x).toBeCloseTo(1, 6);
  });

  it('un tour, un zoom, un déplacement de la cible et la projection orthographique sont suivis de même', () => {
    const scene = new AssetViewportScene();
    scene.view('front');
    scene.target.set(0, 0.5, 0);
    scene.distance = 3;
    expect(scene.ray(centre).origin.toArray().map(value => Number(value.toFixed(6)))).toEqual([0, 0.5, 3]);
    scene.orbit(-Math.PI / 2, 0);
    expect(scene.ray(centre).origin.toArray().map(value => Number(value.toFixed(6)))).toEqual([3, 0.5, 0]);
    scene.distance = 1;
    expect(scene.camera.position.x).toBeCloseTo(1, 6);
    scene.orthographic = true;
    const ray = scene.ray(new Vector2(0.5, 0));
    // Parallel rays, half of the half-width to the side (here along −z, seen from +x).
    expect(ray.direction.x).toBeCloseTo(-1, 6);
    expect(Math.abs(ray.origin.z)).toBeCloseTo(0.5 * Math.tan((scene.perspective.fov * Math.PI) / 360), 6);
  });

  it('la caméra rendue est la même tant que l’orbite ne bouge pas (rien n’est recalculé)', () => {
    const scene = new AssetViewportScene();
    const camera = scene.camera;
    const matrix = camera.matrixWorld.toArray().join();
    expect(scene.camera).toBe(camera);
    expect(scene.camera.matrixWorld.toArray().join()).toBe(matrix);
    scene.yaw += 0.1;
    expect(scene.camera.matrixWorld.toArray().join()).not.toBe(matrix);
  });
});
