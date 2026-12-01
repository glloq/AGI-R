import { AmbientLight, Box3, DirectionalLight, Group, Mesh, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Object3D } from 'three';
import { createPiece } from '../content/pieces';
import { insertPrefab } from '../content/prefabs';
import { buildTemplate, type TemplateId } from '../content/room-templates';
import { roomSchema, type Room } from '../content/room';
import { surfaceMaterials, type ProceduralMaterialId } from '../content/surface-materials';
import { KitLibrary } from './kit/scene';
import { paintSurface } from './surfaces/procedural';

const SIZE = 96;
/** Rendered pictures, kept for the visit (each is a few kilobytes). */
const cache = new Map<string, string>();

export interface ThumbnailStats {
  triangles: number;
  vertices: number;
  meshes: number;
  materials: number;
  geometryBytes: number;
  size: [number, number, number];
}

const stats = new Map<string, ThumbnailStats>();

/** Geometry submitted by this isolated preview, not frame-wide draw calls or GPU memory. */
export function measurePreview(object: Object3D): ThumbnailStats {
  let triangles = 0, vertices = 0, meshes = 0, geometryBytes = 0;
  const materials = new Set<object>();
  const buffers = new Set<ArrayBufferLike>();
  object.traverse(node => {
    if (!(node instanceof Mesh)) return;
    meshes++;
    const geometry = node.geometry;
    const position = geometry.getAttribute('position');
    if (!position) return;
    vertices += position.count;
    triangles += Math.floor((geometry.index?.count ?? position.count) / 3);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material);
    const attributes = [...Object.values(geometry.attributes), ...(geometry.index ? [geometry.index] : [])];
    for (const attribute of attributes) {
      const buffer = attribute.array.buffer;
      if (!buffers.has(buffer)) {
        buffers.add(buffer);
        geometryBytes += buffer.byteLength;
      }
    }
  });
  const box = new Box3().setFromObject(object);
  const size = box.getSize(new Vector3()).toArray();
  return { triangles, vertices, meshes, materials: materials.size, geometryBytes, size };
}

export function thumbnailStats(value: string) { return stats.get(value); }

const empty: Room = roomSchema.parse({ schemaVersion: 5, id: 'thumbnail', title: 'Vignette', spawn: [0, 0, 0], entities: [], links: [] });

function materialPicture(id: ProceduralMaterialId) {
  const source = paintSurface(id, 128);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  canvas.getContext('2d')?.drawImage(source, 0, 0, SIZE, SIZE);
  return canvas.toDataURL('image/png');
}

/** The objects a catalogue entry would add, built with the same kit as the game. */
function build(value: string, kit: KitLibrary): Object3D | undefined {
  const group = new Group();
  // Room models: seen from the south-east corner, without the ceiling and the two near walls.
  const entities = value.startsWith('template:')
    ? buildTemplate(value.slice(9) as TemplateId, { width: 4, depth: 4, height: 2.5 }).entities
      .filter(entity => !['ceiling', 'south', 'east'].includes(entity.id) && entity.mechanism?.type !== 'light')
    : value.startsWith('prefab:')
    ? insertPrefab(empty, value.slice(7), [0, 0, 0]).entities
    : [createPiece(empty, value, 0, 0)];
  for (const entity of entities) {
    const { object } = kit.instantiate(entity);
    object.position.set(...entity.position);
    group.add(object);
  }
  return group.children.length ? group : undefined;
}

/**
 * Renders catalogue pictures in small batches with one temporary WebGL context, released at the
 * end. `ready` is called per picture so the catalogue fills progressively. Returns the pictures
 * already known synchronously through `pictureOf`.
 */
export async function renderThumbnails(values: readonly string[], ready: (value: string, url: string) => void, signal: AbortSignal) {
  const missing = values.filter(value => !cache.has(value));
  for (const value of missing.filter(item => item.startsWith('material:'))) {
    const id = value.slice(9);
    if (!Object.hasOwn(surfaceMaterials, id)) continue;
    const url = materialPicture(id as ProceduralMaterialId);
    cache.set(value, url);
    ready(value, url);
  }
  const models = missing.filter(value => !value.startsWith('material:'));
  if (!models.length) return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch {
    return;
  }
  renderer.setSize(SIZE, SIZE, false);
  const kit = new KitLibrary();
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.01, 50);
  const sun = new DirectionalLight(0xffffff, 2.6);
  sun.position.set(2, 4, 3);
  scene.add(new AmbientLight(0xffffff, 1.4), sun);
  const bounds = new Box3();
  const centre = new Vector3();
  const extent = new Vector3();
  try {
    for (let index = 0; index < models.length; index++) {
      if (signal.aborted) return;
      const value = models[index]!;
      let object: Object3D | undefined;
      let release = () => {};
      try {
        if (value === 'robot:lowpoly') {
          const { LowPolyRobot } = await import('./robot-lowpoly');
          const robot = new LowPolyRobot();
          object = robot.group;
          release = () => robot.dispose();
        } else if (value === 'robot:glb') {
          const [{ GLTFLoader }, { default: manifest }, { disposeModel }] = await Promise.all([
            import('three/addons/loaders/GLTFLoader.js'), import('../content/robot-assets.json'), import('./glb-core'),
          ]);
          const { scene: model } = await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + manifest.detailed.path);
          object = model;
          release = () => disposeModel(model);
        } else {
          object = build(value, kit);
        }
      } catch {
        object = undefined;
      }
      if (!object) continue;
      if (signal.aborted) { release(); return; }
      try {
      stats.set(value, measurePreview(object));
      scene.add(object);
      bounds.setFromObject(object);
      bounds.getCenter(centre);
      bounds.getSize(extent);
      const radius = Math.max(extent.length() / 2, 0.05);
      const distance = radius / Math.sin(15 * Math.PI / 180) * 1.05;
      camera.position.copy(centre).add(new Vector3(0.75, 0.55, 1).normalize().multiplyScalar(distance));
      camera.near = distance / 50;
      camera.far = distance * 4;
      camera.updateProjectionMatrix();
      camera.lookAt(centre);
      renderer.render(scene, camera);
      const url = canvas.toDataURL('image/png');
      cache.set(value, url);
      ready(value, url);
      } finally {
        scene.remove(object);
        release();
      }
      // Small batches: the page and the main view stay responsive.
      if (index % 6 === 5) await new Promise(resolve => setTimeout(resolve, 0));
    }
  } finally {
    kit.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
}

export function pictureOf(value: string) {
  return cache.get(value);
}
