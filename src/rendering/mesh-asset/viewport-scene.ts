import { GrainTextures } from '../material-grain';
import {
  AmbientLight, Box3, Box3Helper, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, EdgesGeometry, FrontSide, GridHelper, Group, HemisphereLight,
  LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshNormalMaterial, NearestFilter, OrthographicCamera,
  PerspectiveCamera, Points, PointsMaterial, Raycaster, RepeatWrapping, Scene, Vector2, Vector3, type Material, type Object3D, type WebGLRenderer,
} from 'three';
import { edgeFaces, edgeEnds, shownMesh, type EditableMesh } from '../../geometry/mesh';
import { triangulateFace } from '../../geometry/triangulate';
import { hiddenInTree, meshOf, worldMatrix, type AssetResolver, type MeshAsset } from '../../content/mesh-asset';
import { compileFor, geometryOf, materialFor, mergedAssetObject, type PictureMaps } from './three-asset';
import { TransformGizmo } from '../transform-gizmo';
import { EditorPivot } from '../editor-pivot';

/**
 * The 3D scene of the Meshs atelier (docs/53 § 11). It owns its geometries and materials; it
 * draws with a renderer it is lent (the Studio's own, never a second WebGL context) and only when
 * asked. Geometry is rebuilt per node, only when that node's mesh object changes (meshes are
 * immutable: a moved node keeps its buffers).
 */
/** « Jeu » (solid: the game's colours and materials), « Filaire », « Damier UV », « Normales ». */
export type DisplayMode = 'solid' | 'wire' | 'checker' | 'normals';
export type ViewPreset = 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom' | 'three-quarter';

export interface SelectionView {
  readonly nodes: ReadonlySet<string>;
  readonly active?: string;
  readonly faces: ReadonlySet<number>;
  readonly vertices: ReadonlySet<number>;
  /** Chosen edges (`edgeKey`) of the active mesh (edge mode). */
  readonly edges?: ReadonlySet<number>;
  /** Seams of the active mesh (« UV (option) »), drawn in red. */
  readonly seams?: ReadonlySet<number>;
  /** Show the vertices of the active mesh (vertex mode). */
  readonly showVertices: boolean;
  /** Show the topology edges of the active mesh (modelling). */
  readonly showEdges: boolean;
  /** World matrices of a pose (the « Essayer » of moving parts); nodes not named stay at rest. */
  readonly pose?: ReadonlyMap<string, number[]>;
  /** Moving parts to mark (Configuration): their pivot and axis, in the node's world frame. */
  readonly pivots?: readonly PivotView[];
  /**
   * Faces hidden in the view (« Cacher », docs/53 § 5.4 bis), per node: neither drawn nor picked;
   * a new set (not the same one changed) redraws the node.
   */
  readonly hiddenFaces?: ReadonlyMap<string, ReadonlySet<number>>;
  /** Leaves the collision boxes out of the view (every work but Collisions), except a chosen one. */
  readonly boxesAway?: boolean;
}


export interface PivotView {
  readonly node: string;
  readonly axis: 'x' | 'y' | 'z';
  readonly kind: 'turn' | 'slide';
  /** The high end: degrees (turn) or metres (slide). */
  readonly travel: number;
  readonly active: boolean;
  /**
   * Liaisons (lot AR-4, docs/105): the part's id, its low end, where it stands now (degrees or
   * metres, 0 = the modelled pose), the node's world matrix at that 0 (its carrier posed) and the
   * radius of its circle. With them, a turn draws its arc from min to max and a slide its segment,
   * each with a handle that the view's pointer drags.
   */
  readonly id?: string;
  readonly min?: number;
  readonly amount?: number;
  readonly frame?: readonly number[];
  readonly radius?: number;
  /**
   * The centre of what the part carries, in the node's own space (lot AR-5): a turn starts its
   * arc in line with it (the handle sits toward the piece), a slide puts its rail through it.
   */
  readonly centre?: readonly number[];
}

/** A joint drawn in the view (lot AR-4): what the pointer can grab and drag. */
export interface JointGizmo {
  readonly id: string;
  readonly kind: 'turn' | 'slide';
  readonly origin: Vector3;
  readonly axis: Vector3;
  /** Turn: the direction of angle 0 (unit, across the axis). */
  readonly ref: Vector3;
  readonly radius: number;
  readonly min: number;
  readonly max: number;
  readonly amount: number;
}

/** Where a joint puts its handle for an amount (degrees or metres). */
export function jointPoint(joint: JointGizmo, amount: number): Vector3 {
  if (joint.kind === 'slide') return joint.origin.clone().addScaledVector(joint.axis, amount);
  return joint.ref.clone().applyAxisAngle(joint.axis, (amount * Math.PI) / 180).multiplyScalar(joint.radius).add(joint.origin);
}

/** The colour of « Manipulable » (light language): what a pivot marks moves. */
const PIVOT = 0xffb84d;

interface NodeEntry {
  object: Mesh;
  mesh?: EditableMesh;
  ref?: string;
  /** A collision box of the asset (drawn see-through with its edges, never in the game). */
  collider?: boolean;
  faceOfTriangle?: Int32Array;
  /** The hidden faces this entry was built without. */
  hidden?: ReadonlySet<number>;
  /** A referenced asset's own materials, given back when another display is left. */
  own?: Material[];
  /** « Filaire »: the edges of the element, made the first time they are shown. */
  wire?: LineSegments;
  /** « Damier UV »: it has no UVs, the squares lie on ones the view made up (`guessUv`). */
  guessed?: boolean;
  dispose(): void;
}

const SELECT = new Color('#ffb648');
const SEAM = new Color('#ff3b30');
const VERTEX = new Color('#d8e6ee');
/** How much of the surfaces stays in « Filaire » (enough to read the shape) and in « Rayons X ». */
const WIRE_OPACITY = 0.08;
const XRAY_OPACITY = 0.35;

/** Makes a material see-through, or (undefined) gives it back what it was made with. */
function seeThrough(material: Material, opacity: number | undefined) {
  const made = (material.userData.agirMade ??= { transparent: material.transparent, opacity: material.opacity, depthWrite: material.depthWrite }) as Pick<Material, 'transparent' | 'opacity' | 'depthWrite'>;
  const transparent = opacity === undefined ? made.transparent : true;
  if (transparent !== material.transparent) material.needsUpdate = true;
  material.transparent = transparent;
  material.opacity = opacity === undefined ? made.opacity : Math.min(made.opacity, opacity);
  material.depthWrite = opacity === undefined ? made.depthWrite : false;
}

/** UVs the view makes up for a geometry without any: a box projection, one repetition per metre. */
function guessUv(geometry: BufferGeometry) {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))];
    uv[i * 2] = x > y && x > z ? position.getZ(i) : position.getX(i);
    uv[i * 2 + 1] = y >= x && y >= z ? position.getZ(i) : position.getY(i);
  }
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
}

/** Every edge of a mesh, as pairs of points (its faces' outlines, never their triangles). */
function edgeGeometry(mesh: EditableMesh) {
  const positions: number[] = [];
  for (const key of edgeFaces(mesh).keys()) {
    for (const v of edgeEnds(key)) positions.push(mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  return geometry;
}

/** Thin square rods along segments: a line is one pixel wide whatever is asked, a seam must stand out. */
function rodGeometry(segments: readonly number[]) {
  const box = new Box3().setFromArray(segments);
  const half = Math.max(box.getSize(new Vector3()).length(), 1e-3) * 0.003;
  const positions: number[] = [];
  const index: number[] = [];
  const [from, to, along, side, up] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < segments.length; i += 6) {
    from.fromArray(segments, i);
    to.fromArray(segments, i + 3);
    along.subVectors(to, from).normalize();
    side.set(Math.abs(along.y) < 0.9 ? 0 : 1, Math.abs(along.y) < 0.9 ? 1 : 0, 0).cross(along).normalize().multiplyScalar(half);
    up.crossVectors(along, side);
    const base = positions.length / 3;
    for (const end of [from, to]) for (const [s, u] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
      positions.push(end.x + side.x * s + up.x * u, end.y + side.y * s + up.y * u, end.z + side.z * s + up.z * u);
    }
    for (let k = 0; k < 4; k++) {
      const [a, b] = [base + k, base + (k + 1) % 4];
      index.push(a, b, b + 4, a, b + 4, a + 4);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(index);
  return geometry;
}

function checkerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d')!;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    context.fillStyle = (x + y) % 2 ? '#3d4e5a' : '#d9e2e7';
    context.fillRect(x * 8, y * 8, 8, 8);
  }
  context.fillStyle = '#c0392b';
  context.fillRect(0, 0, 8, 8);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = NearestFilter;
  return texture;
}

export class AssetViewportScene {
  readonly scene = new Scene();
  readonly perspective = new PerspectiveCamera(40, 1, 0.01, 200);
  readonly ortho = new OrthographicCamera(-1, 1, 1, -1, -100, 200);
  orthographic = false;
  /** Orbit around `target`: yaw (rad), pitch (rad), distance (m). */
  readonly target = new Vector3();
  yaw = 0.7;
  pitch = 0.5;
  distance = 2.2;
  /** Aspect of the last image drawn: what the pointer aims through until the next one. */
  private aspect = 1;
  /** The orbit the camera was last placed for (nothing is recomputed while it stands). */
  private readonly placed = { yaw: NaN, pitch: NaN, distance: NaN, x: NaN, y: NaN, z: NaN, aspect: NaN, orthographic: false };
  private readonly root = new Group();
  private readonly overlays = new Group();
  readonly grid = new GridHelper(4, 40, 0x51626e, 0x2a3640);
  private readonly nodes = new Map<string, NodeEntry>();
  private materials: Material[] = [];
  private readonly grains = new GrainTextures();
  private materialSource: MeshAsset['materials'] | undefined;
  private display: DisplayMode = 'solid';
  /** « Rayons X »: surfaces see-through, so that what is behind can be seen and chosen. */
  private xray = false;
  /** « Isoler »: only these nodes are drawn (view only; the asset is unchanged). */
  private isolated: ReadonlySet<string> | undefined;
  private collidersOnly = false;
  private checker?: CanvasTexture;
  /** « Damier UV » on referenced assets (their own materials are kept aside). */
  private checkerMaterial?: MeshLambertMaterial;
  /** The same squares in amber: the element has no UVs yet, they only show its scale. */
  private guessedMaterial?: MeshLambertMaterial;
  private readonly wireMaterial = new LineBasicMaterial({ color: 0x8fb4c6 });
  private readonly normalMaterial = new MeshNormalMaterial();
  /** Collision boxes: see-through cyan, their edges drawn, whatever the display mode. */
  private readonly colliderMaterial = new MeshBasicMaterial({ color: 0x46c8f0, transparent: true, opacity: 0.16, depthWrite: false, side: DoubleSide });
  private readonly colliderEdges = new LineBasicMaterial({ color: 0x46c8f0, transparent: true, opacity: 0.9 });
  private readonly owned: { dispose(): void }[] = [];
  private readonly boxes: Box3Helper[] = [];
  private readonly raycaster = new Raycaster();
  private asset: MeshAsset | undefined;
  /** Panels' pictures (lot MR-6), drawn by the Lab at the game's size. */
  private pictures: PictureMaps | undefined;
  /** What the last frame cost (renderer counters, measured). */
  measured = { calls: 0, triangles: 0, frames: 0 };
  /** Move arrows, rotation rings or scale handles on the selection (the rooms' gizmo). */
  readonly gizmo = new TransformGizmo(10);
  /** The point the camera turns around, shown while the camera moves (the rooms' pivot). */
  private readonly pivot = new EditorPivot();
  /** The edge under a resting pointer (edge mode): one line, its two points rewritten in place. */
  private readonly hovered = new LineSegments(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(6), 3)), new LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.9 }));

  constructor() {
    this.hovered.visible = false;
    this.hovered.renderOrder = 4;
    this.hovered.frustumCulled = false;
    this.scene.background = new Color('#101d27');
    const sun = new DirectionalLight(0xffffff, 2.2);
    sun.position.set(3, 6, 4);
    this.scene.add(new HemisphereLight(0xe8f8ff, 0x445260, 1.2), new AmbientLight(0xffffff, 0.5), sun, this.grid, this.root, this.overlays, this.gizmo.group, this.pivot.group, this.hovered);
    this.owned.push(this.grains, this.grid, this.normalMaterial, this.gizmo, this.pivot, this.hovered.geometry, this.hovered.material, this.colliderMaterial, this.colliderEdges, this.wireMaterial);
  }

  /**
   * The view's camera, placed where the orbit stands now, not where the last image left it: a
   * click that follows a change of view before its image is drawn aims through the new view.
   */
  get camera() {
    return this.placeCamera(this.aspect);
  }

  private buildMaterials(asset: MeshAsset) {
    for (const material of this.materials) if (material !== this.normalMaterial) material.dispose();
    this.materials = asset.materials.map(material => {
      switch (this.display) {
        // Lit, so that the shape reads under the squares.
        case 'checker': return new MeshLambertMaterial({ map: this.checker ??= checkerTexture(), side: material.doubleSided ? DoubleSide : FrontSide });
        case 'normals': return this.normalMaterial;
        default: return materialFor(material, material.picture ? this.pictures?.(material) : undefined, this.grains);
      }
    });
    this.materialSource = asset.materials;
    for (const material of new Set([...this.materials, this.normalMaterial])) seeThrough(material, this.throughOpacity);
    for (const entry of this.nodes.values()) this.dress(entry);
  }

  /** How see-through the surfaces are drawn (undefined: as they were made). */
  private get throughOpacity() {
    return this.display === 'wire' ? WIRE_OPACITY : this.xray ? XRAY_OPACITY : undefined;
  }

  /** Gives an element the display chosen: its materials, and its edges in « Filaire ». */
  private dress(entry: NodeEntry) {
    if (entry.collider) return;
    if (!entry.ref) entry.object.material = this.materials;
    else if (entry.own) {
      if (this.display === 'normals') entry.object.material = this.normalMaterial;
      else if (this.display === 'checker') {
        entry.object.material = this.checkerMaterial ??= new MeshLambertMaterial({ map: this.checker ??= checkerTexture() });
        seeThrough(this.checkerMaterial, this.throughOpacity);
      } else {
        entry.object.material = entry.own;
        for (const material of entry.own) seeThrough(material, this.throughOpacity);
      }
    }
    const { geometry } = entry.object;
    if (this.display === 'checker' && (entry.guessed || !geometry.getAttribute('uv')) && geometry.getAttribute('normal')) {
      if (!entry.guessed) guessUv(geometry);
      entry.guessed = true;
      entry.object.material = this.guessedMaterial ??= new MeshLambertMaterial({ map: this.checker ??= checkerTexture(), color: 0xffb648 });
      seeThrough(this.guessedMaterial, this.throughOpacity);
    } else if (entry.guessed) {
      geometry.deleteAttribute('uv');
      entry.guessed = false;
    }
    if (this.display === 'wire' && !entry.wire) {
      entry.wire = new LineSegments(entry.mesh ? edgeGeometry(shownMesh(entry.mesh, entry.hidden)) : new EdgesGeometry(entry.object.geometry, 1), this.wireMaterial);
      entry.object.add(entry.wire);
    }
    if (entry.wire) entry.wire.visible = this.display === 'wire';
  }

  private dropEntry(id: string, entry: NodeEntry) {
    entry.wire?.geometry.dispose();
    entry.dispose();
    this.root.remove(entry.object);
    this.nodes.delete(id);
  }

  /**
   * The panels' pictures: `maps` gives a material's picture when drawn. `redraw`: a picture became
   * ready, materials and referenced assets are made again at the next `sync`.
   */
  setPictures(maps: PictureMaps | undefined, redraw = false) {
    this.pictures = maps;
    if (!redraw) return;
    this.materialSource = undefined;
    for (const [id, entry] of this.nodes) {
      if (entry.ref) this.dropEntry(id, entry);
    }
  }

  setXray(on: boolean) {
    if (on === this.xray) return;
    this.xray = on;
    if (this.asset) this.buildMaterials(this.asset);
  }

  get xrayOn() { return this.xray; }

  /** Draws the collision boxes alone (« Boîtes seules »). Takes effect at the next `sync`. */
  setCollidersOnly(on: boolean) {
    this.collidersOnly = on;
  }

  /** Draws only these nodes (undefined: all). Takes effect at the next `sync`. */
  setIsolated(ids: ReadonlySet<string> | undefined) {
    this.isolated = ids;
  }

  setDisplay(mode: DisplayMode) {
    if (mode === this.display) return;
    this.display = mode;
    if (this.asset) this.buildMaterials(this.asset);
  }

  get displayMode() { return this.display; }

  /** Updates the drawn asset: new, changed and removed nodes; transforms; selection overlays. */
  sync(asset: MeshAsset, selection: SelectionView, resolve?: AssetResolver) {
    this.asset = asset;
    if (asset.materials !== this.materialSource) this.buildMaterials(asset);
    const seen = new Set<string>();
    for (const node of asset.nodes) {
      if (node.kind !== 'mesh') continue;
      seen.add(node.id);
      const mesh = meshOf(asset, node);
      let entry = this.nodes.get(node.id);
      const ref = node.asset ? `${node.asset.id}@${node.asset.revision ?? ''}` : undefined;
      const collider = node.collider === true;
      const hidden = selection.hiddenFaces?.get(node.id);
      if (entry && (entry.mesh !== mesh || entry.ref !== ref || !!entry.collider !== collider || entry.hidden !== hidden)) {
        this.dropEntry(node.id, entry);
        entry = undefined;
      }
      if (!entry) {
        if (mesh && collider) {
          const { geometry, faceOfTriangle } = geometryOf(compileFor(mesh, asset.materials));
          const object = new Mesh(geometry, this.colliderMaterial);
          const edges = new EdgesGeometry(geometry, 1);
          object.add(new LineSegments(edges, this.colliderEdges));
          object.renderOrder = 2;
          entry = { object, mesh, faceOfTriangle, collider: true, dispose: () => { geometry.dispose(); edges.dispose(); } };
        } else if (mesh) {
          const { geometry, faceOfTriangle } = geometryOf(compileFor(shownMesh(mesh, hidden), asset.materials));
          const object = new Mesh(geometry, this.materials);
          entry = { object, mesh, faceOfTriangle, ...(hidden ? { hidden } : {}), dispose: () => geometry.dispose() };
        } else if (node.asset) {
          const other = resolve?.(node.asset.id, node.asset.revision);
          const merged = other ? mergedAssetObject(other, resolve, undefined, this.pictures, this.grains) : undefined;
          const object = merged ? merged.object : new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: 0xc0392b, wireframe: true }));
          entry = { object, ...(ref ? { ref } : {}), ...(merged ? { own: merged.object.material as Material[] } : {}), dispose: () => { if (merged) merged.dispose(); else { object.geometry.dispose(); (object.material as Material).dispose(); } } };
        } else continue;
        entry.object.userData.node = node.id;
        entry.object.matrixAutoUpdate = false;
        this.nodes.set(node.id, entry);
        this.root.add(entry.object);
        this.dress(entry);
      }
      entry.object.matrix.fromArray(selection.pose?.get(node.id) ?? worldMatrix(asset, node.id));
      entry.object.matrixWorldNeedsUpdate = true;
      entry.object.visible = !hiddenInTree(asset, node.id) && (!this.isolated || this.isolated.has(node.id)) && (!this.collidersOnly || collider)
        // Out of the way unless they are the work, or one was chosen in the tree.
        && (!collider || !selection.boxesAway || selection.nodes.has(node.id));
    }
    for (const [id, entry] of this.nodes) {
      if (!seen.has(id)) this.dropEntry(id, entry);
    }
    this.syncOverlays(asset, selection);
  }

  private clearOverlays() {
    for (const child of [...this.overlays.children]) {
      this.overlays.remove(child);
      const disposable = child as Object3D & { geometry?: BufferGeometry; material?: Material | Material[] };
      disposable.geometry?.dispose();
      if (disposable.material && !Array.isArray(disposable.material)) disposable.material.dispose();
    }
    for (const box of this.boxes) box.dispose();
    this.boxes.length = 0;
  }

  private syncOverlays(asset: MeshAsset, selection: SelectionView) {
    this.clearOverlays();
    this.joints = [];
    // Selected objects: their box.
    for (const id of selection.nodes) {
      const entry = this.nodes.get(id);
      if (!entry?.object.visible) continue;
      entry.object.updateMatrixWorld(true);
      const box = new Box3().setFromObject(entry.object);
      if (box.isEmpty()) continue;
      const helper = new Box3Helper(box, id === selection.active ? 0xffd166 : 0xb08a3a);
      this.boxes.push(helper);
      this.overlays.add(helper);
    }
    if (selection.pivots?.length) this.drawPivots(asset, selection);
    const node = selection.active ? asset.nodes.find(item => item.id === selection.active) : undefined;
    const whole = node ? meshOf(asset, node) : undefined;
    if (!node || !whole) return;
    // Hidden faces: neither their edges nor their own points are drawn.
    const mesh = shownMesh(whole, selection.hiddenFaces?.get(node.id));
    const matrix = new Matrix4().fromArray(selection.pose?.get(node.id) ?? worldMatrix(asset, node.id));
    const place = (object: Object3D) => {
      object.matrixAutoUpdate = false;
      object.matrix.copy(matrix);
      object.renderOrder = 2;
      this.overlays.add(object);
    };
    // « Filaire » already draws them, in a colour that reads on the dark ground.
    if (selection.showEdges && this.display !== 'wire') place(new LineSegments(edgeGeometry(mesh), new LineBasicMaterial({ color: 0x0b1218, transparent: true, opacity: 0.8 })));
    if (selection.seams?.size) {
      const positions: number[] = [];
      for (const key of selection.seams) for (const v of edgeEnds(key)) positions.push(mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!);
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
      // Faint through the element, plain in front: the cuts behind can still be counted.
      place(new LineSegments(geometry, new LineBasicMaterial({ color: SEAM, transparent: true, opacity: 0.35, depthTest: false })));
      place(new Mesh(rodGeometry(positions), new MeshBasicMaterial({ color: SEAM, side: DoubleSide })));
    }
    if (selection.edges?.size) {
      // Chosen edges: drawn over everything, with their ends, so that a thin line stays visible.
      const positions: number[] = [];
      for (const key of selection.edges) {
        for (const v of edgeEnds(key)) positions.push(mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!);
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
      const lines = new LineSegments(geometry, new LineBasicMaterial({ color: SELECT, depthTest: false }));
      place(lines);
      lines.renderOrder = 3;
      const ends = new Points(geometry, new PointsMaterial({ color: SELECT, size: 5, sizeAttenuation: false, depthTest: false }));
      place(ends);
      ends.renderOrder = 3;
    }
    if (selection.faces.size) {
      const positions: number[] = [];
      for (const face of mesh.faces) {
        if (!selection.faces.has(face.id)) continue;
        const split = triangulateFace(mesh, face.verts);
        for (const corner of split) {
          const v = face.verts[corner]!;
          positions.push(mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!);
        }
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
      place(new Mesh(geometry, new MeshBasicMaterial({ color: SELECT, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    }
    const shielded = new Set(node.protectedFaces ?? []);
    if (shielded.size && (selection.showEdges || selection.showVertices)) {
      const positions: number[] = [];
      for (const face of mesh.faces) {
        if (!shielded.has(face.id)) continue;
        for (const corner of triangulateFace(mesh, face.verts)) {
          const v = face.verts[corner]!;
          positions.push(mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!);
        }
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
      place(new Mesh(geometry, new MeshBasicMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.25, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
    }
    if (selection.showVertices) {
      const used = mesh === whole ? undefined : new Set(mesh.faces.flatMap(face => face.verts));
      const list = Array.from({ length: mesh.positions.length / 3 }, (_, v) => v).filter(v => !used || used.has(v));
      const colors = new Float32Array(list.length * 3);
      const positions = new Float32Array(list.length * 3);
      list.forEach((v, i) => {
        (selection.vertices.has(v) ? SELECT : VERTEX).toArray(colors, i * 3);
        positions.set([mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!], i * 3);
      });
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(positions, 3));
      geometry.setAttribute('color', new BufferAttribute(colors, 3));
      const points = new Points(geometry, new PointsMaterial({ size: 7, sizeAttenuation: false, vertexColors: true, depthTest: false }));
      place(points);
    }
  }

  /** The joints drawn by the last sync (lot AR-4), for the pointer to grab. */
  joints: JointGizmo[] = [];

  /**
   * Pivots of moving parts: a point at the node's origin and its axis through it. A part that
   * knows its ends (lot AR-4) also shows them: a turn its arc from min to max (and the rest of the
   * circle, faint), a slide its segment, each with a handle where the part stands. Drawn over
   * everything in « Manipulable » orange; the active part in white.
   */
  private drawPivots(asset: MeshAsset, selection: SelectionView) {
    const bounds = new Box3().setFromObject(this.root);
    const reach = bounds.isEmpty() ? 0.3 : Math.max(0.1, bounds.getSize(new Vector3()).length() * 0.2);
    const lines: number[] = [];
    const lineColors: number[] = [];
    const faint: number[] = [];
    const points: number[] = [];
    const colors: number[] = [];
    const color = new Color();
    const segment = (a: Vector3, b: Vector3) => {
      lines.push(...a.toArray(), ...b.toArray());
      lineColors.push(color.r, color.g, color.b, color.r, color.g, color.b);
    };
    for (const pivot of selection.pivots ?? []) {
      if (!asset.nodes.some(node => node.id === pivot.node)) continue;
      color.setHex(pivot.active ? 0xffffff : PIVOT);
      const world = new Matrix4().fromArray(pivot.frame ?? selection.pose?.get(pivot.node) ?? worldMatrix(asset, pivot.node));
      const origin = new Vector3().setFromMatrixPosition(world);
      const column = pivot.axis === 'x' ? 0 : pivot.axis === 'y' ? 1 : 2;
      const axis = new Vector3().setFromMatrixColumn(world, column).normalize();
      points.push(...origin.toArray());
      colors.push(color.r, color.g, color.b);
      if (pivot.id === undefined || pivot.frame === undefined) {
        const [from, to] = pivot.kind === 'turn'
          ? [origin.clone().addScaledVector(axis, -reach / 2), origin.clone().addScaledVector(axis, reach / 2)]
          : [origin.clone(), origin.clone().addScaledVector(axis, pivot.travel)];
        segment(from, to);
        continue;
      }
      // Lot AR-5 (greg 2026-12-18 20 h 06): the arc starts in line with the piece, the rail goes through it.
      const centre = pivot.centre ? new Vector3(...pivot.centre).applyMatrix4(world) : origin.clone();
      const across = centre.clone().sub(origin).addScaledVector(axis, -centre.clone().sub(origin).dot(axis));
      const ref = across.lengthSq() > 1e-6 ? across.clone().normalize() : new Vector3().setFromMatrixColumn(world, column === 0 ? 1 : 0).normalize();
      const radius = pivot.kind === 'turn' && across.length() > 0.03 ? Math.min(across.length(), (pivot.radius ?? reach / 2) * 2) : pivot.radius ?? reach / 2;
      const joint: JointGizmo = {
        id: pivot.id, kind: pivot.kind, origin: pivot.kind === 'slide' ? centre : origin, axis, ref, radius,
        min: pivot.min ?? 0, max: pivot.travel, amount: pivot.amount ?? 0,
      };
      this.joints.push(joint);
      const handle = jointPoint(joint, joint.amount);
      // The handle: a ring across the motion (in the arc's plane for a turn, around the rail for a slide).
      const ring = Math.max(0.012, Math.min(0.06, radius * 0.18));
      // Both lie across the axis: radial and tangent for a turn, around the rail for a slide.
      const u = pivot.kind === 'turn' ? handle.clone().sub(origin).normalize() : new Vector3().setFromMatrixColumn(world, column === 0 ? 1 : 0).normalize();
      const ringU = u;
      const ringV = new Vector3().crossVectors(axis, u).normalize();
      const around = (k: number) => handle.clone().addScaledVector(ringU, Math.cos(k) * ring).addScaledVector(ringV, Math.sin(k) * ring);
      if (pivot.kind === 'turn') {
        // The axis, short, through the pivot; the arc of the allowed angles; the circle, faint.
        segment(origin.clone().addScaledVector(axis, -radius * 0.4), origin.clone().addScaledVector(axis, radius * 0.4));
        const span = joint.max - joint.min;
        const steps = Math.max(4, Math.ceil(Math.abs(span) / 10));
        for (let k = 0; k < steps; k++) segment(jointPoint(joint, joint.min + (span * k) / steps), jointPoint(joint, joint.min + (span * (k + 1)) / steps));
        for (let k = 0; k < 36; k++) faint.push(...jointPoint(joint, k * 10).toArray(), ...jointPoint(joint, (k + 1) * 10).toArray());
        // Ticks at both ends, toward the pivot; the spoke from the centre to the handle.
        for (const end of [joint.min, joint.max]) segment(jointPoint(joint, end), jointPoint(joint, end).lerp(origin, 0.25));
        segment(origin, handle);
      } else {
        // The rail on the piece, its allowed travel, with stops at both ends.
        const a = jointPoint(joint, joint.min);
        const b = jointPoint(joint, joint.max);
        segment(a, b);
        for (const end of [a, b]) segment(end.clone().addScaledVector(u, -ring * 0.8), end.clone().addScaledVector(u, ring * 0.8));
      }
      // The ring in white: what the pointer grabs.
      color.setHex(0xffffff);
      for (let k = 0; k < 16; k++) segment(around((k * Math.PI) / 8), around(((k + 1) * Math.PI) / 8));
    }
    if (!points.length) return;
    const lineGeometry = new BufferGeometry();
    lineGeometry.setAttribute('position', new BufferAttribute(new Float32Array(lines), 3));
    lineGeometry.setAttribute('color', new BufferAttribute(new Float32Array(lineColors), 3));
    const axisLines = new LineSegments(lineGeometry, new LineBasicMaterial({ vertexColors: true, depthTest: false }));
    axisLines.renderOrder = 4;
    this.overlays.add(axisLines);
    if (faint.length) {
      const faintGeometry = new BufferGeometry();
      faintGeometry.setAttribute('position', new BufferAttribute(new Float32Array(faint), 3));
      const circles = new LineSegments(faintGeometry, new LineBasicMaterial({ color: PIVOT, depthTest: false, transparent: true, opacity: 0.25 }));
      circles.renderOrder = 4;
      this.overlays.add(circles);
    }
    const pointGeometry = new BufferGeometry();
    pointGeometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
    pointGeometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
    const dots = new Points(pointGeometry, new PointsMaterial({ size: 9, sizeAttenuation: false, vertexColors: true, depthTest: false }));
    dots.renderOrder = 4;
    this.overlays.add(dots);
  }

  /** Screen position (CSS px within `size`) of a point of the scene's space. */
  screenOf(point: Vector3, size: { width: number; height: number }) {
    const p = point.clone().project(this.camera);
    return { x: (p.x + 1) / 2 * size.width, y: (1 - p.y) / 2 * size.height, behind: p.z > 1 };
  }

  /** Frames a box (or the whole asset). */
  frame(box?: { min: readonly number[]; max: readonly number[] }) {
    let bounds = box ? new Box3(new Vector3(...box.min), new Vector3(...box.max)) : new Box3().setFromObject(this.root);
    if (bounds.isEmpty()) bounds = new Box3(new Vector3(-0.5, 0, -0.5), new Vector3(0.5, 1, 0.5));
    bounds.getCenter(this.target);
    const radius = Math.max(0.05, bounds.getSize(new Vector3()).length() / 2);
    this.distance = Math.min(150, radius / Math.sin((this.perspective.fov * Math.PI) / 360) * 1.1);
    const side = Math.max(1, Math.ceil(radius * 4));
    this.grid.scale.setScalar(side / 4);
  }

  view(preset: ViewPreset) {
    const views: Record<ViewPreset, [number, number]> = {
      front: [0, 0], back: [Math.PI, 0], right: [Math.PI / 2, 0], left: [-Math.PI / 2, 0], top: [0, Math.PI / 2 - 1e-4], bottom: [0, -Math.PI / 2 + 1e-4], 'three-quarter': [0.7, 0.5],
    };
    [this.yaw, this.pitch] = views[preset];
  }

  orbit(dx: number, dy: number) {
    this.yaw -= dx;
    this.pitch = Math.max(-Math.PI / 2 + 1e-4, Math.min(Math.PI / 2 - 1e-4, this.pitch + dy));
  }

  pan(dx: number, dy: number) {
    const camera = this.camera;
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const scale = this.distance * 0.0015;
    this.target.addScaledVector(right, -dx * scale).addScaledVector(up, dy * scale);
  }

  /** Maj + right drag: slides the target on the ground, height locked (right, up the screen = forward). */
  panGround(dx: number, dy: number) {
    const scale = this.distance * 0.0015;
    const right = new Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const forward = new Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.target.addScaledVector(right, -dx * scale).addScaledVector(forward, dy * scale);
  }

  zoom(factor: number) {
    this.distance = Math.max(0.03, Math.min(150, this.distance * factor));
  }

  /** Where the camera stands (world): `distance` from the target, along yaw and pitch. */
  cameraPosition() {
    const offset = new Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    return offset.multiplyScalar(this.distance).add(this.target);
  }

  /**
   * Length of the gizmo's arrows (m) at `center`: constant on screen. In orthographic projection
   * the scale of the screen is the orbit distance, wherever the gizmo is.
   */
  gizmoSize(center: Vector3 = this.gizmo.group.position) {
    return TransformGizmo.size(this.orthographic ? this.distance : this.cameraPosition().distanceTo(center));
  }

  /** Lights the edge between two world points (undefined: none). */
  hoverEdge(ends?: readonly [readonly number[], readonly number[]]) {
    this.hovered.visible = !!ends;
    if (!ends) return;
    const attribute = this.hovered.geometry.getAttribute('position') as BufferAttribute;
    attribute.setXYZ(0, ends[0][0]!, ends[0][1]!, ends[0][2]!);
    attribute.setXYZ(1, ends[1][0]!, ends[1][1]!, ends[1][2]!);
    attribute.needsUpdate = true;
  }

  /** Shows or hides the camera's pivot (on the target, over the ground at y = 0). */
  showPivot(on: boolean) {
    return this.pivot.place(on ? [this.target.x, this.target.y, this.target.z] : undefined, this.distance, 0);
  }

  private placeCamera(aspect: number) {
    const camera = this.orthographic ? this.ortho : this.perspective;
    const { placed, target } = this;
    if (placed.yaw === this.yaw && placed.pitch === this.pitch && placed.distance === this.distance && placed.x === target.x && placed.y === target.y &&
      placed.z === target.z && placed.aspect === aspect && placed.orthographic === this.orthographic) return camera;
    placed.yaw = this.yaw;
    placed.pitch = this.pitch;
    placed.distance = this.distance;
    placed.x = target.x;
    placed.y = target.y;
    placed.z = target.z;
    placed.aspect = this.aspect = aspect;
    placed.orthographic = this.orthographic;
    camera.position.copy(this.cameraPosition());
    camera.up.set(0, 1, 0);
    camera.lookAt(this.target);
    if (camera === this.perspective) {
      this.perspective.aspect = aspect;
      this.perspective.near = Math.max(0.005, this.distance / 200);
      this.perspective.far = this.distance * 50 + 10;
    } else {
      const half = this.distance * Math.tan((this.perspective.fov * Math.PI) / 360);
      Object.assign(this.ortho, { left: -half * aspect, right: half * aspect, top: half, bottom: -half, near: -this.distance * 20, far: this.distance * 20 });
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return camera;
  }

  /** Draws one frame at `width` × `height` CSS pixels (DPR 1, docs/03). */
  render(renderer: WebGLRenderer, width: number, height: number) {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    const camera = this.placeCamera(w / h);
    this.gizmo.fit(this.cameraPosition(), this.gizmoSize());
    renderer.info.reset();
    renderer.render(this.scene, camera);
    this.measured = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, frames: this.measured.frames + 1 };
  }

  /** Catalogue picture of the asset alone (96 px, transparent), drawn with the lent renderer. */
  picture(renderer: WebGLRenderer) {
    const shown = [this.grid.visible, this.overlays.visible, this.gizmo.group.visible, this.pivot.group.visible, this.hovered.visible];
    this.grid.visible = this.overlays.visible = this.gizmo.group.visible = this.pivot.group.visible = this.hovered.visible = false;
    const background = this.scene.background;
    this.scene.background = null;
    // The picture shows the game's colours, whatever the view shows.
    const { display, xray } = this;
    this.setXray(false);
    this.setDisplay('solid');
    const previous = { yaw: this.yaw, pitch: this.pitch, distance: this.distance, target: this.target.clone() };
    this.view('three-quarter');
    this.frame();
    renderer.setClearAlpha(0);
    this.render(renderer, 96, 96);
    const url = renderer.domElement.toDataURL('image/png');
    renderer.setClearAlpha(1);
    this.scene.background = background;
    this.setDisplay(display);
    this.setXray(xray);
    this.grid.visible = shown[0]!;
    this.overlays.visible = shown[1]!;
    this.gizmo.group.visible = shown[2]!;
    this.pivot.group.visible = shown[3]!;
    this.hovered.visible = shown[4]!;
    Object.assign(this, { yaw: previous.yaw, pitch: previous.pitch, distance: previous.distance });
    this.target.copy(previous.target);
    return url;
  }

  /** How many collision boxes the view draws. */
  get shownBoxes() {
    return [...this.nodes.values()].filter(entry => entry.collider && entry.object.visible).length;
  }

  /** A ray from normalised device coordinates. */
  ray(ndc: Vector2) {
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.raycaster.ray.clone();
  }

  /** The nearest face under the pointer: node, face id and point (world). */
  pick(ndc: Vector2, only?: string): { node: string; face?: number; point: Vector3; distance: number } | undefined {
    this.raycaster.setFromCamera(ndc, this.camera);
    const targets = [...this.nodes.entries()].filter(([id, entry]) => entry.object.visible && (!only || id === only)).map(([, entry]) => entry.object);
    for (const target of targets) target.updateMatrixWorld(true);
    const hits = this.raycaster.intersectObjects(targets, false);
    // A drawn piece wins over a collision box around it (the box is see-through): the box is
    // chosen where nothing else is under the pointer, or from the tree.
    const hit = hits.find(item => !this.nodes.get(item.object.userData.node as string)?.collider) ?? hits[0];
    if (!hit) return undefined;
    const id = hit.object.userData.node as string;
    const entry = this.nodes.get(id);
    const face = hit.faceIndex !== undefined && hit.faceIndex !== null && entry?.faceOfTriangle ? entry.faceOfTriangle[hit.faceIndex] : undefined;
    return { node: id, ...(face === undefined ? {} : { face }), point: hit.point.clone(), distance: hit.distance };
  }

  /** A point of the view (world) in a node's own space, as the node is drawn (posed or not). */
  toNodeSpace(node: string, point: Vector3): [number, number, number] {
    const entry = this.nodes.get(node);
    const p = point.clone();
    if (entry) p.applyMatrix4(entry.object.matrix.clone().invert());
    return [p.x, p.y, p.z];
  }

  /** Screen position (CSS px within `size`) of a point of a node's space. */
  project(node: string, point: readonly number[], size: { width: number; height: number }) {
    const entry = this.nodes.get(node);
    const p = new Vector3(point[0], point[1], point[2]);
    if (entry) p.applyMatrix4(entry.object.matrix);
    const depth = p.distanceTo(this.camera.position);
    p.project(this.camera);
    return { x: (p.x + 1) / 2 * size.width, y: (1 - p.y) / 2 * size.height, behind: p.z > 1, depth };
  }

  /** Whether a point of a node's space is the first thing seen along its ray (visible). */
  visible(node: string, point: readonly number[], size: { width: number; height: number }) {
    // Through the surfaces (« Rayons X »), everything in the frame is seen.
    if (this.xray) return true;
    const screen = this.project(node, point, size);
    const hit = this.pick(new Vector2(screen.x / size.width * 2 - 1, 1 - screen.y / size.height * 2));
    return !hit || hit.distance >= screen.depth - Math.max(1e-3, screen.depth * 1e-3);
  }

  /** World matrix of a node as drawn. */
  matrixOf(node: string) {
    return this.nodes.get(node)?.object.matrix.clone();
  }

  dispose() {
    this.clearOverlays();
    for (const [id, entry] of [...this.nodes]) this.dropEntry(id, entry);
    for (const material of this.materials) if (material !== this.normalMaterial) material.dispose();
    this.checkerMaterial?.dispose();
    this.guessedMaterial?.dispose();
    this.checker?.dispose();
    for (const item of this.owned) item.dispose();
  }
}

