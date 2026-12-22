// Lot PROJ-2 (docs/135) : l'ombre d'un projecteur n'est redessinée que si quelque chose bouge dans sa lumière.
import * as T from 'three';
import { expect, it } from 'vitest';
import { ProjectorShadow, type Caster } from '../src/rendering/projector-shadow';
import type { ProjectedPicture } from '../src/runtime/projected-picture';

/** Lens at 1 m high, picture of 2 × 1 m on a wall 4 m ahead (towards −z). */
const picture: ProjectedPicture = { lens: [0, 1, 0], center: [0, 1, -4], normal: [0, 0, 1], right: [1, 0, 0], up: [0, 1, 0], width: 2, height: 1, distance: 4, surface: 'mur' };

function fakeRenderer() {
  const drawn: string[][] = [];
  const renderer = {
    clippingPlanes: ['coupe'], shadowMap: { needsUpdate: true },
    getRenderTarget: () => null, setRenderTarget: () => undefined, getClearAlpha: () => 1,
    getClearColor: (colour: T.Color) => colour, setClearColor: () => undefined, clear: () => undefined,
    render: (scene: T.Scene, camera: T.Camera) => {
      const names: string[] = [];
      for (const child of scene.children) child.traverseVisible(node => { if ((node as T.Mesh).isMesh && node.layers.test(camera.layers)) names.push(node.name); });
      drawn.push(names);
    },
  };
  return { drawn, renderer, gl: renderer as unknown as T.WebGLRenderer };
}

function box(name: string, position: [number, number, number], extra: Partial<Caster> = {}, casts = true): Caster {
  const object = new T.Mesh(new T.BoxGeometry(0.4, 0.4, 0.4));
  object.name = name;
  object.castShadow = casts;
  object.position.set(...position);
  return { object, radius: 0.35, ...extra };
}

it('rien dans la lumière : aucune passe ; un objet qui y entre, une passe, puis plus rien tant qu’il ne bouge pas', () => {
  const { drawn, gl } = fakeRenderer();
  const shadow = new ProjectorShadow();
  shadow.place(picture);
  const crate = box('caisse', [2, 1, -2]);
  // Beside, behind the lens, behind the wall: out of the light.
  const others = [box('derriere', [0, 1, 1]), box('mur', [0, 1, -5])];
  expect(shadow.update(gl, [crate, ...others], [])).toBe(false);
  crate.object.position.x = 0;
  expect(shadow.update(gl, [crate, ...others], [])).toBe(true);
  expect(drawn).toEqual([['caisse']]);
  expect(shadow.update(gl, [crate, ...others], [])).toBe(false);
  crate.object.position.x = 0.1;
  expect(shadow.update(gl, [crate, ...others], [])).toBe(true);
  const image = shadow.uniforms.agiMoving.value;
  crate.object.position.x = 3;
  // Gone: the picture is whole again, without a pass.
  expect(shadow.update(gl, [crate, ...others], [])).toBe(false);
  expect(shadow.uniforms.agiMoving.value).not.toBe(image);
});

it('R-01 est redessiné à chaque image, même caché dans sa propre vue ; le décor une seule fois', () => {
  const { drawn, gl, renderer } = fakeRenderer();
  const shadow = new ProjectorShadow();
  shadow.place(picture);
  const robot = box('r01', [0, 1, -1], { live: true });
  robot.object.visible = false;
  const hidden = { ...robot, hidden: robot.object };
  const decor = [box('poteau', [0.3, 1, -3]).object, box('vitre', [0, 1, -3], {}, false).object];
  shadow.update(gl, [hidden], decor);
  shadow.update(gl, [hidden], decor);
  // What casts no shadow (glass, marks) lets the light through.
  expect(drawn).toEqual([['poteau'], ['r01'], ['r01']]);
  // Everything it borrowed is given back.
  expect(robot.object.visible).toBe(false);
  expect(robot.object.layers.mask).toBe(1);
  expect(renderer.clippingPlanes).toEqual(['coupe']);
  expect(renderer.shadowMap.needsUpdate).toBe(true);
  shadow.update(gl, [], [...decor]);
  expect(drawn).toHaveLength(4);
});

it('un projecteur sans surface ne dessine rien', () => {
  const { drawn, gl } = fakeRenderer();
  const shadow = new ProjectorShadow();
  shadow.place(undefined);
  expect(shadow.update(gl, [box('caisse', [0, 1, -2])], [box('decor', [0, 1, -2]).object])).toBe(false);
  expect(drawn).toEqual([]);
});
