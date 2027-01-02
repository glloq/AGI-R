import * as T from 'three';
import { localSize, orientationMatrix } from '../content/room-edit';
import type { Entity } from '../content/room';
import { patchShader } from './shader-patch';

/**
 * Glass that looks like glass (GRAPHISME-29, docs/257): two slanted strokes of light and a few
 * finger marks, painted once over the panes of the kit. Nothing is mirrored and nothing moves:
 * lit like the room, its own pixels only. On demand (`visuals.ts`). The panes of the fixed things
 * are one draw call; that of a door is its own, and goes with its leaf.
 */
/** Where the glass is on each model: centre, width, height and distance from the middle (shares of its size), one side or both. */
const PANES: Readonly<Record<string, { readonly at: readonly [number, number]; readonly size: readonly [number, number]; readonly out: number; readonly both: boolean }>> = {
  'industrial-window': { at: [0, 0.03], size: [0.94, 0.88], out: 0.05, both: true },
  'glass-door': { at: [0, 0], size: [0.88, 0.84], out: 0.15, both: true },
  'swing-door': { at: [0.15, 0.2], size: [0.13, 0.37], out: 0.3, both: true },
  // Its doors are drawn as frames only: the strokes are their glass.
  'trophy-cabinet': { at: [0, 0.08], size: [0.92, 0.72], out: 0.455, both: false },
};
export const PANED = Object.keys(PANES);
/** Over the glass (m): more than the details of the kit stuck on it. */
const OVER = 0.0025;

const FRAGMENT = /* glsl */ `
vec2 agiOn = vAgiPane.xy;
float agiSlant = agiOn.x + agiOn.y * 0.55 + vAgiPane.z;
float agiRow = fract( agiSlant / 1.15 );
float agiStroke = smoothstep( 0.0, 0.02, agiRow ) * smoothstep( 0.2, 0.17, agiRow ) + 0.7 * smoothstep( 0.24, 0.25, agiRow ) * smoothstep( 0.3, 0.29, agiRow );
// Finger marks: small ovals in a loose group, fainter than the strokes.
vec2 agiCell = floor( agiOn / 0.055 ), agiIn = fract( agiOn / 0.055 ) - 0.5;
float agiDraw = fract( sin( dot( agiCell + floor( vAgiPane.z * 40.0 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
float agiPatch = smoothstep( 0.55, 0.9, sin( agiOn.x * 5.1 + vAgiPane.z * 9.0 ) * 0.5 + sin( agiOn.y * 4.3 + vAgiPane.z * 5.0 ) * 0.5 + 0.25 );
vec2 agiShift = fract( agiDraw * vec2( 37.0, 91.0 ) ) - 0.5;
float agiMark = step( 0.72, agiDraw ) * agiPatch * smoothstep( 0.24, 0.1, length( ( agiIn + agiShift * 0.5 ) * vec2( 1.5, 1.0 ) ) );
diffuseColor.a *= ( 0.3 * agiStroke + 0.22 * agiMark );
`;

export class Panes {
  /** The panes of what never moves, all together. */
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;
  /** One for each thing that moves, in its own frame. */
  readonly leaves = new Map<string, T.Mesh>();
  private readonly material = new T.MeshLambertMaterial({ color: 0xcfeaf2, transparent: true, depthWrite: false });
  count = 0;

  /** `moves`: what is drawn on its own. */
  constructor(entities: readonly Entity[], moves: (entity: Entity) => boolean) {
    this.material.name = 'panes';
    patchShader(this.material, 'agiPanes', '#include <color_fragment>', shader => {
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute vec3 agiPane;\nvarying vec3 vAgiPane;\nvoid main() {\n  vAgiPane = agiPane;');
      shader.fragmentShader = `varying vec3 vAgiPane;\n${shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT}`)}`;
    });
    const fixed = this.sheet();
    for (const entity of entities) {
      const pane = PANES[entity.model ?? ''];
      if (!pane || entity.surface) continue;
      this.count++;
      if (moves(entity)) {
        const own = this.sheet();
        own.add(entity, pane, new T.Matrix4());
        this.leaves.set(entity.id, own.mesh());
        continue;
      }
      const m = orientationMatrix(entity), frame = new T.Matrix4().set(m[0]!, m[1]!, m[2]!, 0, m[3]!, m[4]!, m[5]!, 0, m[6]!, m[7]!, m[8]!, 0, 0, 0, 0, 1);
      fixed.add(entity, pane, new T.Matrix4().makeRotationY((entity.angle ?? 0) * Math.PI / 180).multiply(frame).setPosition(...entity.position));
    }
    this.mesh = fixed.mesh() as typeof this.mesh;
  }

  private sheet() {
    const positions: number[] = [], normals: number[] = [], panes: number[] = [], index: number[] = [], point = new T.Vector3();
    return {
      add: (entity: Entity, { at, size, out, both }: (typeof PANES)[string], frame: T.Matrix4) => {
        const [w, h, d] = localSize(entity), wide = size[0]! * w, high = size[1]! * h, seed = Math.abs(Math.sin(entity.position[0] * 3.1 + entity.position[2] * 5.3)) * 1.15;
        for (const way of both ? [1, -1] : [1]) {
          const first = positions.length / 3;
          for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
            point.set(at[0] * w + way * x * wide / 2, at[1] * h + y * high / 2, way * (out * d + OVER)).applyMatrix4(frame);
            positions.push(...point.toArray());
            normals.push(...point.set(0, 0, way).transformDirection(frame).toArray());
            panes.push(x * wide / 2, y * high / 2, seed);
          }
          index.push(first, first + 1, first + 2, first, first + 2, first + 3);
        }
      },
      mesh: () => {
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
        geometry.setAttribute('agiPane', new T.Float32BufferAttribute(panes, 3));
        geometry.setIndex(index);
        geometry.computeBoundingSphere();
        const mesh = new T.Mesh(geometry, this.material);
        mesh.name = 'panes';
        mesh.renderOrder = 1;
        mesh.raycast = () => undefined;
        return mesh;
      },
    };
  }

  dispose() {
    for (const mesh of [this.mesh, ...this.leaves.values()]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    this.material.dispose();
  }
}
