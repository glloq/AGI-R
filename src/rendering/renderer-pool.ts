import { WebGLRenderer } from 'three';
import { disposeReflectionEnvironment } from './reflection-environment';
import { resetShadowMaterials } from './shadow-materials';

/**
 * One WebGL renderer (canvas, context, renderer) kept for the whole visit (docs/32 § 6, C5).
 * Every scene change, « Éditer » / « Jouer » and room of the Player used to create a context and
 * destroy the previous one with `forceContextLoss()` (130 to 290 ms of frozen page measured).
 * A view now takes the free renderer, and gives it back when it is disposed: its own geometries,
 * materials and textures are disposed by the view, the context stays.
 *
 * Ownership: at most one renderer waits here, unused. A view that asks while it is in use (the
 * Player builds the next room before freeing the current one) gets a renderer of its own; on
 * release, the first free one is kept and any other is destroyed as before.
 */
interface Entry {
  readonly renderer: WebGLRenderer;
  readonly context: WebGL2RenderingContext;
  /** Read once when the context is created: a later query waits for the GPU to be idle. */
  readonly gpuName: string | undefined;
  readonly textureLimit: number;
}

let free: Entry | undefined;
const busy = new Map<WebGLRenderer, Entry>();
/** The stand-in that the view being built takes (`buildOnGuest`), and all of those lent this way. */
let guest: Entry | undefined;
const guests = new WeakSet<WebGLRenderer>();

/** The renderer of the view on screen (Lab only: play-warmup.ts). */
export const shownRenderer = () => [...busy.keys()].find(renderer => renderer.domElement.isConnected && !renderer.getContext().isContextLost());

/** Builds a view on `standIn`, a stand-in for `real`: the view on screen keeps its renderer. */
export function buildOnGuest<V>(real: WebGLRenderer, standIn: WebGLRenderer, build: () => V): V {
  guest = { ...busy.get(real)!, renderer: standIn };
  guests.add(standIn);
  try { return build(); } finally { guest = undefined; }
}

function destroy({ renderer }: Entry) {
  renderer.domElement.remove();
  disposeReflectionEnvironment(renderer);
  renderer.dispose();
  renderer.forceContextLoss();
}

/** A renderer for a new view: the free one if its context is alive, otherwise a new one. */
export function acquireRenderer(): Entry & { reused: boolean } {
  if (guest) return { ...guest, reused: true };
  const kept = free;
  free = undefined;
  if (kept && !kept.context.isContextLost()) {
    const canvas = kept.renderer.domElement;
    // The canvas comes back as new: no diagnostic of the previous scene stays on it.
    for (const key of Object.keys(canvas.dataset)) delete canvas.dataset[key];
    canvas.removeAttribute('tabindex');
    busy.set(kept.renderer, kept);
    return { ...kept, reused: true };
  }
  if (kept) destroy(kept);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: false, stencil: true });
  if (!context) throw new Error('WebGL 2 est requis pour afficher la salle.');
  const debug = context.getExtension('WEBGL_debug_renderer_info');
  const entry: Entry = {
    renderer: new WebGLRenderer({ canvas, context, stencil: true }), context,
    gpuName: debug ? String(context.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : undefined,
    textureLimit: context.getParameter(context.MAX_TEXTURE_SIZE),
  };
  busy.set(entry.renderer, entry);
  return { ...entry, reused: false };
}

/** Gives a renderer back once its view has disposed its own resources. */
export function releaseRenderer(renderer: WebGLRenderer) {
  if (guests.has(renderer)) return;
  const entry = busy.get(renderer);
  busy.delete(renderer);
  renderer.domElement.remove();
  if (!entry || free || entry.context.isContextLost()) {
    if (entry) destroy(entry);
    else {
      disposeReflectionEnvironment(renderer);
      renderer.dispose();
      renderer.forceContextLoss();
    }
    return;
  }
  // Nothing of the closed scene is drawn any more: no render target, an empty frame state.
  renderer.setRenderTarget(null);
  renderer.info.reset();
  resetShadowMaterials(renderer);
  free = entry;
}

/** Frees the waiting renderer (page hidden for good, back/forward cache). */
export function drainRendererPool() {
  if (free) destroy(free);
  free = undefined;
}

// A page that leaves (or goes to the back/forward cache) keeps no idle WebGL context. The views
// still open release theirs first: their pagehide listeners were registered before this one.
if (typeof window !== 'undefined') window.addEventListener('pagehide', drainRendererPool);
