import { BackSide, BufferAttribute, BufferGeometry, MeshBasicMaterial, Mesh, Vector2, Vector3, type Material, type Object3D } from 'three';
import { kitAssetFor } from '../content/asset-kit';
import type { Entity } from '../content/room';
import { needsLights } from './lit-material';
import { INK_GLSL, inkWidth } from './ink-feet';

/**
 * Ink outline of the objects (design layer of the game): every outlined mesh is drawn a second
 * time with its own geometry, back faces only, pushed outwards on screen by a constant width and
 * painted black. What sticks out around the object is its outline.
 *
 * Nothing is computed per pixel and nothing is read back: no extra full-screen pass, no depth
 * texture, no render target. The cost is one draw call per outlined mesh, whose pixels are
 * almost all rejected by the depth test (the object itself is in front of its own hull), and one
 * attribute of 3 bytes per vertex computed once per geometry. Objects are outlined one by one:
 * where two of them overlap, the depth buffer decides, nothing else is worked out.
 */

/** Per-vertex direction in which the hull grows: the smoothed normal of the surface at that point. */
export const OUTLINE_NORMAL = 'agiOutline';

/**
 * Width of the line in CSS pixels on a picture 720 pixels high, near the eye; it follows the
 * height of the picture, and thins with the distance (`agiInkScale`, lot GR-4), never under one
 * drawn pixel.
 */
export const OUTLINE_WIDTH = 5.5;
const OUTLINE_COLOR = 0x06060a;
/** Share of its distance to the eye by which a hull is drawn nearer (see the shader). */
const OUTLINE_NEARER = 0.002;

/** Positions closer than this are one point of the surface (metres). */
const WELD = 1000;
/** Positions are welded on a grid of 1 mm inside ±65 m: three 17-bit integers in one exact number. */
const SPAN = 65_536;

/**
 * Smoothed normals of a geometry, one per vertex, as signed bytes. The kit is flat shaded: each
 * corner of a box holds three vertices with three normals, and a hull grown along them would open
 * at every edge. Vertices at the same place share the angle-weighted sum of the normals of the
 * faces that meet there, so the hull stays closed.
 */
export function outlineNormals(geometry: BufferGeometry) {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const count = position.count;
  const slots = new Map<number, number>();
  const slotOf = new Int32Array(count);
  for (let vertex = 0; vertex < count; vertex++) {
    const key = ((Math.round(position.getX(vertex) * WELD) + SPAN) * 131_072 + Math.round(position.getY(vertex) * WELD) + SPAN) * 131_072 + Math.round(position.getZ(vertex) * WELD) + SPAN;
    let slot = slots.get(key);
    if (slot === undefined) slots.set(key, slot = slots.size);
    slotOf[vertex] = slot;
  }
  const sums = new Float64Array(slots.size * 3);
  const corners = index ? index.count : count;
  const at = (corner: number) => index ? index.getX(corner) : corner;
  for (let corner = 0; corner + 2 < corners; corner += 3) {
    const a = at(corner), b = at(corner + 1), c = at(corner + 2);
    const ax = position.getX(a), ay = position.getY(a), az = position.getZ(a);
    const ux = position.getX(b) - ax, uy = position.getY(b) - ay, uz = position.getZ(b) - az;
    const vx = position.getX(c) - ax, vy = position.getY(c) - ay, vz = position.getZ(c) - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const area = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (area < 1e-12) continue;
    nx /= area; ny /= area; nz /= area;
    const wx = vx - ux, wy = vy - uy, wz = vz - uz;
    const lu = Math.sqrt(ux * ux + uy * uy + uz * uz), lv = Math.sqrt(vx * vx + vy * vy + vz * vz), lw = Math.sqrt(wx * wx + wy * wy + wz * wz);
    // Angle of the triangle at each corner: a face cut in two triangles weighs as one face.
    const angleA = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / (lu * lv))));
    const angleB = Math.acos(Math.max(-1, Math.min(1, -(ux * wx + uy * wy + uz * wz) / (lu * lw))));
    const angles = [angleA, angleB, Math.PI - angleA - angleB];
    for (let k = 0; k < 3; k++) {
      const slot = slotOf[at(corner + k)]! * 3;
      const weight = angles[k]!;
      sums[slot] = sums[slot]! + nx * weight; sums[slot + 1] = sums[slot + 1]! + ny * weight; sums[slot + 2] = sums[slot + 2]! + nz * weight;
    }
  }
  const own = geometry.getAttribute('normal');
  const data = new Int8Array(count * 3);
  for (let vertex = 0; vertex < count; vertex++) {
    const slot = slotOf[vertex]! * 3;
    let x = sums[slot]!, y = sums[slot + 1]!, z = sums[slot + 2]!;
    let length = Math.sqrt(x * x + y * y + z * z);
    // Opposite faces at one point (two objects back to back) cancel out: keep the vertex's own normal.
    if (length < 1e-6 && own) { x = own.getX(vertex); y = own.getY(vertex); z = own.getZ(vertex); length = Math.sqrt(x * x + y * y + z * z); }
    if (length < 1e-6) continue;
    data[vertex * 3] = Math.round(x / length * 127); data[vertex * 3 + 1] = Math.round(y / length * 127); data[vertex * 3 + 2] = Math.round(z / length * 127);
  }
  return new BufferAttribute(data, 3, true);
}

/**
 * The shell of the room is not an object: walls, floors, ceilings, lintels and the pillars of
 * the plan get no outline. A pillar of the plan stands in a wall, its faces in the planes of the
 * wall: its line came out there in dashes, where the two surfaces fight for the depth test.
 */
const SHELL: ReadonlySet<Entity['structure']> = new Set(['wall', 'floor', 'ceiling', 'lintel', 'pillar'] as const);
/**
 * Whether the visual of an entity is outlined: every object, that is neither the shell, nor a
 * marking, nor a trigger volume, nor bare masonry. A plain block without model (of the kit or
 * imported) nor mechanism is masonry: rooms older than the plan build their walls, floors and partitions with such blocks,
 * laid flush against each other.
 */
export const outlinedEntity = (entity: Pick<Entity, 'structure' | 'mechanism' | 'model' | 'importedModel' | 'shape' | 'size'>) =>
  !SHELL.has(entity.structure) && entity.mechanism?.type !== 'decal' && entity.mechanism?.type !== 'zone' &&
  (entity.mechanism !== undefined || entity.importedModel !== undefined || kitAssetFor(entity) !== 'block');

/**
 * Whether the foot of an entity takes ink (rendering/ink-feet.ts): every outlined object, walls
 * and the pillars of the plan; not an object lying on a side (its base is not its bottom).
 */
export const inkedFoot = (entity: Pick<Entity, 'structure' | 'mechanism' | 'model' | 'importedModel' | 'shape' | 'size' | 'tilt'>) =>
  !entity.tilt && (entity.structure === 'wall' || entity.structure === 'pillar' || outlinedEntity(entity));

/** A material that takes ink: lit (neither a screen nor a beam), opaque and written in the depth buffer. */
const inkedOne = (material: Material) => needsLights(material) && !material.transparent && material.depthWrite;
const inked = (material: Material | Material[]) => Array.isArray(material) ? material.every(inkedOne) : inkedOne(material);
/** Marks an object that must never get an outline, with all it holds (set before `Outlines.add`). */
export const NO_OUTLINE = 'agirNoOutline';
/**
 * Marks a group whose meshes never move apart (a kit object: body and indicator): one hull for
 * the group instead of one per mesh, half the draw calls of the outline of a mechanism.
 */
export const OUTLINE_WHOLE = 'agirOutlineWhole';
const HULL = 'agirOutlineHull';
const ignore = () => undefined;
const takesInk = (node: Object3D): node is Mesh => {
  const mesh = node as Mesh;
  if (!mesh.isMesh || mesh.userData[HULL]) return false;
  if ((mesh as { isInstancedMesh?: boolean }).isInstancedMesh || (mesh as { isSkinnedMesh?: boolean }).isSkinnedMesh) return false;
  return Boolean(mesh.geometry?.getAttribute('position')) && inked(mesh.material);
};
const hasHull = (node: Object3D) => node.children.some(child => child.userData[HULL]);
const unmoved = (node: Object3D) => node.position.lengthSq() === 0 && node.quaternion.w === 1 && node.scale.x === 1 && node.scale.y === 1 && node.scale.z === 1;

/**
 * One hull geometry for several meshes: their positions (in the frame of their parent when
 * `placed`, as they are otherwise) and the smoothed normals of the whole, so that two parts of
 * one object, or two materials of one box, weld into a closed hull.
 */
export function unionHull(meshes: readonly Mesh[], placed = false) {
  let vertices = 0, corners = 0;
  for (const { geometry } of meshes) {
    vertices += geometry.getAttribute('position').count;
    corners += geometry.getIndex()?.count ?? geometry.getAttribute('position').count;
  }
  const positions = new Float32Array(vertices * 3);
  const index = vertices > 65_535 ? new Uint32Array(corners) : new Uint16Array(corners);
  const point = new Vector3();
  let vertex = 0, corner = 0;
  for (const mesh of meshes) {
    const position = mesh.geometry.getAttribute('position');
    const own = mesh.geometry.getIndex();
    if (placed) mesh.updateMatrix();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      if (placed) point.applyMatrix4(mesh.matrix);
      positions[(vertex + i) * 3] = point.x; positions[(vertex + i) * 3 + 1] = point.y; positions[(vertex + i) * 3 + 2] = point.z;
    }
    const count = own?.count ?? position.count;
    for (let i = 0; i < count; i++) index[corner + i] = vertex + (own ? own.getX(i) : i);
    vertex += position.count;
    corner += count;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.setAttribute(OUTLINE_NORMAL, outlineNormals(geometry));
  return geometry;
}

/** The outline of one view: a single material shared by every hull. */
export class Outlines {
  private readonly pixel = { value: new Vector2() };
  /** Least share of the full width: one drawn pixel. */
  private readonly least = { value: 0.2 };
  readonly material = new MeshBasicMaterial({ color: OUTLINE_COLOR, side: BackSide });
  /** Hulls added so far, and the time spent preparing them, smoothed normals included (diagnostics). */
  hulls = 0;
  ms = 0;

  constructor() {
    this.material.name = 'outline';
    this.material.onBeforeCompile = shader => {
      const anchor = '#include <project_vertex>';
      if (!shader.vertexShader.includes(anchor)) throw new Error('Contour : point d’insertion du shader introuvable (version de Three.js ?).');
      shader.uniforms.agiOutlinePixel = this.pixel;
      shader.uniforms.agiOutlineLeast = this.least;
      // The vertex moves on screen only: a nearer object still hides the line. Its depth is that
      // of a point ${OUTLINE_NEARER * 100} % nearer on the same sight line, about one pixel of the picture at any
      // distance: a piece of furniture against a wall or on the floor has a face in the very plane
      // of that wall, and its line would lose the depth test there at random.
      shader.vertexShader = `attribute vec3 ${OUTLINE_NORMAL};\nuniform vec2 agiOutlinePixel;\nuniform float agiOutlineLeast;\n${INK_GLSL}\n${shader.vertexShader.replace(anchor, `${anchor}
        vec3 agiOutlineView = normalMatrix * ${OUTLINE_NORMAL};
        float agiOutlineScale = max(agiInkScale(gl_Position.w), agiOutlineLeast);
        gl_Position.xy += agiOutlineView.xy / max(length(agiOutlineView.xy), 0.2) * agiOutlinePixel * agiOutlineScale * gl_Position.w;
        vec4 agiOutlineNearer = projectionMatrix * vec4(mvPosition.xyz * ${(1 - OUTLINE_NEARER).toFixed(4)}, 1.0);
        gl_Position.z = agiOutlineNearer.z / agiOutlineNearer.w * gl_Position.w;`)}`;
    };
    this.material.customProgramCacheKey = () => 'agi-outline';
  }

  /** `width`, `height`: size of the picture in CSS pixels; `bufferHeight`: lines actually drawn. */
  setViewport(width: number, height: number, bufferHeight: number) {
    if (width < 1 || height < 1) return;
    // At least one drawn pixel, whatever the render scale and the distance.
    const drawn = height / Math.max(1, bufferHeight);
    const line = Math.max(OUTLINE_WIDTH * height / 720, drawn);
    this.pixel.value.set(2 * line / width, 2 * line / height);
    this.least.value = drawn / line;
    // The foot line (rendering/ink-feet.ts) counts in drawn pixels.
    inkWidth.value = line / drawn;
  }

  /** Geometries built here (one hull for several meshes), by the geometries they come from. */
  private readonly unions = new Map<string, BufferGeometry>();
  /** The one hull of the merged static decor. */
  private decorHull: Mesh | undefined;

  /**
   * A hull drawn with `geometry` under `owner`, for the meshes that wear the object's materials:
   * it is drawn only while all of them take ink.
   */
  private attach(owner: Object3D, geometry: BufferGeometry, wearers: readonly Mesh[]) {
    const hull = new Mesh(geometry, this.material);
    const [first] = wearers;
    hull.userData[HULL] = true;
    hull.matrixAutoUpdate = false;
    hull.layers.mask = first!.layers.mask;
    // After the opaque objects: the depth test then rejects all of the hull but the line.
    hull.renderOrder = 1;
    hull.raycast = ignore;
    // The view sets shadow roles by walking its objects: a hull never casts one.
    Object.defineProperty(hull, 'castShadow', { get: () => false, set: ignore });
    // An object that fades out (animated opacity) would show the black inside of its hull: the
    // hull follows the materials its object wears at the time of the picture.
    Object.defineProperty(hull, 'visible', {
      get: wearers.length === 1 ? () => inked(first!.material) : () => wearers.every(mesh => inked(mesh.material)),
      set: ignore,
    });
    owner.add(hull);
    this.hulls++;
    return hull;
  }

  private visit(node: Object3D) {
    if (node.userData[HULL] || node.userData[NO_OUTLINE]) return;
    if (node.userData[OUTLINE_WHOLE]) {
      if (hasHull(node)) return;
      const wearers = node.children.filter((child): child is Mesh => takesInk(child) && unmoved(child) && !child.userData[NO_OUTLINE]);
      if (wearers.length > 1) {
        const key = wearers.map(mesh => mesh.geometry.uuid).join('|');
        let geometry = this.unions.get(key);
        if (!geometry) this.unions.set(key, geometry = unionHull(wearers));
        this.attach(node, geometry, wearers);
        return;
      }
    }
    if (takesInk(node) && !hasHull(node)) {
      const geometry = node.geometry;
      if (!geometry.getAttribute(OUTLINE_NORMAL)) geometry.setAttribute(OUTLINE_NORMAL, outlineNormals(geometry));
      this.attach(node, geometry, [node]);
    }
    // A copy: the hull just added must not be walked.
    for (const child of [...node.children]) this.visit(child);
  }

  /** Gives a hull to every lit, opaque mesh under `root` that has none yet. */
  add(root: Object3D) {
    const started = performance.now();
    this.visit(root);
    this.ms += performance.now() - started;
  }

  /**
   * The merged static decor: one hull, one draw call, for all its batches that take ink (the
   * batches of the room shell are marked `NO_OUTLINE`). Replaces the hull of the previous decor.
   */
  decor(parent: Object3D, batches: readonly Mesh[]) {
    const started = performance.now();
    if (this.decorHull) {
      this.decorHull.removeFromParent();
      this.decorHull.geometry.dispose();
      this.decorHull = undefined;
      this.hulls--;
    }
    const wearers = batches.filter(mesh => !mesh.userData[NO_OUTLINE] && takesInk(mesh));
    if (wearers.length) this.decorHull = this.attach(parent, unionHull(wearers, true), wearers);
    this.ms += performance.now() - started;
    return this.decorHull;
  }

  /**
   * Runs `work` with the hulls of `object` taken off. Compiling a mesh under another set of
   * lights (shader warm-up) walks its children: the hull's unlit material would be linked again
   * for each set, programs with the same source that no picture uses.
   */
  without<T>(object: Object3D, work: () => T): T {
    const children = object.children;
    const kept = children.filter(child => !child.userData[HULL]);
    if (kept.length === children.length) return work();
    object.children = kept;
    try {
      return work();
    } finally {
      object.children = children;
    }
  }

  dispose() {
    this.decorHull?.geometry.dispose();
    for (const geometry of this.unions.values()) geometry.dispose();
    this.unions.clear();
    this.material.dispose();
  }
}
