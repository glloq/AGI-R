import { Float32BufferAttribute, type BufferGeometry, type MeshStandardMaterial } from 'three';
import type { Entity } from '../content/room';
import { BD_UNIFORM, bdTones } from './bd-tones';
import { patchShader } from './shader-patch';

/**
 * Ink line at the foot of what stands on the floor (lot GR-4, docs/61): walls, doors and objects.
 *
 * The ink outline (rendering/outline.ts) is a hull pushed outwards on screen: at the foot of an
 * object it falls on the floor, which is nearer to the eye there, and the floor hides it. The
 * line under a piece of furniture went missing, and walls have no outline at all.
 *
 * The line is drawn on the object itself instead: the lowest few pixels of its sides are inked
 * by the material that draws them anyway. Each vertex knows its height above the base of its
 * object (one float, `agiFoot`, computed once when the geometry is built); the fragment compares
 * it with the width of the line measured in pixels (`fwidth`). No pass, no draw call, no texture:
 * a few operations per pixel of the inked materials, and a varying.
 *
 * The line has the width of the outline at the same distance (see `INK_GLSL`), so it joins the
 * outline of the sides into one contour. It follows « mode BD » with the flat tones.
 */

/**
 * Per-vertex ink of the edges, four floats (0: that edge takes no ink):
 * - x: height above the base of the object, plus one (the foot line, lot GR-4);
 * - y: distance below the top of a wall face, plus {@link RIM} (the line under the ceiling, GR-7);
 * - z, w: distance from the start and from the end of a wall face along the wall, plus
 *   {@link RIM} (the lines of the room's corners and of the jambs of openings, GR-7).
 * Each is linear on a face: it survives the cutting of large faces (subdivide.ts) exactly.
 */
export const FOOT = 'agiFoot';
export const FOOT_ITEMS = 4;

/**
 * Offset of the edge distances of the walls: a part of a face hidden in the next wall has a
 * negative distance, still above zero once offset (a vertex inside a corner keeps its line linear).
 */
export const RIM = 64;
/** A wall face narrower than this (the end of a wall, a pillar's side) takes no vertical lines (m). */
export const RIM_MIN_FACE = 0.5;
/** Share of the full width of the vertical lines: at a corner each of the two faces draws its own. */
export const RIM_SHARE = 0.6;
/** Snap of the neighbour tests (m). */
const EPS = 0.01;

/**
 * Line width as a share of the full width, by distance to the eye (metres): full up to
 * {@link INK_FULL}, then thinner with the distance, down to {@link INK_FAR} of it. Far objects
 * keep their details visible (lot GR-4). Shared by the outline and the foot line.
 */
export const INK_FULL = 2.5;
export const INK_FAR = 0.2;
export const INK_GLSL = `float agiInkScale( float depth ) { return clamp( ${INK_FULL.toFixed(1)} / max( depth, 0.01 ), ${INK_FAR.toFixed(2)}, 1.0 ); }`;

/** Width of the full line in drawn pixels (the outline sets it with the size of the picture). */
export const inkWidth = { value: 5.5 };

/**
 * Sets `agiFoot` on a geometry centred on its object (base at −`height`/2): the sides get their
 * height above the base, faces turned up or down get none (a low plate would be black on top).
 */
export function setFoot(geometry: BufferGeometry, height: number) {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const data = new Float32Array(position.count * FOOT_ITEMS);
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(normal.getY(i)) < 0.5) data[i * FOOT_ITEMS] = position.getY(i) + height / 2 + 1;
  }
  geometry.setAttribute(FOOT, new Float32BufferAttribute(data, FOOT_ITEMS));
  return geometry;
}

/** Foot value of a position and normal (painted faces, batches). */
export function footOf(y: number, ny: number, height: number) {
  return Math.abs(ny) < 0.5 ? y + height / 2 + 1 : 0;
}

/** A box of the room's shell in world coordinates (walls and pillars, or one of their colliders). */
export interface ShellBox {
  readonly min: readonly [number, number, number];
  readonly max: readonly [number, number, number];
}

type ShellEntity = Pick<Entity, 'structure' | 'position' | 'size' | 'tilt'> & { readonly colliders?: Entity['colliders'] };

/** The boxes of the walls and pillars standing in the room (their colliders when they have some). */
export function shellOf(entities: readonly ShellEntity[]): ShellBox[] {
  const boxes: ShellBox[] = [];
  for (const entity of entities) {
    if ((entity.structure !== 'wall' && entity.structure !== 'pillar') || entity.tilt) continue;
    const { position, size } = entity;
    const parts = entity.colliders ?? [{ min: [0, 0, 0], max: [1, 1, 1] }];
    for (const { min, max } of parts) {
      const at = (axis: number, share: number) => position[axis]! + (share - 0.5) * size[axis]!;
      boxes.push({ min: [at(0, min[0]!), at(1, min[1]!), at(2, min[2]!)], max: [at(0, max[0]!), at(1, max[1]!), at(2, max[2]!)] });
    }
  }
  return boxes;
}

/**
 * The edge ink of a flat wall face (lot GR-7): `positions` in world coordinates (x, y, z per
 * vertex), its outward normal. Returns the y, z, w of `agiFoot` per vertex (see {@link FOOT}).
 *
 * Its ends are where it is seen to end: a wall across one end hides it up to its own side, and
 * the line is drawn there, in the corner of the room. A wall going on in the same plane and a
 * free end (the side of an opening, a piece over a doorway) take no vertical line.
 */
export function rimOf(positions: readonly number[], normal: readonly number[], shell: readonly ShellBox[]): number[] {
  const count = positions.length / 3;
  const out = new Array<number>(count * 3).fill(0);
  if (Math.abs(normal[1]!) >= 0.5 || count === 0) return out;
  // The face's plane is across the axis of its normal; it runs along the other horizontal axis.
  const across = Math.abs(normal[0]!) >= Math.abs(normal[2]!) ? 0 : 2;
  const along = across === 0 ? 2 : 0;
  const side = Math.sign(normal[across]!) || 1;
  let a = Infinity, b = -Infinity, low = Infinity, top = -Infinity, plane = 0;
  for (let i = 0; i < count; i++) {
    a = Math.min(a, positions[i * 3 + along]!);
    b = Math.max(b, positions[i * 3 + along]!);
    low = Math.min(low, positions[i * 3 + 1]!);
    top = Math.max(top, positions[i * 3 + 1]!);
    plane += positions[i * 3 + across]! / count;
  }
  const wide = b - a >= RIM_MIN_FACE;
  let start: number | undefined = a;
  let end: number | undefined = b;
  if (wide) {
    // Distances in front of the face (positive) of a box's two sides across it.
    const reach = (box: ShellBox) => {
      const one = side * (box.min[across]! - plane);
      const two = side * (box.max[across]! - plane);
      return [Math.min(one, two), Math.max(one, two)] as const;
    };
    const tall = (box: ShellBox) => box.min[1]! <= low + EPS && box.max[1]! >= top - EPS;
    // A box standing in front of the face, through its plane, hides the face where it stands:
    // the face's end is a corner of the room there. Only such a corner takes a vertical line
    // (greg, 2026-12-09): a free end (the side of an opening, a piece over a doorway) and a wall
    // going on in the same plane take none. The walls of the plan meet at right angles: a wall
    // across the face is one turned by more than 20°, found once when the decor is built.
    let cornerStart = false;
    let cornerEnd = false;
    for (let moved = true; moved && start < end;) {
      moved = false;
      for (const box of shell) {
        const [near, far] = reach(box);
        if (!(near < EPS && far > EPS) || !tall(box)) continue;
        const from = box.min[along]!, to = box.max[along]!;
        // A wall butting on the end (touching it from beyond) makes the corner as well.
        if (from <= start + EPS && to >= start - EPS) {
          cornerStart = true;
          if (to > start + EPS) { start = to; moved = true; }
        }
        if (to >= end - EPS && from <= end + EPS) {
          cornerEnd = true;
          if (from < end - EPS) { end = from; moved = true; }
        }
      }
    }
    if (start >= end - EPS) return out;
    if (!cornerStart) start = undefined;
    if (!cornerEnd) end = undefined;
  }
  for (let i = 0; i < count; i++) {
    const t = positions[i * 3 + along]!;
    out[i * 3] = top - positions[i * 3 + 1]! + RIM;
    if (wide && start !== undefined) out[i * 3 + 1] = t - start + RIM;
    if (wide && end !== undefined) out[i * 3 + 2] = end - t + RIM;
  }
  return out;
}

const VERTEX_ANCHOR = '#include <begin_vertex>';
const FRAGMENT_ANCHOR = '#include <tonemapping_fragment>';
/** Linear colour of the ink (0x06060a, the colour of the outline). */
const INK = 'vec3( 0.0018, 0.0018, 0.0033 )';

/** Inks the foot of what a material draws, where its geometry carries `agiFoot` (once). */
export function patchFeet(material: MeshStandardMaterial) {
  return patchShader(material, 'agiInkFeet', FRAGMENT_ANCHOR, shader => {
    if (!shader.vertexShader.includes(VERTEX_ANCHOR)) throw new Error(`Three.js : « ${VERTEX_ANCHOR} » introuvable, correctif agiInkFeet non appliqué.`);
    shader.uniforms.agiBdTones = bdTones;
    shader.uniforms.agiInkWidth = inkWidth;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 ${FOOT};\nvarying vec4 vAgiFoot;`)
      .replace(VERTEX_ANCHOR, `${VERTEX_ANCHOR}\n\tvAgiFoot = ${FOOT};`);
    // The flat tones may have declared their uniform already.
    const tones = shader.fragmentShader.includes(BD_UNIFORM) ? '' : `\n${BD_UNIFORM}`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vAgiFoot;\nuniform float agiInkWidth;${tones}\n${INK_GLSL}`)
      // Each edge: its distance in pixels (fwidth) against the line's width; 0 leaves it out.
      // A mesh without the attribute reads ( 0, 0, 0, 1 ): only above 2 does an edge distance count.
      .replace(FRAGMENT_ANCHOR, `const vec4 agiFootOn = vec4( 0.5, 2.0, 2.0, 2.0 );
      if ( agiBdTones > 0.5 && any( greaterThan( vAgiFoot, agiFootOn ) ) ) {
        vec4 agiFootPixel = max( fwidth( vAgiFoot ), vec4( 1e-5 ) );
        vec4 agiFootLine = max( agiInkWidth * agiInkScale( vViewPosition.z ), 1.0 ) * vec4( 1.0, 1.0, ${RIM_SHARE.toFixed(2)}, ${RIM_SHARE.toFixed(2)} ) * agiFootPixel;
        vec4 agiFootKeep = smoothstep( agiFootLine - agiFootPixel, agiFootLine, vAgiFoot - vec4( 1.0, ${RIM.toFixed(1)}, ${RIM.toFixed(1)}, ${RIM.toFixed(1)} ) );
        agiFootKeep = mix( vec4( 1.0 ), agiFootKeep, step( agiFootOn, vAgiFoot ) );
        gl_FragColor.rgb = mix( ${INK}, gl_FragColor.rgb, min( min( agiFootKeep.x, agiFootKeep.y ), min( agiFootKeep.z, agiFootKeep.w ) ) );
      }
      ${FRAGMENT_ANCHOR}`);
  });
}
