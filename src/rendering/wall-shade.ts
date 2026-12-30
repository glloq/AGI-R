import type { Camera, Material, Mesh, Scene, Sphere } from 'three';
import type { Room } from '../content/room';

/*
 * What a full wall hides entirely is not drawn (docs/141 § 6). The wall already covered every pixel of it: the picture
 * is the same, without the draw calls. `RoomSight` leaves out whole rooms, on one storey and behind shut doors only;
 * here each object is held against each wall, so an open passage or a second storey changes nothing.
 *
 * Seen from one point, what lies behind a flat rectangle is a cone: a sphere inside its four sides and behind it is
 * hidden for sure. Every doubt leans to « drawn »: a piece of wall between two openings, taken in its middle and a
 * little smaller than it is, never one that moves, turns or was given another shape.
 */

/** Taken off each edge of a wall (m). */
const EDGE = 0.02;
/** From the lens to the face of a wall (m): nearer, the near plane may cut through it. */
const LENS = 0.2;
/** Around an object (m), and for each metre away: its ink line is pushed out on the screen (outline.ts, 5.5 px of 720). */
const AROUND = 0.02;
const INK = 0.02;

/** A wall seen as a rectangle: `axis` (0: x, 2: z) crosses it at `at`, `low` and `high` bound it on the other two. */
export interface Wall { readonly axis: 0 | 2; readonly at: number; readonly half: number; readonly low: number; readonly high: number; readonly bottom: number; readonly top: number }

/** The walls of a plan that nothing can move, open or see through. */
export function fullWalls(entities: Room['entities']): Wall[] {
  return entities.flatMap((entity): Wall[] => {
    const { id, structure, solid, position, size } = entity;
    if (structure !== 'wall' || !/^plan-wall-\d/.test(id) || !solid) return [];
    if (entity.mechanism || entity.model || entity.shape || entity.mesh || entity.angle || entity.tilt || entity.colliders || entity.backstage) return [];
    const axis = size[0] < size[2] ? 0 : 2, along = axis ? 0 : 2;
    const [reach, rise] = [size[along] / 2 - EDGE, size[1] / 2 - EDGE];
    if (reach <= 0.2 || rise <= 0.2) return [];
    return [{ axis, at: position[axis], half: size[axis] / 2, low: position[along] - reach, high: position[along] + reach, bottom: position[1] - rise, top: position[1] + rise }];
  });
}

/** Whether a wall hides a whole sphere from the eye, the walls being cut above `cut`. */
export function behind(wall: Wall, eye: readonly number[], centre: readonly number[], radius: number, cut = Infinity): boolean {
  const { axis, at, half, low, high, bottom } = wall;
  const along = axis ? 0 : 2;
  const away = at - eye[axis]!;
  const far = Math.abs(away);
  if (far < half + LENS) return false;
  const deep = away > 0 ? centre[axis]! - eye[axis]! : eye[axis]! - centre[axis]!;
  if (deep - far < radius) return false;
  // Each side of the cone goes through the eye and an edge of the wall.
  const within = (edge: number, from: number, to: number, way: 1 | -1) => {
    const slope = (edge - from) / far;
    return way * (to - from - slope * deep) >= radius * Math.sqrt(1 + slope * slope);
  };
  const top = Math.min(wall.top, cut - EDGE);
  return within(low, eye[along]!, centre[along]!, 1) && within(high, eye[along]!, centre[along]!, -1)
    && within(bottom, eye[1]!, centre[1]!, 1) && within(top, eye[1]!, centre[1]!, -1);
}

export class WallShade {
  /** Left out of the last picture (diagnostics). */
  hidden = 0;
  private readonly walls: Wall[];
  private readonly left: { readonly mesh: Mesh; readonly mask: number }[] = [];

  /** `entities`: the merged decor, that nothing moves. */
  constructor(entities: Room['entities']) {
    this.walls = fullWalls(entities);
  }

  /**
   * Leaves out of the next render what the walls hide, or the cut of the storey above (`cut`), its matrices being up
   * to date. `shadows`: the shadow maps are drawn again in that render, so what casts one stays in it. Through the
   * layers: the children of a mesh are held against the walls on their own.
   */
  hide(scene: Scene, camera: Camera, sphere: Sphere, shadows: boolean, cut: number) {
    const at = camera.matrixWorld.elements;
    const eye = [at[12]!, at[13]!, at[14]!];
    const centre = [0, 0, 0];
    scene.traverseVisible(object => {
      const mesh = object as Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
      if (!mesh.isMesh || !mesh.frustumCulled || mesh.isInstancedMesh || mesh.isSkinnedMesh || (shadows && mesh.castShadow)) return;
      const material = mesh.material as Material;
      // Drawn over the walls (a mark, a ghost), or with several materials: left alone.
      if (Array.isArray(material) || !material.depthTest) return;
      const { geometry } = mesh;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      sphere.copy(geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld);
      centre[0] = sphere.center.x; centre[1] = sphere.center.y; centre[2] = sphere.center.z;
      const radius = sphere.radius + AROUND + INK * Math.hypot(centre[0] - eye[0]!, centre[1] - eye[1]!, centre[2] - eye[2]!);
      // The cut leaves alone the shaders that do not read the clip planes.
      const gone = centre[1] - radius > cut && !(material as Material & { isShaderMaterial?: boolean }).isShaderMaterial;
      if (!gone && !this.walls.some(wall => behind(wall, eye, centre, radius, cut))) return;
      this.left.push({ mesh, mask: mesh.layers.mask });
      mesh.layers.mask = 0;
    });
    this.hidden = this.left.length;
  }

  /** After the render: everything back as it was. */
  restore() {
    for (const { mesh, mask } of this.left) mesh.layers.mask = mask;
    this.left.length = 0;
  }
}
