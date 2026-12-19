import * as T from 'three';
import type { GlowDot } from './tube-mesh';

/**
 * The night lights of the glowing lines as sprites (lot LUMIERE-2, greg's note 31: « un seul sprite
 * face caméra par point lumineux »). Each light is one quad turned to the camera in the vertex
 * shader: 4 vertices and 2 triangles instead of a little cylinder of 18 vertices and 16 triangles,
 * every light of a mesh in one draw call, no instancing (the quads of a level are one plain buffer).
 * Opaque and written in the depth buffer (a disc cut out by `discard`): no blending, no sorting, no
 * pass of its own; unlit like the strips, it shows its colour in the dark as in full light.
 */

/** Triangles of one night light. */
export const DOT_TRIANGLES = 2;

const VERTEX = /* glsl */ `
attribute vec3 agiCorner;
varying vec2 vAgiUv;
varying vec3 vAgiColor;
void main() {
  vAgiUv = agiCorner.xy;
  vAgiColor = color;
  float radius = agiCorner.z;
  vec4 centre = modelViewMatrix * vec4(position, 1.0);
  // Brought towards the eye by its radius: the wall it stands on never cuts the disc in half.
  float pull = min(radius, max(0.0, -centre.z - 0.05));
  centre.xyz += normalize(-centre.xyz) * pull;
  centre.xy += agiCorner.xy * radius;
  gl_Position = projectionMatrix * centre;
}`;

const FRAGMENT = /* glsl */ `
varying vec2 vAgiUv;
varying vec3 vAgiColor;
void main() {
  float d2 = dot(vAgiUv, vAgiUv);
  if (d2 >= 1.0) discard;
  // A bright heart, its colour at the rim: the look of a lit dome, with no light of the engine.
  gl_FragColor = vec4(vAgiColor * (0.85 + 0.5 * (1.0 - d2)), 1.0);
  #include <colorspace_fragment>
}`;

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;

/** The geometry of some night lights: the centre at each corner, the corner and the radius aside. */
export function glowDotsGeometry(dots: readonly GlowDot[]) {
  const positions = new Float32Array(dots.length * 12);
  const corners = new Float32Array(dots.length * 12);
  const colors = new Float32Array(dots.length * 12);
  const indices = new Uint32Array(dots.length * 6);
  let largest = 0;
  dots.forEach((dot, index) => {
    largest = Math.max(largest, dot.radius);
    CORNERS.forEach(([u, v], k) => {
      const at = (index * 4 + k) * 3;
      positions.set(dot.at, at);
      corners.set([u, v, dot.radius], at);
      colors.set(dot.color, at);
    });
    const first = index * 4;
    indices.set([first, first + 1, first + 2, first, first + 2, first + 3], index * 6);
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
  geometry.setAttribute('agiCorner', new T.BufferAttribute(corners, 3));
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  // The quads reach a radius past their centres.
  geometry.boundingBox!.expandByScalar(largest);
  if (geometry.boundingSphere) geometry.boundingSphere.radius += largest;
  return geometry;
}

/** The material of the night lights, shared by every mesh of them in a level. */
export function glowDotsMaterial(name = 'glow-dots') {
  const material = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, vertexColors: true, fog: false, toneMapped: false });
  material.name = name;
  return material;
}

/** Some night lights as one mesh (never casting nor taking shadows, never picked). */
export function glowDotsMesh(dots: readonly GlowDot[], material: T.Material, name: string) {
  const mesh = new T.Mesh(glowDotsGeometry(dots), material);
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  return mesh;
}
