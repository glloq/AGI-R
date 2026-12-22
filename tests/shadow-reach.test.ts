import { BoxGeometry, Mesh, MeshBasicMaterial, SpotLight, WebGLRenderTarget } from 'three';
import { expect, test } from 'vitest';
import { ShadowReach } from '../src/rendering/shadow-reach';

/** A lamp at the origin looking along -Z over 4 m, whose map was drawn once. */
function lamp() {
  const light = new SpotLight(0xffffff, 1, 4, Math.PI / 6);
  light.castShadow = true;
  light.target.position.set(0, 0, -1);
  light.updateMatrixWorld();
  light.target.updateMatrixWorld();
  light.shadow.updateMatrices(light);
  light.shadow.map = new WebGLRenderTarget(1, 1);
  return light;
}
const crate = () => new Mesh(new BoxGeometry(0.4, 0.4, 0.4), new MeshBasicMaterial());
const size = [0.4, 0.4, 0.4];

test('LAMPE-1 : une carte d’ombre n’est redessinée que pour ce qui y est ou y était', () => {
  const reach = new ShadowReach();
  const light = lamp();
  const object = crate();
  const at = (x: number, z: number) => {
    object.position.set(x, 0, z);
    let redrawn = 0;
    reach.moved(object, size, [light], () => redrawn++);
    return redrawn;
  };
  // Never seen: where it was drawn before is not known.
  expect(at(20, 0)).toBe(1);
  expect(at(19, 0)).toBe(0);
  // Behind the lamp, within its range but out of its cone.
  expect(at(0, 2)).toBe(0);
  // In the beam, then gone in one step: the map that held it is drawn without it.
  expect(at(0, -2)).toBe(1);
  expect(at(20, 0)).toBe(1);
  expect(at(21, 0)).toBe(0);
});

test('LAMPE-1 : une lampe éteinte ou sans ombre ne demande rien, une lumière sans portée toujours', () => {
  const reach = new ShadowReach();
  const object = crate();
  const light = lamp();
  const count = () => {
    let redrawn = 0;
    reach.moved(object, size, [light], () => redrawn++);
    return redrawn;
  };
  object.position.set(30, 0, 0);
  count();
  expect(count()).toBe(0);
  light.distance = 0;
  expect(count()).toBe(1);
  light.visible = false;
  expect(count()).toBe(0);
  light.visible = true;
  light.castShadow = false;
  expect(count()).toBe(0);
});
