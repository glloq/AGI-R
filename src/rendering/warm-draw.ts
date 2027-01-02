import type { Camera, InstancedMesh, Light, Mesh, Object3D, Points, Scene, SpotLight, WebGLRenderer } from 'three';
import { leanShadowMap } from './shadow-target';

/** Layer of the one object being warmed (and of the lights, for that draw only). */
const WARM_LAYER = 30;

/** A first draw owed to the graphics driver: one object under one set of lights. */
export interface WarmDraw {
  readonly mesh: Mesh | Points;
  /** The lights to show or hide for it, the others stay as they are. */
  readonly lights: readonly (readonly [Light, boolean])[];
  /** The light whose shadow map the object is drawn into as well (its depth program). */
  readonly caster?: SpotLight | undefined;
}

/**
 * Draws one object alone, on one pixel of the view, under a set of lights not on screen yet (lot
 * LAMPE-1). A linked program is not a ready one: many graphics stacks finish it at its
 * first draw only. Lighting R-01's lamp drew every material of the room with a new program in one
 * frame, a freeze of several seconds on a slow machine, although all had been compiled ahead.
 * Called just before the real frame, which covers the pixel. Everything it touches is put back.
 */
export function warmDraw(renderer: WebGLRenderer, scene: Scene, camera: Camera, { mesh, lights, caster }: WarmDraw) {
  const undo: (() => void)[] = [];
  const show = (object: Object3D, visible: boolean) => {
    const was = object.visible;
    if (was === visible) return;
    object.visible = visible;
    undo.push(() => { object.visible = was; });
  };
  const layered = (object: Object3D) => {
    const mask = object.layers.mask;
    object.layers.enable(WARM_LAYER);
    undo.push(() => { object.layers.mask = mask; });
  };
  try {
    for (const [light, on] of lights) show(light, on);
    scene.traverse(object => { if ((object as Light).isLight && object.layers.test(camera.layers)) layered(object); });
    for (let object: Object3D | null = mesh; object && object !== scene; object = object.parent) show(object, true);
    layered(mesh);
    const { mask } = camera.layers;
    const { frustumCulled } = mesh;
    const { needsUpdate } = renderer.shadowMap;
    undo.push(() => {
      camera.layers.mask = mask;
      mesh.frustumCulled = frustumCulled;
      renderer.shadowMap.needsUpdate = needsUpdate;
      renderer.setScissorTest(false);
    });
    camera.layers.set(WARM_LAYER);
    mesh.frustumCulled = false;
    const crowd = mesh as InstancedMesh;
    if (crowd.isInstancedMesh && !crowd.count) {
      // Nobody in it yet (the slimes before their first step): Three.js would draw nothing.
      crowd.count = 1;
      undo.push(() => { crowd.count = 0; });
    }
    renderer.shadowMap.needsUpdate = false;
    if (caster?.castShadow) {
      leanShadowMap(renderer, caster);
      caster.shadow.autoUpdate = false;
      caster.shadow.needsUpdate = true;
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.setScissor(0, 0, 1, 1);
    renderer.setScissorTest(true);
    renderer.render(scene, camera);
    if (caster?.castShadow) {
      // Three.js draws the shadow maps before it counts the lights of the frame: their programs
      // follow the lights of the frame before. Drawn again, they get those of a lamp that stays lit.
      caster.shadow.needsUpdate = true;
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
    }
  } finally {
    for (const back of undo.reverse()) back();
  }
}

/** Whether an object still hangs from the scene (a mesh replaced since the pass was planned does not). */
export function inScene(object: Object3D, scene: Scene) {
  let top = object;
  while (top.parent) top = top.parent;
  return top === scene;
}

/** What Three.js looks at on the object, not on its material, to choose a program: one material needs one per kind. */
export function meshKind(mesh: Mesh) {
  const { attributes, morphAttributes } = mesh.geometry;
  const { isInstancedMesh, instanceColor } = mesh as InstancedMesh;
  return [
    isInstancedMesh && (instanceColor ? 'ic' : 'i'),
    (mesh as { isSkinnedMesh?: boolean }).isSkinnedMesh && 's',
    attributes['normal'] && 'n',
    attributes['tangent'] && 't',
    attributes['color']?.itemSize === 4 && 'a',
    ...Object.keys(morphAttributes),
  ].filter(Boolean).join();
}

/** The kinds of depth program an object may need in a shadow map: one of each is enough. */
export function casterKind(mesh: Mesh) {
  const [material] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const cut = material && (material.alphaTest > 0 || (material as { alphaMap?: unknown }).alphaMap) ? material.uuid : '';
  return `${(mesh as { isInstancedMesh?: boolean }).isInstancedMesh ? 'i' : ''}${(mesh as { isSkinnedMesh?: boolean }).isSkinnedMesh ? 's' : ''}|${material?.side}|${material?.shadowSide ?? ''}|${cut}|${(material as { map?: unknown } | undefined)?.map ? 'map' : ''}|${Object.keys(mesh.geometry.attributes).sort().join()}`;
}
