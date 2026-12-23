import { PMREMGenerator, type Texture, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * Prefiltered reflection environment of the « Qualité » profile. It is the same for every room,
 * so it belongs to the renderer and lives as long as it does (the visit, ADR 0036), not to a view.
 *
 * Built per view, it cost each room a frozen page while the graphics process filtered it (1.4 s
 * in software rendering) and leaked its render target: a view could only dispose the texture,
 * which frees nothing for a render target (36 framebuffers and 4 Mio per room, measured in
 * docs/engine/11 § 8).
 */
const targets = new WeakMap<WebGLRenderer, WebGLRenderTarget>();

/** The environment of this renderer, built at the first call. */
export function reflectionEnvironment(renderer: WebGLRenderer): Texture {
  let target = targets.get(renderer);
  if (!target) {
    const generator = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    target = generator.fromScene(room, 0.04);
    // The generator and the studio scene only served the capture: their targets, geometries and
    // materials go now, the filtered result stays.
    generator.dispose();
    room.dispose();
    targets.set(renderer, target);
  }
  return target.texture;
}

/** Whether this renderer already holds its environment (a later view gets it for free). */
export function hasReflectionEnvironment(renderer: WebGLRenderer) {
  return targets.has(renderer);
}

/** The same environment for a stand-in of this renderer (play-warmup.ts). */
export function shareReflectionEnvironment(from: WebGLRenderer, to: WebGLRenderer) {
  const target = targets.get(from);
  if (target) targets.set(to, target);
}

/** Frees the environment with its renderer. */
export function disposeReflectionEnvironment(renderer: WebGLRenderer) {
  targets.get(renderer)?.dispose();
  targets.delete(renderer);
}
