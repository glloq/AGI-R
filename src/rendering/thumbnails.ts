import { AmbientLight, Box3, DirectionalLight, Group, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Object3D } from 'three';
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

const empty: Room = roomSchema.parse({ schemaVersion: 6, id: 'thumbnail', title: 'Vignette', spawn: [0, 0, 0], entities: [], links: [] });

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
      try {
        object = build(value, kit);
      } catch {
        object = undefined;
      }
      if (!object) continue;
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
      scene.remove(object);
      cache.set(value, url);
      ready(value, url);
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
