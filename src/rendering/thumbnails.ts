import { AmbientLight, Box3, DirectionalLight, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, type Material, Scene, Vector3, WebGLRenderer, type Object3D } from 'three';
import { buildPrimitive, primitives, type PrimitiveId } from '../geometry/primitives';
import { compileMesh } from '../geometry/compile';
import { geometryOf } from './mesh-asset/three-asset';
import { createPiece } from '../content/pieces';
import { compactModel } from '../content/arcade-variants';
import { insertPrefab } from '../content/prefabs';
import { buildTemplate, type TemplateId } from '../content/room-templates';
import { ROOM_SCHEMA_VERSION, type Room } from '../content/room';
import { roomSchema } from '../content/room-migrations';
import { KitLibrary } from './kit/scene';
import { buildFormTemplate } from './form-models';
import { formKey } from '../content/model-pieces';
import { nextPaint } from '../loading/browser';
import { readThumbnails, writeThumbnails } from '../loading/thumbnail-store';

const SIZE = 96;
/** Rendered pictures, kept for the visit (each is a few kilobytes) and between visits of one build (OP-11). */
const cache = new Map<string, string>();
/**
 * The build whose pictures are kept: a new deployment draws them again. The development server
 * keeps none (its code changes under one commit).
 */
const BUILD = import.meta.env.PROD && __AGI_R_COMMIT__ !== 'inconnu' ? __AGI_R_COMMIT__ : undefined;
let stored: Promise<void> | undefined;
/** Pictures of the previous visits of this build, read once per visit before anything is drawn. */
const loadStored = () => stored ??= (BUILD ? readThumbnails(BUILD) : Promise.resolve(new Map<string, string>())).then(pictures => {
  for (const [value, url] of pictures) if (!cache.has(value)) cache.set(value, url);
});
let saving: ReturnType<typeof setTimeout> | undefined;
/** New pictures are written a moment after the last one (one write for a whole catalogue). */
function saveLater() {
  if (!BUILD) return;
  if (saving !== undefined) clearTimeout(saving);
  saving = setTimeout(() => {
    saving = undefined;
    void writeThumbnails(BUILD, cache);
  }, 1500);
}

const empty: Room = roomSchema.parse({ schemaVersion: ROOM_SCHEMA_VERSION, id: 'thumbnail', title: 'Vignette', spawn: [0, 0, 0], entities: [], links: [] });

/**
 * A kit model's picture is drawn without the mechanism it gets once added (docs/engine/31): the
 * same look, and the same few programs as the decor, so the pictures never compile a shader of a
 * working object while the room is played.
 */
function stillPiece(value: string) {
  const piece = createPiece(empty, value, 0, 0);
  if (!value.startsWith('kit:') || !piece.mechanism) return piece;
  const { mechanism: _mechanism, ...still } = piece;
  void _mechanism;
  return still as typeof piece;
}

/** The objects a catalogue entry would add, built with the same kit as the game. */
async function build(value: string, kit: KitLibrary, shells: { dispose(): void }[]): Promise<Object3D | undefined> {
  const group = new Group();
  if (value.startsWith('shape:')) {
    // A shape of the Meshs library (docs/128) at its default parameters, in the Lab's steel grey.
    const id = value.slice(6) as PrimitiveId;
    if (!primitives[id]) return undefined;
    const { geometry } = geometryOf(compileMesh(buildPrimitive(id, {}, { color: 0x8fa3ad }), { materialColor: () => 0x8fa3ad }));
    group.add(new Mesh(geometry, new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.6 })));
    return group;
  }
  if (value.startsWith('form:')) {
    // A parametric form (lot FP-1) at its default parameters, as the room will build it.
    const built = buildFormTemplate(formKey(createPiece(empty, value, 0, 0))!);
    if (!built) return undefined;
    built.scene.position.set(...built.box.center.map(value => -value) as [number, number, number]);
    group.add(built.scene);
    return group;
  }
  // Room models: seen from the south-east corner, without the ceiling and the two near walls.
  const entities = value.startsWith('template:')
    ? buildTemplate(value.slice(9) as TemplateId, { width: 4, depth: 4, height: 2.5 }).entities
      .filter(entity => !['ceiling', 'south', 'east'].includes(entity.id) && entity.mechanism?.type !== 'light')
    : value.startsWith('prefab:')
    ? insertPrefab(empty, value.slice(7), [0, 0, 0]).entities
    : [stillPiece(value)];
  // BORNES-1: an arcade cabinet is pictured alone, without its light, so its body fills the picture.
  const cabinet = entities[0]?.model === 'logic-table' ? entities[0] : value.startsWith('prefab:arcade-cabinet') && entities.find(entity => entity.model === 'arcade-cabinet');
  for (const entity of cabinet ? [cabinet] : entities) {
    const compact = compactModel(entity);
    if (compact) {
      const shell = await (await import('./kit/arcade-shell')).loadShell(compact, entity.size);
      shells.push(shell);
      group.add(shell.scene);
      continue;
    }
    // A platform on jacks (docs/195): as it looks at work, leaning.
    const deck = entity.jacks && buildFormTemplate(formKey(entity)!);
    if (deck) {
      const { JackLot } = await import('./jacks/lot');
      const metal = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
      const lot = new JackLot(group, metal), body = new Group();
      deck.scene.position.set(...deck.box.center.map(value => -value) as [number, number, number]);
      body.add(deck.scene);
      group.add(body);
      lot.begin();
      lot.pose(entity, body, { y: entity.position[1] + entity.size[1] / 2, gx: -0.3, gz: 0.2, sx: 0, sz: 0, yaw: 0 });
      lot.end();
      lot.mesh.computeBoundingBox();
      shells.push({ dispose: () => { lot.mesh.geometry.dispose(); lot.mesh.dispose(); metal.dispose(); } });
      continue;
    }
    const { object } = kit.instantiate(entity);
    object.position.set(...entity.position);
    group.add(object);
  }
  return group.children.length ? group : undefined;
}

/**
 * Resolves once the graphics card has drawn what it was given. Reading a picture waits for that, the page frozen: the
 * first one, asked while the room's own programs were being finished, held the Lab three seconds at its opening.
 */
async function drawn(renderer: WebGLRenderer) {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  gl.flush();
  while (!gl.isContextLost() && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise(resolve => { setTimeout(resolve, 8); });
  gl.deleteSync(fence);
}

/**
 * Renders catalogue pictures in small batches with one temporary WebGL context, released at the
 * end. `ready` is called per picture so the catalogue fills progressively. Returns the pictures
 * already known synchronously through `pictureOf`.
 */
export async function renderThumbnails(values: readonly string[], ready: (value: string, url: string) => void, signal: AbortSignal, first?: () => readonly string[]) {
  // Pictures kept by an earlier visit of this build: shown at once, never drawn again.
  await loadStored();
  if (signal.aborted) return;
  let kept = 0;
  for (const value of values) {
    const url = cache.get(value);
    if (url !== undefined) kept++;
    if (url) ready(value, url);
  }
  // Read by the tests (OP-11): pictures taken from the cache, pictures drawn in this visit.
  const marks = document.documentElement.dataset;
  marks.thumbnailsKept = String(Number(marks.thumbnailsKept ?? 0) + kept);
  const missing = values.filter(value => !cache.has(value));
  const models = missing;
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
  // One picture per display, never the shared atlas: a 1024 px page re-sent per thumbnail.
  const kit = new KitLibrary(undefined, { atlas: false });
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.01, 50);
  const sun = new DirectionalLight(0xffffff, 2.6);
  sun.position.set(2, 4, 3);
  scene.add(new AmbientLight(0xffffff, 1.4), sun);
  const bounds = new Box3();
  const centre = new Vector3();
  const extent = new Vector3();
  const formMaterials = new Set<Material>();
  const shells: { dispose(): void }[] = [];
  try {
    // `first` names what is on screen now (the family the author just chose): drawn next.
    const waiting = new Set(models);
    while (waiting.size) {
      if (signal.aborted) return;
      const value = first?.().find(item => waiting.has(item)) ?? waiting.values().next().value!;
      waiting.delete(value);
      let object: Object3D | undefined;
      try {
        object = await build(value, kit, shells);
      } catch {
        // A body that could not be downloaded is asked again at the next opening, not remembered.
        if (value.startsWith('prefab:arcade-cabinet')) continue;
        object = undefined;
      }
      if (signal.aborted) return;
      if (!object) {
        // Nothing to draw (never will be with this build): remembered, so no visit draws for it.
        cache.set(value, '');
        saveLater();
        continue;
      }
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
      await drawn(renderer);
      if (signal.aborted) return;
      const url = canvas.toDataURL('image/png');
      scene.remove(object);
      // A form owns its geometry and material (the kit's stay shared). Its material is released
      // with the batch, not now: disposed alone it took its shader program with it, and the next
      // form linked the same program again (NL-2: 13 programs for 3 distinct ones).
      if (value.startsWith('form:') || value.startsWith('shape:')) object.traverse(node => { if (node instanceof Mesh) { node.geometry.dispose(); formMaterials.add(node.material as Material); } });
      cache.set(value, url);
      ready(value, url);
      marks.thumbnailsDrawn = String(Number(marks.thumbnailsDrawn ?? 0) + 1);
      saveLater();
      // One picture per frame: the page and the main view stay responsive.
      await nextPaint();
    }
  } finally {
    for (const material of formMaterials) material.dispose();
    for (const shell of shells) shell.dispose();
    kit.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
}

export function pictureOf(value: string) {
  return cache.get(value) || undefined;
}
