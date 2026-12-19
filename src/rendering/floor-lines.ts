import * as T from 'three';
import type { Entity, RouteData } from '../content/room';
import { isFloorLine, isTube, routesOf } from '../content/route-schema';
import { floorLinesMesh, type GroundRules, type LineMesh } from './floor-line-mesh';
import { glowDots, glowMesh, tubesMesh } from './tube-mesh';
import { DOT_TRIANGLES, glowDotsMaterial, glowDotsMesh } from './glow-dots';
import { patchTones } from './bd-tones';
import { patchFeet } from './ink-feet';

/** Glow of a signal cable whose object is active (docs/55 § 8.2): the green of what is validated. */
export const SIGNAL_GLOW = '#5df08f';

/**
 * The floor lines of a room as one mesh (docs/54 § 4.2, ADR 0129): vertex colours, one material,
 * one draw for every line of the level. Loaded on demand (`floor-lines-loader.ts`): a level
 * without routes never downloads it. The material is pushed towards the camera like the markings
 * (`surfaces/decal.ts`), so a line never flickers on its floor on a depth buffer of an old GPU;
 * that offset is why the lines stay out of the merged static batches. They take the shadows of
 * the room and cast none; the room mask (`room-mask.ts`) lights each part by its own room. A line
 * across a floor hatch is cut there: that piece is a mesh of its own that moves with the hatch.
 *
 * The cables and pipes of the level (docs/55, ADR 0131) are one more mesh, with a material of its
 * own: the lines' depth offset would pull a tube in front of the wall it goes into. The routes are
 * checked here against their schema (`route-schema.ts`, kept out of the game's first download):
 * one that fails it is not drawn, and the console says so.
 */
export function buildFloorLines(routes: readonly RouteData[], entities: readonly Entity[], rules: GroundRules, parent?: T.Object3D, canvas?: HTMLElement, supportOf: (id: string) => Support | undefined = () => undefined): FloorLines | undefined {
  const valid = routesOf(routes);
  if (valid.length < routes.length) console.warn(`Tracés ignorés : ${routes.length - valid.length} ne respectent pas leur schéma (docs/55).`);
  const built = floorLinesMesh(valid.filter(isFloorLine), entities, rules);
  const allTubes = valid.filter(isTube);
  // Signal cables: a mesh and a material each, their glow follows their object (docs/55 § 8.2).
  const signalTubes = allTubes.filter(tube => tube.profile === 'cable' && tube.signal !== undefined);
  const tubes = tubesMesh(allTubes.filter(tube => !signalTubes.includes(tube)));
  const signalMeshes = signalTubes.map(tube => ({ tube, mesh: tubesMesh([tube]) }));
  // Glowing lines (lot TR-3): one unlit mesh for the room, whatever their number; one lit by an
  // object (lot TR-4), a mesh of its own.
  const signalGlows = allTubes.filter(tube => tube.profile === 'glow' && tube.signal !== undefined);
  const plainGlows = allTubes.filter(tube => tube.profile === 'glow' && tube.signal === undefined);
  const glows = plainGlows.length ? glowMesh(plainGlows) : undefined;
  const glowSignalMeshes = signalGlows.map(tube => ({ tube, mesh: glowMesh([tube]) }));
  // Night lights (lot LUMIERE-2, note 31): one sprite each, every plain one of the level in one mesh.
  const plainDots = glowDots(plainGlows);
  const signalDots = signalGlows.map(tube => ({ tube, dots: glowDots([tube]) })).filter(item => item.dots.length);
  const dotCount = plainDots.length + signalDots.reduce((sum, item) => sum + item.dots.length, 0);
  const glowTriangles = (glows?.triangles ?? 0) + glowSignalMeshes.reduce((sum, item) => sum + item.mesh.triangles, 0) + dotCount * DOT_TRIANGLES;
  const tubeTriangles = tubes.triangles + signalMeshes.reduce((sum, item) => sum + item.mesh.triangles, 0);
  const lineTriangles = built.triangles + built.movers.reduce((sum, item) => sum + item.mesh.triangles, 0);
  const triangles = lineTriangles + tubeTriangles + glowTriangles;
  // Diagnostic for tests: the triangles of the level's lines and of its tubes, on the canvas when given.
  if (canvas) {
    canvas.dataset.floorLines = String(lineTriangles);
    canvas.dataset.tubes = String(tubeTriangles);
    canvas.dataset.glow = String(glowTriangles);
    canvas.dataset.glowDots = String(dotCount);
  }
  if (!triangles) return undefined;
  const material = new T.MeshStandardMaterial({
    vertexColors: true, roughness: 0.8, metalness: 0,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  material.name = 'floor-lines';
  // The same program as the kit's bodies (flat tones of the comic look included): measured, the
  // image of a line hardly changes (7 levels at most), and the room compiles one program less per set of lights.
  patchTones(material);
  // The foot ink too (nothing inked without its attribute): the program of the kit's bodies, shared.
  patchFeet(material);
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
  // Tubes are objects of the room: the flat tones of the comic look like the kit's bodies, whose
  // program they then share (no program of their own to compile, for each set of lights).
  const tubeMaterial = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, name: 'tubes' });
  patchTones(tubeMaterial);
  // The foot ink too (nothing inked without its attribute): the program of the kit's bodies, shared.
  patchFeet(tubeMaterial);
  const tubeMesh = tubes.triangles ? meshOf(tubes, 'tubes', tubeMaterial) : undefined;
  tubeMesh?.updateMatrix();
  // Unlit: their colour is what they show, in the dark as in full light; no light of the engine.
  const glowMaterial = glows?.triangles ? new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, name: 'glow' }) : undefined;
  const glowObject = glows && glowMaterial ? meshOf(glows, 'glow', glowMaterial) : undefined;
  if (glowObject) {
    glowObject.receiveShadow = false;
    glowObject.updateMatrix();
  }
  const dotMaterial = dotCount ? glowDotsMaterial() : undefined;
  const dotObject = plainDots.length && dotMaterial ? glowDotsMesh(plainDots, dotMaterial, 'glow-dots') : undefined;
  const signals = signalMeshes.map(({ tube, mesh }) => {
    const glow = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, emissive: SIGNAL_GLOW, emissiveIntensity: 0, name: `signal:${tube.id}` });
    patchTones(glow);
    // The foot ink too (nothing inked without its attribute): the program of the kit's bodies, shared.
    patchFeet(glow);
    const object = meshOf(mesh, `tubes:signal:${tube.id}`, glow);
    object.updateMatrix();
    const set = (intensity: number) => {
      if (glow.emissiveIntensity === intensity) return false;
      glow.emissiveIntensity = intensity;
      return true;
    };
    return { id: tube.id, source: (tube as { signal: string }).signal, mesh: object, lit: false, set };
  }).concat(glowSignalMeshes.filter(({ mesh }) => mesh.triangles).map(({ tube, mesh }) => {
    // Gone while its object is off (greg's choice of 2026-12-09): not drawn at all.
    const material = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, name: `glow:signal:${tube.id}` });
    const object = meshOf(mesh, `glow:signal:${tube.id}`, material);
    object.receiveShadow = false;
    object.visible = false;
    object.updateMatrix();
    const set = (intensity: number) => {
      const on = intensity > 0;
      if (object.visible === on) return false;
      object.visible = on;
      return true;
    };
    return { id: tube.id, source: (tube as { signal: string }).signal, mesh: object, lit: false, set };
  })).concat(signalDots.map(({ tube, dots }) => {
    // Night lights lit by an object: their sprites, gone while it is off, like the strips.
    const object = glowDotsMesh(dots, dotMaterial!, `glow-dots:signal:${tube.id}`);
    object.visible = false;
    const set = (intensity: number) => {
      const on = intensity > 0;
      if (object.visible === on) return false;
      object.visible = on;
      return true;
    };
    return { id: tube.id, source: (tube as { signal: string }).signal, mesh: object, lit: false, set };
  }));
  const movers = built.movers.flatMap(({ id, mesh }) => {
    const support = supportOf(id);
    if (!support) return [];
    // Its rest: the support where the room puts it, closed, in its own orientation.
    const rest = new T.Matrix4().compose(new T.Vector3(...support.entity.position), support.door?.rest ?? support.object.quaternion, support.object.scale).invert();
    return [{ id, mesh: meshOf(mesh, `floor-lines:${id}`), object: support.object, rest, turn: NaN }];
  });
  const up = new T.Vector3();
  const lines: FloorLines = {
    meshes: [...(level ? [level] : []), ...movers.map(item => item.mesh), ...(tubeMesh ? [tubeMesh] : []), ...(glowObject ? [glowObject] : []), ...(dotObject ? [dotObject] : []), ...signals.map(item => item.mesh)],
    movers,
    signals,
    light(glow) {
      let changed = false;
      for (const signal of signals) {
        const intensity = glow(signal.source);
        const on = intensity > 0;
        const moved = signal.set(intensity);
        if (on === signal.lit && !moved) continue;
        signal.lit = on;
        changed = true;
      }
      // Diagnostic for tests: the signal cables lit in the last frame drawn.
      if (changed && canvas) canvas.dataset.signalCables = signals.filter(item => item.lit).map(item => item.id).join(',');
      return changed;
    },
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
  /** Signal cables: their object, and whether they glow. */
  readonly signals: readonly { readonly id: string; readonly source: string; readonly mesh: T.Mesh; lit: boolean }[];
  /**
   * Sets the glow of each signal cable from its object (`glow`: its emissive intensity now, 0 when
   * off, blinking included; the view gives the indicators' own). True when one changed (a frame to
   * draw). Writes `data-signal-cables` (the lit ones) on the canvas.
   */
  light(glow: (id: string) => number): boolean;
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
