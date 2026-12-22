import { BoxGeometry, Mesh, MeshDepthMaterial, Object3D, PerspectiveCamera, type WebGLRenderer } from 'three';
import { expect, test, vi } from 'vitest';
import { resetShadowMaterials } from '../src/rendering/shadow-materials';

test('un moteur de rendu rendu à la réserve oublie les images gardées par ses matériaux d’ombre, sans toucher aux autres', () => {
  const [mine, other] = [{}, {}] as WebGLRenderer[];
  const [spot, point, elsewhere] = [new MeshDepthMaterial(), new MeshDepthMaterial(), new MeshDepthMaterial()];
  const gone = [spot, point, elsewhere].map(material => {
    const listener = vi.fn();
    material.addEventListener('dispose', listener);
    return listener;
  });
  const mesh = new Mesh(new BoxGeometry());
  const camera = new PerspectiveCamera();
  const draw = (renderer: WebGLRenderer, material: MeshDepthMaterial) =>
    mesh.onBeforeShadow(renderer, new Object3D() as never, camera, camera, mesh.geometry, material, null as never);
  draw(mine!, spot!); draw(mine!, spot!); draw(mine!, point!); draw(other!, elsewhere!);
  resetShadowMaterials(mine!);
  expect(gone.map(listener => listener.mock.calls.length)).toEqual([1, 1, 0]);
  // Used again by the next view: noted again.
  draw(mine!, spot!);
  resetShadowMaterials(mine!);
  expect(gone[0]).toHaveBeenCalledTimes(2);
});
