import { AlwaysStencilFunc, BackSide, BufferAttribute, BufferGeometry, KeepStencilOp, Matrix4, MeshBasicMaterial, Mesh, NotEqualStencilFunc, Object3D, ReplaceStencilOp, SkinnedMesh, Vector2, Vector3, type Material } from 'three';
import { outlinable, outlined as outlinedEntity } from '../content/mesh-config';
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
 * attribute of 3 bytes per vertex computed once per geometry.
 *
 * One line around each object or assembly, none inside (lot RENDU-1, greg 2026-12-16): every
 * outlined object draws its pixels with its assembly's number in the stencil buffer (no pass, no
 * draw call: a state of the draws it makes anyway), and its hull is drawn only where the number
 * differs. The hull of a part never falls on its own object or on another part of the same
 * assembly (the boxes of a stack, the head of R-01 on its body, a paper on its table), nor on its
 * own faces seen edge on, where it fought for the depth test; it still falls on the shell, on
 * other objects and on the background.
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
 * Whether the visual of an entity is outlined: an object that can be (`outlinable`, content/mesh-config.ts), unless
 * its author took the outline away (`mesh.outline: false`, lot GR-6): a piece of a puzzle meant to
 * blend into the decor, a prop that must not stand out.
 */
export { outlinable, outlinedEntity };

/**
 * Whether the foot of an entity takes ink (rendering/ink-feet.ts): every outlined object, walls
 * and the pillars of the plan; not an object lying on a side (its base is not its bottom), nor
 * one whose author took the outline away (lot GR-6).
 */
export const inkedFoot = (entity: Pick<Entity, 'structure' | 'mechanism' | 'model' | 'importedModel' | 'shape' | 'size' | 'tilt' | 'mesh'> & { readonly form?: unknown }) =>
  !entity.tilt && entity.mesh?.outline !== false && (entity.structure === 'wall' || entity.structure === 'pillar' || outlinedEntity(entity));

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
/** A child of an OUTLINE_WHOLE node that moves on its own (a turning handle): left out of the union, it wears its own hull. */
export const OUTLINE_APART = 'agirOutlineApart';
/** A jointed model drawn as one mesh (joined-model.ts): its hull follows the same bones. */
export const OUTLINE_JOINED = 'agirOutlineJoined';
/** A mesh inside the outline of another (the eyes on the head of R-01): it writes the number of its assembly, and has no hull. */
export const OUTLINE_MARKED = 'agirOutlineMarked';
/** The dark shell that draws an object's line: not a part of the object. */
export const OUTLINE_HULL = 'agirOutlineHull';
/** Number of the assembly a mesh belongs to, written in the stencil buffer by its draws (1-255). */
const INK_ID = 'agirInkId';
const OBJECT3D_HOOK = Object3D.prototype.onBeforeRender;

/** Before each draw of a marked mesh: its pixels take its assembly's number (materials are shared: the number is set per draw). */
function markInk(this: Object3D, ...args: Parameters<Object3D['onBeforeRender']>) {
  const material = args[4] as Material;
  material.stencilWrite = true;
  material.stencilRef = this.userData[INK_ID] as number;
  material.stencilFunc = AlwaysStencilFunc;
  material.stencilZPass = ReplaceStencilOp;
}
/** After it: the material, shared with what is not marked, writes nothing in the stencil buffer. */
function unmarkInk(this: Object3D, ...args: Parameters<Object3D['onAfterRender']>) {
  (args[4] as Material).stencilWrite = false;
}
/** Before each draw of a hull: drawn where the stencil does not hold its own assembly's number. */
function hullInk(this: Object3D, ...args: Parameters<Object3D['onBeforeRender']>) {
  (args[4] as Material).stencilRef = this.userData[INK_ID] as number;
}
const opaque = (material: Material | Material[]) => Array.isArray(material) ? material.every(one => !one.transparent) : !material.transparent;
const ignore = () => undefined;
const takesInk = (node: Object3D): node is Mesh => {
  const mesh = node as Mesh;
  if (!mesh.isMesh || mesh.userData[OUTLINE_HULL]) return false;
  if ((mesh as { isInstancedMesh?: boolean }).isInstancedMesh || ((mesh as { isSkinnedMesh?: boolean }).isSkinnedMesh && !mesh.userData[OUTLINE_JOINED])) return false;
  return Boolean(mesh.geometry?.getAttribute('position')) && inked(mesh.material);
};
const hasHull = (node: Object3D) => node.children.some(child => child.userData[OUTLINE_HULL]);
const unmoved = (node: Object3D) => node.position.lengthSq() === 0 && node.quaternion.w === 1 && node.scale.x === 1 && node.scale.y === 1 && node.scale.z === 1;

/**
 * One hull geometry for several meshes: their positions (in the frame of their parent when
 * `placed`, as they are otherwise) and the smoothed normals of the whole, so that two parts of
 * one object, or two materials of one box, weld into a closed hull.
 */
export function unionHull(meshes: readonly Mesh[], placed = false, frames?: readonly Matrix4[]) {
  let vertices = 0, corners = 0;
  for (const { geometry } of meshes) {
    vertices += geometry.getAttribute('position').count;
    corners += geometry.getIndex()?.count ?? geometry.getAttribute('position').count;
  }
  const positions = new Float32Array(vertices * 3);
  const index = vertices > 65_535 ? new Uint32Array(corners) : new Uint16Array(corners);
  const point = new Vector3();
  let vertex = 0, corner = 0;
  meshes.forEach((mesh, k) => {
    const position = mesh.geometry.getAttribute('position');
    const own = mesh.geometry.getIndex();
    if (placed && !frames) mesh.updateMatrix();
    const frame = frames?.[k] ?? (placed ? mesh.matrix : undefined);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      if (frame) point.applyMatrix4(frame);
      positions[(vertex + i) * 3] = point.x; positions[(vertex + i) * 3 + 1] = point.y; positions[(vertex + i) * 3 + 2] = point.z;
    }
    const count = own?.count ?? position.count;
    for (let i = 0; i < count; i++) index[corner + i] = vertex + (own ? own.getX(i) : i);
    vertex += position.count;
    corner += count;
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(new BufferAttribute(index, 1));
  geometry.setAttribute(OUTLINE_NORMAL, outlineNormals(geometry));
  return geometry;
}

/**
 * The outline of one view: one material for every hull, and its twin for the hulls that follow a
 * skeleton. Three.js keeps one program per material: a material worn by a skinned mesh and by a
 * plain one changes program at each passage from one to the other, twice an image at least (lot
 * OPTIM-IMAGE). The twin compiles nothing more: the two programs existed already.
 */
export class Outlines {
  private readonly pixel = { value: new Vector2() };
  /** Least share of the full width: one drawn pixel. */
  private readonly least = { value: 0.2 };
  readonly material = this.ink('outline');
  /** For the hulls of the joined models (R-01, the articulated machines). Shown and hidden with `material`. */
  readonly joined = this.ink('outline-joined');
  /** Hulls added so far, and the time spent preparing them, smoothed normals included (diagnostics). */
  hulls = 0;
  ms = 0;

  constructor() {
    // One switch for both (the view sets `material.visible`, lot of the comic look).
    const { material } = this;
    Object.defineProperty(this.joined, 'visible', { get: () => material.visible, set: (on: boolean) => { material.visible = on; } });
  }

  private ink(name: string) {
    const material = new MeshBasicMaterial({ color: OUTLINE_COLOR, side: BackSide });
    material.name = name;
    // The hull is drawn where the stencil differs from its assembly's number (set per draw), and writes none.
    material.stencilWrite = true;
    material.stencilFunc = NotEqualStencilFunc;
    material.stencilWriteMask = 0;
    material.stencilFail = KeepStencilOp;
    material.stencilZFail = KeepStencilOp;
    material.stencilZPass = KeepStencilOp;
    material.onBeforeCompile = shader => {
      const anchor = '#include <project_vertex>';
      if (!shader.vertexShader.includes(anchor)) throw new Error('Contour : point d’insertion du shader introuvable (version de Three.js ?).');
      shader.uniforms.agiOutlinePixel = this.pixel;
      shader.uniforms.agiOutlineLeast = this.least;
      // The vertex moves on screen only: a nearer object still hides the line. Its depth is that
      // of a point ${OUTLINE_NEARER * 100} % nearer on the same sight line, about one pixel of the picture at any
      // distance: a piece of furniture against a wall or on the floor has a face in the very plane
      // of that wall, and its line would lose the depth test there at random.
      shader.vertexShader = `attribute vec3 ${OUTLINE_NORMAL};\nuniform vec2 agiOutlinePixel;\nuniform float agiOutlineLeast;\n${INK_GLSL}\n${shader.vertexShader.replace(anchor, `${anchor}
        vec3 agiOutlineView = ${OUTLINE_NORMAL};
        #ifdef USE_SKINNING
          agiOutlineView = mat3(skinMatrix) * agiOutlineView;
        #endif
        agiOutlineView = normalMatrix * agiOutlineView;
        float agiOutlineScale = max(agiInkScale(gl_Position.w), agiOutlineLeast);
        gl_Position.xy += agiOutlineView.xy / max(length(agiOutlineView.xy), 0.2) * agiOutlinePixel * agiOutlineScale * gl_Position.w;
        vec4 agiOutlineNearer = projectionMatrix * vec4(mvPosition.xyz * ${(1 - OUTLINE_NEARER).toFixed(4)}, 1.0);
        gl_Position.z = agiOutlineNearer.z / agiOutlineNearer.w * gl_Position.w;`)}`;
    };
    material.customProgramCacheKey = () => 'agi-outline';
    return material;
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
  /** The hulls of the merged static decor, one per assembly. */
  private decorHulls: Mesh[] = [];

  /**
   * A hull drawn with `geometry` under `owner`, for the meshes that wear the object's materials:
   * it is drawn only while all of them take ink.
   */
  private attach(owner: Object3D, geometry: BufferGeometry, wearers: readonly Mesh[], id: number) {
    const [first] = wearers;
    let hull: Mesh;
    if (first!.userData[OUTLINE_JOINED]) {
      const { skeleton, bindMatrix, boundingSphere } = first as SkinnedMesh;
      const skinned = new SkinnedMesh(geometry, this.joined);
      skinned.bind(skeleton, bindMatrix);
      skinned.boundingSphere = boundingSphere;
      hull = skinned;
    } else hull = new Mesh(geometry, this.material);
    hull.userData[OUTLINE_HULL] = true;
    hull.userData[INK_ID] = id;
    hull.onBeforeRender = hullInk;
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

  /** Assembly numbers by key, given in turn (a key seen again keeps its number: an edited object, the robot's parts). */
  private readonly ids = new Map<string, number>();
  private lastId = 0;

  private idOf(key: string) {
    let id = this.ids.get(key);
    if (id === undefined) {
      // 255 numbers: past them, a number comes back for an assembly far down the list.
      this.lastId = this.lastId % 255 + 1;
      this.ids.set(key, id = this.lastId);
    }
    return id;
  }

  /** Every opaque mesh under `root` (hulls and what takes no outline aside) writes `id` in the stencil when drawn. */
  private mark(root: Object3D, id: number) {
    const walk = (node: Object3D) => {
      if (node.userData[OUTLINE_HULL] || node.userData[NO_OUTLINE]) return;
      const mesh = node as Mesh;
      if (mesh.isMesh && opaque(mesh.material)) {
        // A hook of its own (none in the game today) keeps running before the mark.
        const own = mesh.onBeforeRender;
        if (own !== OBJECT3D_HOOK && own !== markInk) {
          mesh.onBeforeRender = function (this: Object3D, ...args) { own.apply(this, args); markInk.apply(this, args); };
        } else mesh.onBeforeRender = markInk;
        mesh.onAfterRender = unmarkInk;
        mesh.userData[INK_ID] = id;
      }
      for (const child of node.children) walk(child);
    };
    walk(root);
  }

  private visit(node: Object3D, id: number) {
    if (node.userData[OUTLINE_HULL] || node.userData[NO_OUTLINE]) return;
    if (node.userData[OUTLINE_WHOLE]) {
      if (hasHull(node)) return;
      const wearers = node.children.filter((child): child is Mesh => takesInk(child) && unmoved(child) && !child.userData[NO_OUTLINE] && !child.userData[OUTLINE_APART]);
      if (wearers.length > 1) {
        const key = wearers.map(mesh => mesh.geometry.uuid).join('|');
        let geometry = this.unions.get(key);
        if (!geometry) this.unions.set(key, geometry = unionHull(wearers));
        this.attach(node, geometry, wearers, id);
        for (const child of node.children) if (child.userData[OUTLINE_APART]) this.visit(child, id);
        return;
      }
    }
    if (takesInk(node) && !hasHull(node) && !node.userData[OUTLINE_MARKED]) {
      const geometry = node.geometry;
      if (!geometry.getAttribute(OUTLINE_NORMAL)) geometry.setAttribute(OUTLINE_NORMAL, outlineNormals(geometry));
      this.attach(node, geometry, [node], id);
    }
    // A copy: the hull just added must not be walked.
    for (const child of [...node.children]) this.visit(child, id);
  }

  /** Hulls of posed objects (their parts move against each other), with the meshes they wrap. */
  private readonly posedHulls = new Map<Object3D, { hull: Mesh; wearers: Mesh[] }>();

  private poseGeometry(root: Object3D, wearers: readonly Mesh[]) {
    root.updateMatrixWorld(true);
    const inverse = new Matrix4().copy(root.matrixWorld).invert();
    return unionHull(wearers, true, wearers.map(mesh => new Matrix4().multiplyMatrices(inverse, mesh.matrixWorld)));
  }

  /**
   * One hull for all the parts of an object that move against each other (the capsule: shell,
   * lid, front), in its current pose: one draw call instead of one per part (lot RENDU-1). The
   * hull is built again by {@link repose} when the pose changes (an opening, a second or two).
   */
  posed(root: Object3D, key = root.name || root.uuid) {
    if (this.posedHulls.has(root)) return;
    const started = performance.now();
    const id = this.idOf(key);
    this.mark(root, id);
    const wearers: Mesh[] = [];
    root.traverse(node => {
      if (node.userData[NO_OUTLINE] || node.parent?.userData[NO_OUTLINE]) return;
      if (takesInk(node)) wearers.push(node);
    });
    if (wearers.length) this.posedHulls.set(root, { hull: this.attach(root, this.poseGeometry(root, wearers), wearers, id), wearers });
    this.ms += performance.now() - started;
  }

  /** The posed hull of `root` follows its parts again. */
  repose(root: Object3D) {
    const posed = this.posedHulls.get(root);
    if (!posed) return;
    const old = posed.hull.geometry;
    posed.hull.geometry = this.poseGeometry(root, posed.wearers);
    old.dispose();
  }

  /**
   * Counts out the hulls under `root`, an object leaving the scene (the diagnostic `data-outline`).
   * `alone`: its geometry was its own (a components table, CIRCUIT-3), and so was its hull's.
   */
  forget(root: Object3D, alone = false) {
    root.traverse(node => {
      if (!node.userData[OUTLINE_HULL]) return;
      this.hulls--;
      if (alone) for (const [key, geometry] of this.unions) if (geometry === (node as Mesh).geometry) { geometry.dispose(); this.unions.delete(key); }
    });
    for (const [object, posed] of this.posedHulls) {
      let inside = false;
      for (let node: Object3D | null = object; node && !inside; node = node.parent) inside = node === root;
      if (inside) {
        posed.hull.geometry.dispose();
        this.posedHulls.delete(object);
      }
    }
  }

  /**
   * Gives a hull to every lit, opaque mesh under `root` that has none yet. `key`: its assembly
   * (lot RENDU-1): objects of one key share one line around them all, none between them.
   */
  add(root: Object3D, key = root.name || root.uuid) {
    const started = performance.now();
    const id = this.idOf(key);
    this.mark(root, id);
    this.visit(root, id);
    this.ms += performance.now() - started;
  }

  /**
   * The merged static decor: per assembly (lot RENDU-1), the batches of its outlined props and one
   * hull, one draw call, for those that take ink (the batches of the room shell are marked
   * `NO_OUTLINE` and stay out). Replaces the hulls of the previous decor.
   */
  decor(parent: Object3D, groups: readonly { readonly key: string; readonly batches: readonly Mesh[]; readonly parent?: Object3D | undefined }[]) {
    const started = performance.now();
    for (const hull of this.decorHulls) {
      hull.removeFromParent();
      hull.geometry.dispose();
      this.hulls--;
    }
    this.decorHulls = [];
    for (const { key, batches, parent: own } of groups) {
      const wearers = batches.filter(mesh => !mesh.userData[NO_OUTLINE] && takesInk(mesh));
      if (!wearers.length) continue;
      const id = this.idOf(key);
      for (const mesh of wearers) this.mark(mesh, id);
      this.decorHulls.push(this.attach(own ?? parent, unionHull(wearers, true), wearers, id));
    }
    this.ms += performance.now() - started;
    return this.decorHulls;
  }

  /**
   * The walls and floors write « nobody » (0) in the stencil: a prop of the next room, drawn before the wall that hides
   * it, would leave its number there, and a prop of the same class in front of that wall would lose a bit of its line.
   * Not what lies on a surface (transparent, or brought nearer): under it, the number of its object stays.
   */
  shell(meshes: readonly Mesh[]) {
    for (const mesh of meshes) {
      const { material } = mesh;
      if (Array.isArray(material) || material.transparent || material.polygonOffset || !material.depthWrite || mesh.onBeforeRender !== OBJECT3D_HOOK) continue;
      mesh.userData[INK_ID] = 0;
      mesh.onBeforeRender = markInk;
      mesh.onAfterRender = unmarkInk;
    }
  }

  /**
   * Runs `work` with the hulls of `object` taken off. Compiling a mesh under another set of
   * lights (shader warm-up) walks its children: the hull's unlit material would be linked again
   * for each set, programs with the same source that no picture uses.
   */
  without<T>(object: Object3D, work: () => T): T {
    const children = object.children;
    const kept = children.filter(child => !child.userData[OUTLINE_HULL]);
    if (kept.length === children.length) return work();
    object.children = kept;
    try {
      return work();
    } finally {
      object.children = children;
    }
  }

  dispose() {
    for (const hull of this.decorHulls) hull.geometry.dispose();
    for (const { hull } of this.posedHulls.values()) hull.geometry.dispose();
    this.posedHulls.clear();
    for (const geometry of this.unions.values()) geometry.dispose();
    this.unions.clear();
    this.material.dispose();
    this.joined.dispose();
  }
}
