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
 * An edge that also takes the soft shade of a corner is offset by {@link SHADE} instead.
 * Each is linear on a face: it survives the cutting of large faces (subdivide.ts) exactly.
 */
export const FOOT = 'agiFoot';
export const FOOT_ITEMS = 4;

/**
 * Offset of the edge distances of the walls: a part of a face hidden in the next wall has a
 * negative distance, still above zero once offset (a vertex inside a corner keeps its line linear).
 */
export const RIM = 64;
/**
 * Offset of an edge distance that also takes the soft shade of the room's corners (COINS-1,
 * docs/171): where a wall meets another wall, the floor or the ceiling. The other edges keep their
 * line only: the side of a doorway is no corner. Far above any distance offset by {@link RIM}.
 */
export const SHADE = 256;
/** Above this, a value of `agiFoot` carries {@link SHADE} (a wall face is at most 128 m long). */
const SHADE_ON = 192;
/** How far the shade reaches from a corner or the ceiling, and from the floor (m). */
const SHADE_REACH = 0.5;
const SHADE_REACH_FOOT = 0.33;
/** Light left at the very edge, and at the least where several edges meet: a clue is never hidden. */
const SHADE_EDGE = 0.65;
const SHADE_LEAST = 0.5;
/** The edges of a wall face that take the shade (`KitLibrary` decides, from the room). */
export interface EdgeShade { readonly foot: boolean; readonly top: boolean; readonly corners: boolean }

/** A wall face narrower than this (the end of a wall, a pillar's side) takes no vertical lines (m). */
export const RIM_MIN_FACE = 0.5;
/** Share of the full width of the vertical lines: at a corner each of the two faces draws its own. */
export const RIM_SHARE = 0.6;
/** Snap of the neighbour tests (m). */
const EPS = 0.01;
/** How far under the foot of a slanted wall the wall it goes on into may start: the slab of a duct (m). */
const SLANT_GAP = 0.055;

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

type ShellEntity = Pick<Entity, 'structure' | 'position' | 'size' | 'tilt'> & { readonly id?: string; readonly colliders?: Entity['colliders']; readonly shear?: Entity['shear'] };

/**
 * The boxes of the walls and pillars standing in the room (their colliders when they have some),
 * and of the lintels over the doorways (not the frames, lintels with colliders): a lintel goes on
 * from the wall in its plane, over the side of the doorway only (RENDU-1b).
 */
export function shellOf(entities: readonly ShellEntity[]): ShellBox[] {
  const boxes: ShellBox[] = [];
  for (const entity of entities) {
    const lintel = entity.structure === 'lintel' && !entity.colliders;
    if ((entity.structure !== 'wall' && entity.structure !== 'pillar' && !lintel) || entity.tilt) continue;
    const { position, size } = entity;
    if (entity.shear) {
      boxes.push(...shearEnds(position, size, entity.shear));
      continue;
    }
    const parts = entity.colliders ?? [{ min: [0, 0, 0], max: [1, 1, 1] }];
    for (const { min, max } of parts) {
      const at = (axis: number, share: number) => position[axis]! + (share - 0.5) * size[axis]!;
      boxes.push({ min: [at(0, min[0]!), at(1, min[1]!), at(2, min[2]!)], max: [at(0, max[0]!), at(1, max[1]!), at(2, max[2]!)] });
    }
  }
  return boxes;
}

/** A wall lower than this (the side of a duct, a low partition) takes no soft shade: it would be all shade. */
const SHADE_MIN_WALL = 1.5;
/** Gap between the top of a wall and the slab over it (m). */
const CEILING_GAP = 0.1;

/** The slabs a wall can stand under: ceilings, and floors of the storeys above. */
export const ceilingsOf = <T extends ShellEntity>(entities: readonly T[]) => entities.filter(entity => (entity.structure === 'ceiling' || entity.structure === 'floor') && !entity.tilt);

/** The piece of wall under a window goes on from the wall beside it: same shade, whatever its height. */
const underWindow = (id?: string) => id?.startsWith('plan-sill-') ?? false;

/** The edges of a wall that take the soft shade; under no slab, its top takes none (undefined: no edge). */
export function edgeShade({ id, structure, position, size, shear }: ShellEntity, foot: boolean, ceilings: readonly ShellEntity[]): EdgeShade | undefined {
  if (shear || (size[1] < SHADE_MIN_WALL && structure !== 'lintel' && !underWindow(id))) return undefined;
  const top = position[1] + size[1] / 2;
  const over = (slab: ShellEntity) => Math.abs(slab.position[1] - slab.size[1] / 2 - top) <= CEILING_GAP
    && [0, 2].every(axis => Math.abs(slab.position[axis]! - position[axis]!) <= (slab.size[axis]! + size[axis]!) / 2 + EPS);
  return { foot, top: ceilings.some(over), corners: true };
}

/**
 * A slanted piece (a sloping duct's wall, CONDUITS-13) seen by its neighbours: a thin slice at each
 * end, as high as it is there. Its upright box cut their faces in bands and drew broken lines.
 */
function shearEnds(position: Entity['position'], size: Entity['size'], shear: NonNullable<Entity['shear']>): ShellBox[] {
  const axis = shear.axis === 'x' ? 0 : 2;
  const [low, high] = [shear.rise, shear.top ?? shear.rise];
  const base = position[1] - size[1] / 2;
  // Thicker than the snap of the neighbour tests: a flat wall going on into it was never seen to (CONDUITS-28).
  const SLICE = 0.05;
  return ([-1, 1] as const).map(end => {
    const bottom = base + Math.max(0, -low) + (end > 0 ? low : 0);
    const top = position[1] + size[1] / 2 - Math.max(0, high) + (end > 0 ? high : 0);
    const tip = position[axis]! + end * size[axis]! / 2;
    const min: [number, number, number] = [position[0] - size[0] / 2, bottom, position[2] - size[2] / 2];
    const max: [number, number, number] = [position[0] + size[0] / 2, top, position[2] + size[2] / 2];
    min[axis] = end > 0 ? tip - SLICE : tip;
    max[axis] = end > 0 ? tip : tip + SLICE;
    return { min, max };
  });
}

/**
 * The edge ink of a flat wall face (lot GR-7): `positions` in world coordinates (x, y, z per
 * vertex), its outward normal. Returns the y, z, w of `agiFoot` per vertex (see {@link FOOT}).
 *
 * Its ends are where it is seen to end: a wall across one end hides it up to its own side, and
 * the line is drawn there, in the corner of the room. A free end (the side of a doorway or of an
 * opening) takes its line too (RENDU-1b); only a wall going on in the same plane takes none.
 * `shade`: the edges that take the soft shade too; an end takes it at a corner, never when free.
 * `slanted`: the face of a sloping duct, no rectangle.
 */
export function rimOf(positions: readonly number[], normal: readonly number[], shell: readonly ShellBox[], ceiling?: number, shade?: EdgeShade, slanted = false): number[] {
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
  let cornerStart = false;
  let cornerEnd = false;
  if (wide) {
    // Distances in front of the face (positive) of a box's two sides across it.
    const reach = (box: ShellBox) => {
      const one = side * (box.min[across]! - plane);
      const two = side * (box.max[across]! - plane);
      return [Math.min(one, two), Math.max(one, two)] as const;
    };
    const tall = (box: ShellBox) => box.min[1]! <= low + EPS && box.max[1]! >= top - EPS;
    // A box standing in front of the face, through its plane, hides the face where it stands:
    // the face's end is a corner of the room there, and its line is drawn at the corner. The walls
    // of the plan meet at right angles: a wall across the face is one turned by more than 20°,
    // found once when the decor is built.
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
    // A free end is an edge of the wall too (RENDU-1b, greg 2026-12-17): the side of a doorway or
    // of an opening takes its line, like the corner. Only a wall going on in the same plane, as
    // high as the face (a seam between two pieces), leaves it out: the piece over a doorway or
    // under a duct does not hide the side of the opening.
    // (A face cut in bands, `rimCuts`, finds the piece over a doorway as high as its band.)
    // A slanted face (CONDUITS-28) has its own heights at each end: the duct goes on there, a slab's
    // thickness apart at most where it comes down on a floor.
    const endHeights = (at: number) => {
      let [from, to] = [Infinity, -Infinity];
      for (let i = 0; i < count; i++) {
        if (Math.abs(positions[i * 3 + along]! - at) > EPS) continue;
        from = Math.min(from, positions[i * 3 + 1]!);
        to = Math.max(to, positions[i * 3 + 1]!);
      }
      return [from, to] as const;
    };
    const goesOn = (box: ShellBox, at: number) => {
      const [near, far] = reach(box);
      if (!(near < -EPS && Math.abs(far) <= EPS)) return false;
      if (!slanted) return tall(box);
      const [from, to] = endHeights(at);
      return box.min[1]! <= from + SLANT_GAP && box.max[1]! >= to - EPS;
    };
    if (!cornerStart && shell.some(box => goesOn(box, a) && box.min[along]! < a - EPS && box.max[along]! >= a - EPS)) start = undefined;
    if (!cornerEnd && shell.some(box => goesOn(box, b) && box.max[along]! > b + EPS && box.min[along]! <= b + EPS)) end = undefined;
  }
  const offset = (shaded: boolean | undefined) => (shaded ? SHADE : RIM);
  for (let i = 0; i < count; i++) {
    const t = positions[i * 3 + along]!;
    out[i * 3] = (ceiling ?? top) - positions[i * 3 + 1]! + offset(shade?.top);
    if (wide && start !== undefined) out[i * 3 + 1] = t - start + offset(shade?.corners && cornerStart);
    if (wide && end !== undefined) out[i * 3 + 2] = end - t + offset(shade?.corners && cornerEnd);
  }
  return out;
}

/** The horizontal axis a vertical face runs along (x or z), from its normal. */
const alongOf = (normal: readonly number[]) => (Math.abs(normal[0]!) >= Math.abs(normal[2]!) ? 2 : 0);

/**
 * Heights where a wall face must be cut for its end lines (RENDU-1b): beside the end, a piece
 * going on in the same plane over part of the height only (the lintel over a doorway, the wall
 * over or under a duct's hole). The side of the opening takes its line below, the wall goes on
 * above without one: each band of the face measures its ends on its own (`rimOf`).
 */
export function rimCuts(positions: readonly number[], normal: readonly number[], shell: readonly ShellBox[]): number[] {
  const count = positions.length / 3;
  if (Math.abs(normal[1]!) >= 0.5 || count === 0) return [];
  const along = alongOf(normal);
  const across = along === 2 ? 0 : 2;
  const side = Math.sign(normal[across]!) || 1;
  let a = Infinity, b = -Infinity, low = Infinity, top = -Infinity, plane = 0;
  for (let i = 0; i < count; i++) {
    a = Math.min(a, positions[i * 3 + along]!);
    b = Math.max(b, positions[i * 3 + along]!);
    low = Math.min(low, positions[i * 3 + 1]!);
    top = Math.max(top, positions[i * 3 + 1]!);
    plane += positions[i * 3 + across]! / count;
  }
  if (b - a < RIM_MIN_FACE) return [];
  const cuts = new Set<number>();
  for (const box of shell) {
    const one = side * (box.min[across]! - plane);
    const two = side * (box.max[across]! - plane);
    if (!(Math.min(one, two) < -EPS && Math.abs(Math.max(one, two)) <= EPS)) continue;
    const beside = (box.max[along]! >= a - EPS && box.min[along]! < a - EPS) || (box.min[along]! <= b + EPS && box.max[along]! > b + EPS);
    if (!beside) continue;
    for (const y of [box.min[1]!, box.max[1]!]) if (y > low + EPS && y < top - EPS) cuts.add(Math.round(y * 1000) / 1000);
  }
  return [...cuts].sort((x, y) => x - y);
}

/**
 * A flat vertical face (`positions` and `uvs` of its triangles) cut at the heights `cuts`: one
 * copy per band, its texture placed as on the whole face (the face is a rectangle, its UVs an
 * affine map of its plane).
 */
export function splitBands(positions: readonly number[], uvs: readonly number[], normal: readonly number[], cuts: readonly number[]) {
  const count = positions.length / 3;
  const along = alongOf(normal);
  let low = Infinity, top = -Infinity;
  for (let i = 0; i < count; i++) {
    low = Math.min(low, positions[i * 3 + 1]!);
    top = Math.max(top, positions[i * 3 + 1]!);
  }
  // The affine map (t, y) → uv from three corners not in a line.
  const t = (i: number) => positions[i * 3 + along]!;
  const y = (i: number) => positions[i * 3 + 1]!;
  let map: ((t: number, y: number) => [number, number]) | undefined;
  for (let i = 1; i < count && !map; i++) {
    for (let j = i + 1; j < count && !map; j++) {
      const det = (t(i) - t(0)) * (y(j) - y(0)) - (t(j) - t(0)) * (y(i) - y(0));
      if (Math.abs(det) < 1e-9) continue;
      const solve = (k: number) => {
        const du = uvs[i * 2 + k]! - uvs[k]!, dv = uvs[j * 2 + k]! - uvs[k]!;
        const ct = (du * (y(j) - y(0)) - dv * (y(i) - y(0))) / det;
        const cy = (dv * (t(i) - t(0)) - du * (t(j) - t(0))) / det;
        return (tt: number, yy: number) => uvs[k]! + ct * (tt - t(0)) + cy * (yy - y(0));
      };
      const u = solve(0), v = solve(1);
      map = (tt, yy) => [u(tt, yy), v(tt, yy)];
    }
  }
  const edges = [low, ...cuts.filter(cut => cut > low && cut < top), top];
  const bands: { positions: number[]; uvs: number[] }[] = [];
  for (let k = 0; k + 1 < edges.length; k++) {
    const from = edges[k]!, to = edges[k + 1]!;
    const bandPositions = [...positions];
    const bandUvs = [...uvs];
    for (let i = 0; i < count; i++) {
      const height = y(i) <= low + EPS ? from : to;
      bandPositions[i * 3 + 1] = height;
      if (map) [bandUvs[i * 2], bandUvs[i * 2 + 1]] = map(t(i), height);
    }
    bands.push({ positions: bandPositions, uvs: bandUvs });
  }
  return bands;
}

const VERTEX_ANCHOR = '#include <begin_vertex>';
const FRAGMENT_ANCHOR = '#include <tonemapping_fragment>';
/** Linear colour of the ink (0x06060a, the colour of the outline). */
const INK = 'vec3( 0.0018, 0.0018, 0.0033 )';

const SHADE_ANCHOR = '#include <aomap_fragment>';
/**
 * The soft shade of the corners (COINS-1, docs/171): a few operations on the distances the ink line
 * already has. No texture, no pass, no data more. It dims the light the wall receives, not what it
 * emits; it does not depend on the « mode BD ».
 */
const CORNER_SHADE = `{
  vec4 agiNear = clamp( ( vAgiFoot - ${SHADE.toFixed(1)} ) * vec4( ${(1 / SHADE_REACH_FOOT).toFixed(3)}, vec3( ${(1 / SHADE_REACH).toFixed(3)} ) ), 0.0, 1.0 );
  agiNear = mix( vec4( 1.0 ), ${SHADE_EDGE.toFixed(2)} + ${(1 - SHADE_EDGE).toFixed(2)} * agiNear * ( 2.0 - agiNear ), step( ${SHADE_ON.toFixed(1)}, vAgiFoot ) );
  float agiCorner = max( agiNear.x * agiNear.y * agiNear.z * agiNear.w, ${SHADE_LEAST.toFixed(2)} );
  reflectedLight.directDiffuse *= agiCorner;
  reflectedLight.indirectDiffuse *= agiCorner;
}
`;

/**
 * Inks the foot of what a material draws, where its geometry carries `agiFoot` (once).
 * `corners`: a surface of the room, whose walls also take the soft shade of its corners.
 */
export function patchFeet(material: MeshStandardMaterial, corners = false) {
  return patchShader(material, corners ? 'agiInkFeetCorners' : 'agiInkFeet', FRAGMENT_ANCHOR, shader => {
    if (corners) {
      if (!shader.fragmentShader.includes(SHADE_ANCHOR)) throw new Error(`Three.js : « ${SHADE_ANCHOR} » introuvable, ombre des coins non appliquée.`);
      shader.fragmentShader = shader.fragmentShader.replace(SHADE_ANCHOR, `${SHADE_ANCHOR}\n${CORNER_SHADE}`);
    }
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
        vec4 agiFootKeep = smoothstep( agiFootLine - agiFootPixel, agiFootLine, vAgiFoot - mix( vec4( 1.0, vec3( ${RIM.toFixed(1)} ) ), vec4( ${SHADE.toFixed(1)} ), step( ${SHADE_ON.toFixed(1)}, vAgiFoot ) ) );
        agiFootKeep = mix( vec4( 1.0 ), agiFootKeep, step( agiFootOn, vAgiFoot ) );
        gl_FragColor.rgb = mix( ${INK}, gl_FragColor.rgb, min( min( agiFootKeep.x, agiFootKeep.y ), min( agiFootKeep.z, agiFootKeep.w ) ) );
      }
      ${FRAGMENT_ANCHOR}`);
  });
}
