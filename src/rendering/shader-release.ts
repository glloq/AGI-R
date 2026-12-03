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
