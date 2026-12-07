import * as T from 'three';
import type { Entity, Route } from '../content/room';
import { floorLinesMesh, type GroundRules } from './floor-line-mesh';

/**
 * The floor lines of a room as one mesh (docs/53 § 4.2, ADR 0107): vertex colours, one material,
 * one draw for every line of the level. Loaded on demand (`floor-lines-loader.ts`): a level
 * without routes never downloads it. The material is pushed towards the camera like the markings
 * (`surfaces/decal.ts`), so a line never flickers on its floor on a depth buffer of an old GPU;
 * that offset is why the lines stay out of the merged static batches. They take the shadows of
 * the room and cast none; the room mask (`room-mask.ts`) lights each part by its own room.
 */
export function buildFloorLines(routes: readonly Route[], entities: readonly Entity[], rules: GroundRules): T.Mesh | undefined {
  const mesh = floorLinesMesh(routes, entities, rules);
  if (!mesh.triangles) return undefined;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('normal', new T.BufferAttribute(mesh.normals, 3));
  geometry.setAttribute('color', new T.BufferAttribute(mesh.colors, 3));
  geometry.setIndex(new T.BufferAttribute(mesh.indices, 1));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  const material = new T.MeshStandardMaterial({
    vertexColors: true, roughness: 0.8, metalness: 0,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  material.name = 'floor-lines';
  const object = new T.Mesh(geometry, material);
  object.name = 'floor-lines';
  object.castShadow = false;
  object.receiveShadow = true;
  object.matrixAutoUpdate = false;
  object.userData.triangles = mesh.triangles;
  return object;
}

/** Frees the mesh made by `buildFloorLines`. */
export function disposeFloorLines(object: T.Mesh) {
  object.removeFromParent();
  object.geometry.dispose();
  (object.material as T.Material).dispose();
}
