import * as T from 'three';
import type { Entity, RouteData } from '../content/room';
import { isFloorLine, isTube, routesOf } from '../content/route-schema';
import { floorLinesMesh, type GroundRules, type LineMesh } from './floor-line-mesh';
import { tubesMesh } from './tube-mesh';

/**
 * The floor lines of a room as one mesh (docs/54 § 4.2, ADR 0128): vertex colours, one material,
 * one draw for every line of the level. Loaded on demand (`floor-lines-loader.ts`): a level
 * without routes never downloads it. The material is pushed towards the camera like the markings
 * (`surfaces/decal.ts`), so a line never flickers on its floor on a depth buffer of an old GPU;
 * that offset is why the lines stay out of the merged static batches. They take the shadows of
 * the room and cast none; the room mask (`room-mask.ts`) lights each part by its own room. A line
 * across a floor hatch is cut there: that piece is a mesh of its own that moves with the hatch.
 *
 * The cables and pipes of the level (docs/55, ADR 0130) are one more mesh, with a material of its
 * own: the lines' depth offset would pull a tube in front of the wall it goes into. The routes are
 * checked here against their schema (`route-schema.ts`, kept out of the game's first download):
 * one that fails it is not drawn, and the console says so.
 */
export function buildFloorLines(routes: readonly RouteData[], entities: readonly Entity[], rules: GroundRules, parent?: T.Object3D, canvas?: HTMLElement, supportOf: (id: string) => Support | undefined = () => undefined): FloorLines | undefined {
  const valid = routesOf(routes);
  if (valid.length < routes.length) console.warn(`Tracés ignorés : ${routes.length - valid.length} ne respectent pas leur schéma (docs/55).`);
  const built = floorLinesMesh(valid.filter(isFloorLine), entities, rules);
  const tubes = tubesMesh(valid.filter(isTube));
  const lineTriangles = built.triangles + built.movers.reduce((sum, item) => sum + item.mesh.triangles, 0);
  const triangles = lineTriangles + tubes.triangles;
  // Diagnostic for tests: the triangles of the level's lines and of its tubes, on the canvas when given.
  if (canvas) {
    canvas.dataset.floorLines = String(lineTriangles);
    canvas.dataset.tubes = String(tubes.triangles);
  }
  if (!triangles) return undefined;
  const material = new T.MeshStandardMaterial({
    vertexColors: true, roughness: 0.8, metalness: 0,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  material.name = 'floor-lines';
  const meshOf = (mesh: LineMesh, name: string, shared: T.Material = material) => {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(mesh.positions, 3));
    geometry.setAttribute('normal', new T.BufferAttribute(mesh.normals, 3));
    geometry.setAttribute('color', new T.BufferAttribute(mesh.colors, 3));
    geometry.setIndex(new T.BufferAttribute(mesh.indices, 1));
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    const object = new T.Mesh(geometry, shared);
    object.name = name;
    object.castShadow = false;
    object.receiveShadow = true;
    object.matrixAutoUpdate = false;
    return object;
  };
  const level = built.triangles ? meshOf(built, 'floor-lines') : undefined;
  level?.updateMatrix();
  const tubeMesh = tubes.triangles ? meshOf(tubes, 'tubes', new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, name: 'tubes' })) : undefined;
  tubeMesh?.updateMatrix();
  const movers = built.movers.flatMap(({ id, mesh }) => {
    const support = supportOf(id);
    if (!support) return [];
    // Its rest: the support where the room puts it, closed, in its own orientation.
    const rest = new T.Matrix4().compose(new T.Vector3(...support.entity.position), support.door?.rest ?? support.object.quaternion, support.object.scale).invert();
    return [{ id, mesh: meshOf(mesh, `floor-lines:${id}`), object: support.object, rest, turn: NaN }];
  });
  const up = new T.Vector3();
  const lines: FloorLines = {
    meshes: [...(level ? [level] : []), ...movers.map(item => item.mesh), ...(tubeMesh ? [tubeMesh] : [])],
    movers,
    triangles,
    follow() {
      let changed = false;
      for (const mover of movers) {
        const { object, mesh } = mover;
        object.updateMatrix();
        mesh.matrix.multiplyMatrices(object.matrix, mover.rest);
        mesh.matrixWorldNeedsUpdate = true;
        mesh.visible = object.visible;
        up.set(0, 1, 0).transformDirection(mesh.matrix);
        const turn = Math.round(Math.acos(Math.max(-1, Math.min(1, up.y))) * 180 / Math.PI);
        changed ||= turn !== mover.turn;
        mover.turn = turn;
      }
      if (changed && canvas) canvas.dataset.floorLineMovers = movers.map(mover => `${mover.id}:${mover.turn}`).join(',');
    },
  };
  // Added under `parent` (the scene) when given; `disposeFloorLines` takes them out.
  if (lines.meshes.length) parent?.add(...lines.meshes);
  return lines;
}

/**
 * A moving support as the view holds it: its visual, its entity (where the room puts it) and, for
 * a door, the orientation of its leaf at rest.
 */
export interface Support {
  readonly object: T.Object3D;
  readonly entity: { readonly position: readonly [number, number, number] };
  readonly door?: { readonly rest: T.Quaternion } | undefined;
}

/**
 * The floor lines of a level: one mesh for the level, and one per moving support a line crosses
 * (a floor hatch, docs/54 § 4.3), with the same material. Each of those is in the level's frame at
 * the support's rest; `follow`, called by the view every frame it draws, moves it with the support.
 */
export interface FloorLines {
  /** Every mesh: the level's lines, one per moving support, then the level's tubes. */
  readonly meshes: readonly T.Mesh[];
  readonly movers: readonly { readonly id: string; readonly mesh: T.Mesh; turn: number }[];
  readonly triangles: number;
  /**
   * Moves the pieces on moving supports with them (their transform now, after the inverse of
   * their rest). When one turned, writes `data-floor-line-movers` on the canvas given to
   * `buildFloorLines` (« id:degrees », the turn of each piece from the floor), for the tests.
   */
  follow(): void;
}

/** Frees the meshes made by `buildFloorLines`. */
export function disposeFloorLines(lines: FloorLines) {
  const { meshes } = lines;
  for (const mesh of meshes) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  // The lines' material (shared by the pieces on moving supports) and the tubes'.
  for (const material of new Set(meshes.map(mesh => mesh.material as T.Material))) material.dispose();
}
