import { SRGBColorSpace, WebGLRenderTarget, type Camera, type Object3D, type Scene, type WebGLRenderer } from 'three';
import type { GraphicsProfile } from '../core/graphics-profiles';
import type { Room } from '../content/room';
import { defaultOrbit } from '../runtime/orbit-camera';
import { World } from '../runtime/world';
import { inkWidth } from './ink-feet';
import { hasReflectionEnvironment, reflectionEnvironment, shareReflectionEnvironment } from './reflection-environment';
import { buildOnGuest, shownRenderer } from './renderer-pool';
import { RobotPhoto } from './robot-photo';
import { roomMaskUniforms } from './room-mask';
import { resetShadowMaterials } from './shadow-materials';
import { View } from './view';

/**
 * The shader programs of « Tester », linked while the author is thinking (docs/154, Lab only).
 *
 * The edit view (work light, simple look) uses other programs than the game: the first test of a
 * visit linked some forty of them and waited, the next ones find them kept (`keepPrograms`). Here a
 * play view of the room is built off screen on the edit view's own renderer, its programs are
 * linked a few at a time, then it is disposed: only the programs stay. It draws nothing, and the
 * test that follows builds its own view and its own world as before.
 */

/** A slice of work never lasts longer than this, one object aside (ms). */
const SLICE_MS = 8;
/** The beta robot arrives by itself; without it after this long, its programs wait for the test (ms). */
const ROBOT_WAIT_MS = 8000;

const wait = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); });
type Program = { isReady(): boolean; getUniforms(): unknown };

/** A copy of the uniforms shared by every view, and what puts it back. Exported for the tests. */
export function holdSharedUniforms(uniforms: Record<string, { value: unknown }> = { ...roomMaskUniforms, inkWidth }) {
  const saved = Object.values(uniforms).map(uniform => {
    const value = uniform.value as { clone?(): unknown; copy?(from: unknown): unknown; isTexture?: boolean } | Float32Array | number | null;
    if (value instanceof Float32Array) {
      const copy = value.slice();
      return () => { value.set(copy); uniform.value = value; };
    }
    if (value && typeof value === 'object' && !value.isTexture && value.clone) {
      const copy = value.clone();
      return () => { value.copy!(copy); uniform.value = value; };
    }
    return () => { uniform.value = value; };
  });
  return () => { for (const restore of saved) restore(); };
}

/** What decides the programs of a room: a change of its lights or of its plan changes them all. */
export function warmupKey(room: Room, profile: string) {
  const lamps = room.entities.flatMap(({ position, mechanism }) => (mechanism?.type === 'light' || mechanism?.type === 'capsule' ? [[position, mechanism]] : []));
  return JSON.stringify([room.id, profile, room.lighting, room.floorPlan, room.settings?.engine, room.settings?.lightLanguage, lamps]);
}

/**
 * An image the drivers and Three.js take for the screen: same formats, same programs (a plain render
 * target gets programs without tone mapping, in linear colours). The screen itself is never touched.
 */
function screenLikeTarget() {
  const target = new WebGLRenderTarget(16, 16, { stencilBuffer: true, colorSpace: SRGBColorSpace, internalFormat: 'RGBA8', generateMipmaps: false });
  return Object.assign(target, { isXRRenderTarget: true });
}

/**
 * The renderer as the off-screen view sees it: same context, programs and properties, but a canvas
 * of its own (its diagnostics stay off the page), an image of its own, and `compileAsync` replaced.
 */
function guestRenderer(real: WebGLRenderer, target: WebGLRenderTarget, link: (scene: Object3D, camera: Camera) => Promise<void>) {
  const nothing = () => undefined;
  /** Three.js reads these on the renderer itself: the guest's for one call only. */
  const asGuest = <R>(call: () => R): R => {
    const { clippingPlanes, toneMapping } = real;
    const { needsUpdate } = real.shadowMap;
    real.clippingPlanes = guest.clippingPlanes;
    real.toneMapping = guest.toneMapping;
    try { return call(); } finally { Object.assign(real, { clippingPlanes, toneMapping }); real.shadowMap.needsUpdate = needsUpdate; }
  };
  const guest: WebGLRenderer = Object.assign(Object.create(real) as WebGLRenderer, {
    domElement: document.createElement('canvas'),
    clippingPlanes: [],
    setSize: nothing, setPixelRatio: nothing, dispose: nothing, forceContextLoss: nothing,
    compile: (object: Object3D, camera: Camera, scene: Scene) => asGuest(() => real.compile(object, camera, scene)),
    compileAsync: (scene: Object3D, camera: Camera) => link(scene, camera).then(() => scene),
    render: (scene: Object3D, camera: Camera) => asGuest(() => {
      const counts = { ...real.info.render };
      real.setRenderTarget(target);
      try { real.render(scene, camera); } finally {
        real.setRenderTarget(null);
        Object.assign(real.info.render, counts);
      }
    }),
  });
  return guest;
}

/**
 * Links the play programs of `room`. `idle` resolves when the page may be blocked for a moment;
 * `signal` stops everything at once (« Tester », another scene). Resolves to the programs linked.
 */
export async function warmPlayPrograms(room: Room, profile: GraphicsProfile, idle: () => Promise<void>, signal: AbortSignal): Promise<number> {
  const real = shownRenderer();
  if (!real) return 0;
  const target = screenLikeTarget();
  const warmed = new Set<string>();
  const guest = guestRenderer(real, target, (scene, camera) => link(scene as Scene, camera));
  const gone = () => signal.aborted || real.getContext().isContextLost();
  let view: View | undefined;
  let world: World | undefined;
  /** Runs one step of the off-screen view, then puts back what it shares with the edit view. */
  const apart = <R>(step: () => R): R => {
    const restore = holdSharedUniforms();
    try { return step(); } finally { restore(); }
  };
  /** The graphics process done with what was sent: the edit view never waits behind more than one step. */
  const drawn = async () => {
    const gl = real.getContext() as WebGL2RenderingContext;
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return;
    gl.flush();
    while (!gone() && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) await wait(10);
    gl.deleteSync(fence);
  };

  const link = async (scene: Scene, camera: Camera) => {
    // One object per material and kind of mesh: each has its program.
    const kinds = new Map<string, Object3D>();
    const all: Object3D[] = [];
    scene.traverse(object => {
      const { material, isInstancedMesh, isSkinnedMesh } = object as Object3D & { material?: { uuid: string } | { uuid: string }[]; isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
      if (!material) return;
      all.push(object);
      for (const one of [material].flat()) {
        const kind = `${one.uuid}:${isInstancedMesh}${isSkinnedMesh}${object.type}`;
        if (!kinds.has(kind) && !warmed.has(kind)) kinds.set(kind, object);
        warmed.add(kind);
      }
    });
    const parallel = real.extensions.has('KHR_parallel_shader_compile');
    let since = performance.now();
    for (const object of kinds.values()) {
      if (gone()) return;
      const count = real.info.programs?.length ?? 0;
      guest.compile(object, camera, scene);
      for (const program of (real.info.programs ?? []).slice(count) as unknown as Program[]) {
        while (parallel && !gone() && !program.isReady()) await wait(10);
        if (gone()) return;
        program.getUniforms();
      }
      if (performance.now() - since < SLICE_MS) continue;
      await idle();
      since = performance.now();
    }
    // Many drivers finish a program at its first draw only: each kind drawn alone, on a tiny image.
    for (const object of kinds.values()) {
      if (gone()) return;
      if (!object.visible) continue;
      const shown = all.map(one => one.visible);
      const culled = object.frustumCulled;
      for (const one of all) one.visible = false;
      object.visible = true;
      object.traverseAncestors(one => { one.visible = true; });
      object.frustumCulled = false;
      real.shadowMap.needsUpdate = false;
      try { apart(() => guest.render(scene, camera)); } finally {
        all.forEach((one, index) => { one.visible = shown[index]!; });
        object.frustumCulled = culled;
      }
      await drawn();
      await idle();
    }
  };

  const before = real.info.programs?.length ?? 0;
  /** The off-screen view set as its first frame would be, then linked (`link`) or drawn. */
  const stage = (step: 'precompile' | 'draw') => apart(() => {
    view ??= buildOnGuest(real, guest, () => new View(document.createElement('div'), world!, new RobotPhoto(), undefined, undefined, undefined, false, profile));
    const { head, aim: [yaw, pitch, roll] } = world!.body;
    return view[step](world!, defaultOrbit(), 60, 1, 0, false, { firstPerson: false, projecting: false, height: head, yaw, pitch, roll });
  });
  /** At once when stopped: nothing of it is left when the test builds its own view. */
  const close = () => {
    apart(() => view?.dispose());
    // Three.js's own shadow materials hold no picture of it either; its programs are kept.
    if (view) resetShadowMaterials(real);
    target.dispose();
    world?.dispose();
    view = world = undefined;
  };
  signal.addEventListener('abort', close, { once: true });
  try {
    await idle();
    if (gone()) return 0;
    if (!hasReflectionEnvironment(real)) reflectionEnvironment(real);
    shareReflectionEnvironment(real, guest);
    await idle();
    if (gone()) return 0;
    world = new World(room);
    await stage('precompile');
    const limit = performance.now() + ROBOT_WAIT_MS;
    while (!gone() && guest.domElement.dataset.robotSkin === 'loading' && performance.now() < limit) await wait(100);
    await view?.loadEffects(true, world.shoots);
    await idle();
    if (!gone()) await stage('precompile');
    await idle();
    // Its first frame, off screen: what is left (shadow maps) is done too.
    if (!gone()) stage('draw');
    await drawn();
    return (real.info.programs?.length ?? 0) - before;
  } finally {
    signal.removeEventListener('abort', close);
    close();
  }
}
