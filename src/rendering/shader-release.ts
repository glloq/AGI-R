import type { WebGLRenderer } from 'three';

/**
 * Three.js deletes the two shaders of a program at its first use only. A program warmed for a set
 * of lights that never came kept them until the room was left, and then until a garbage
 * collection the page does not control: 64 shader objects per room change in « Normal »
 * (docs/engine/11-benchmarks.md § 18). Deleting a shader attached to a program only marks it: the
 * program keeps working and the shader goes with it. Called once the programs are linked: at the
 * end of the warm-up, and after the compilation of the first frame (an edit view never warms).
 */
export function releaseLinkedShaders(renderer: Pick<WebGLRenderer, 'info' | 'getContext'>) {
  const gl = renderer.getContext();
  for (const program of renderer.info.programs ?? []) {
    gl.deleteShader(program.vertexShader);
    gl.deleteShader(program.fragmentShader);
  }
}

/** Programs kept at most by one renderer: about four scenes like Complexe. */
export const KEPT_PROGRAMS = 128;
const kept = new WeakSet<object>();

/**
 * Keeps the linked programs of a view about to close for the rest of the visit. The renderer
 * outlives the views (renderer-pool.ts), but Three.js deletes a program with its last material:
 * coming back to a room linked every shader again, one to two seconds of the opening of Complexe
 * without a graphics card. One use more is counted on each program, once; the next material with
 * the same key finds it. The programs of a ShaderMaterial (their key starts with a number given
 * for the life of the material) would never be found again: they go as before.
 * Called before the materials are disposed. Beyond the limit, the others go as before too.
 */
export function keepPrograms(renderer: { readonly info: Pick<WebGLRenderer['info'], 'programs'> }, limit = KEPT_PROGRAMS) {
  const programs = renderer.info.programs ?? [];
  let count = programs.filter(program => kept.has(program)).length;
  for (const program of programs) {
    if (count >= limit) return;
    if (kept.has(program) || /^\d/.test(program.cacheKey)) continue;
    kept.add(program);
    program.usedTimes++;
    count++;
  }
}
