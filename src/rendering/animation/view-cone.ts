import * as T from 'three';
import type { FloorPlan } from '../../content/room';
import { roomFloorY, roomRects } from '../../content/room-rects';
import { storeyFloor } from '../room-mask';

/** Opacity of the cone while the camera sees nothing, and while it sees R-01. */
const IDLE = 0.07;
const SEEN = 0.18;
/** Share of that opacity left beyond the camera's range, where the cone goes on to the floor and the walls. */
const BEYOND = 0.35;

/** The box the cone is drawn in: the room of the camera (world, min and max corners). */
export interface ConeBox {
  readonly min: readonly [number, number, number];
  readonly max: readonly [number, number, number];
}

/**
 * The box of the room a camera hangs in (pure): the rectangle of its room around it, from the
 * floor of its storey to its ceiling, a few centimetres out so that the cone touches them.
 */
export function coneBox(plan: FloorPlan | undefined, at: readonly number[]): ConeBox | undefined {
  if (!plan) return undefined;
  const [x = 0, y = 0, z = 0] = at;
  const SLACK = 0.03;
  let best: ConeBox | undefined;
  for (const room of plan.rooms) {
    const floor = storeyFloor(plan, room.storey ?? 0) + roomFloorY(room);
    const top = floor + (room.height ?? plan.height ?? 2.6);
    if (y < floor - 0.2 || y > top + 0.2) continue;
    const rect = roomRects(room).find(item => x >= item.x && x <= item.x + item.width && z >= item.z && z <= item.z + item.depth);
    if (!rect) continue;
    best = { min: [rect.x - SLACK, floor - SLACK, rect.z - SLACK], max: [rect.x + rect.width + SLACK, top + SLACK, rect.z + rect.depth + SLACK] };
    break;
  }
  return best;
}

/**
 * Field of view of a surveillance camera (docs/engine/29): an open translucent cone from the lens
 * along the head's front. It follows the head's pose; it writes no depth and casts no shadow.
 * In its room (lot OUTILS-3, note 39 of greg) it goes on to the floor and the walls, cut by the
 * room's box in its shader (no ray, no extra pass), fainter beyond the range at which the camera
 * sees R-01: it no longer stops in the air in front of the player. Without a room: the range.
 */
export class ViewCone {
  readonly mesh: T.Mesh;
  private readonly material: T.MeshBasicMaterial;
  private seen = false;
  private readonly apex = new T.Vector3();

  constructor(range: number, halfAngle: number, color = 0xff3b30, box?: ConeBox) {
    // Long enough to cross its room from any corner.
    const length = box ? Math.max(range, Math.hypot(box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2])) : range;
    const geometry = new T.ConeGeometry(length * Math.tan(halfAngle), length, 24, 1, true);
    // Apex at the lens, opening along +z (the head's front).
    geometry.translate(0, -length / 2, 0);
    geometry.rotateX(-Math.PI / 2);
    this.material = new T.MeshBasicMaterial({ color, transparent: true, opacity: IDLE, depthWrite: false, side: T.DoubleSide });
    if (box) {
      const uniforms = {
        agiConeApex: { value: this.apex },
        agiConeMin: { value: new T.Vector3(...box.min) },
        agiConeMax: { value: new T.Vector3(...box.max) },
        agiConeRange: { value: range },
      };
      this.material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vAgiConeWorld;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvAgiConeWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vAgiConeWorld;\nuniform vec3 agiConeApex;\nuniform vec3 agiConeMin;\nuniform vec3 agiConeMax;\nuniform float agiConeRange;')
          .replace('#include <opaque_fragment>', `if ( any( lessThan( vAgiConeWorld, agiConeMin ) ) || any( greaterThan( vAgiConeWorld, agiConeMax ) ) ) discard;
diffuseColor.a *= distance( vAgiConeWorld, agiConeApex ) > agiConeRange ? ${BEYOND.toFixed(2)} : 1.0;
#include <opaque_fragment>`);
      };
      this.material.customProgramCacheKey = () => 'agi-view-cone';
    }
    this.mesh = new T.Mesh(geometry, this.material);
    this.mesh.name = 'view-cone';
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.renderOrder = 2;
  }

  /** Follows the head; returns true when the picture changed. */
  update(object: T.Object3D, visible: boolean, seen: boolean) {
    let changed = this.mesh.visible !== visible || this.seen !== seen ||
      !this.mesh.position.equals(object.position) || !this.mesh.quaternion.equals(object.quaternion);
    this.mesh.visible = visible;
    this.mesh.position.copy(object.position);
    this.mesh.quaternion.copy(object.quaternion);
    this.apex.copy(object.position);
    if (this.seen !== seen) {
      this.seen = seen;
      this.material.opacity = seen ? SEEN : IDLE;
      changed = true;
    }
    return changed;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
