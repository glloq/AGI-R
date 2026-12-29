import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, type MeshStandardMaterial } from 'three';
import { patchShader } from './shader-patch';

/**
 * R-01's tracks as drawn (lot CHENILLES-1, docs/status/2026-12-29-chenilles-1.md): the belt keeps
 * its few faces, and its links, wheels and rollers are painted by its material, which runs them
 * with the distance driven. The grousers stay real blocks: they are what cuts the outline.
 *
 * Painted by arithmetic, not by a picture: nothing to download, nothing to filter from afar, and
 * the blur of a fast belt is exact at any speed (a box filter of the pattern, see `agiBars`).
 */

/** Grousers around each belt. The links and the holes of the wheels follow their gap. */
export const GROUSERS = 16;
/** Half the way between the two points of the belt whose chord gives a point of a grouser its direction (m): it rounds the edges between facets. */
const GRIP = 0.008;
/** Vertex attribute of the belts: on the run (distance along it, across −1..1, 0), on a flank (z, y from the middle, 1); then the side (0 left, 1 right). */
const TRACK = 'agiTrack';

/** The belt seen from the side: two straight runs and four facets around each end (as modelled). */
export interface BeltLoop { readonly half: number; readonly radius: number; readonly y: number; readonly z: number }

const FACETS = 4;
const facet = (loop: BeltLoop) => 2 * loop.radius * Math.sin(Math.PI / FACETS / 2);
/** Length of the belt along its facets (m). */
export const beltLength = (loop: BeltLoop) => 4 * loop.half + 2 * FACETS * facet(loop);

/** Corners of the belt from the top of the rear end, forwards (−Z) along the top run, round the front, back below: [z, y] from its middle. */
function corners(loop: BeltLoop) {
  const points: [number, number][] = [];
  for (const end of [-1, 1]) {
    for (let k = 0; k <= FACETS; k++) {
      const phi = k * Math.PI / FACETS;
      points.push([end * (loop.half + loop.radius * Math.sin(phi)), -end * loop.radius * Math.cos(phi)]);
    }
  }
  return points;
}

/** The point of the belt at the distance `s` (any value: it repeats), from its middle. */
export function beltPath(loop: BeltLoop) {
  const points = corners(loop);
  const start = points[points.length - 1]!;
  const lengths = points.map((point, i) => { const from = points[i - 1] ?? start; return Math.hypot(point[0] - from[0], point[1] - from[1]); });
  const total = lengths.reduce((sum, length) => sum + length, 0);
  return (s: number, out: { z: number; y: number }) => {
    let left = (s % total + total) % total;
    for (let i = 0; i < points.length; i++) {
      const length = lengths[i]!;
      if (left <= length || i === points.length - 1) {
        const from = points[i - 1] ?? start, to = points[i]!, share = length ? left / length : 0;
        out.z = from[0] + (to[0] - from[0]) * share;
        out.y = from[1] + (to[1] - from[1]) * share;
        return out;
      }
      left -= length;
    }
    return out;
  };
}

/** Tells the material where each vertex of a belt is on its loop. Its faces are flat: a vertex belongs to one of them (its normal). */
export function markBelt(geometry: BufferGeometry, loop: BeltLoop, side: number) {
  const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal');
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const middle = (box.min.x + box.max.x) / 2, width = (box.max.x - box.min.x) / 2;
  const values = new Float32Array(position.count * 4);
  const length = facet(loop), end = FACETS * length;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) - loop.y, z = position.getZ(i) - loop.z;
    const ny = normal.getY(i), nz = normal.getZ(i);
    if (Math.abs(normal.getX(i)) > 0.7) {
      values.set([z, y, 1, side], i * 4);
      continue;
    }
    let s: number;
    if (Math.abs(ny) > 0.98) s = ny > 0 ? loop.half - z : 3 * loop.half + end + z;
    else {
      // Angle of the facet's middle from the start of its end: over the front from the top, over the rear from below.
      const front = nz < 0;
      const k = Math.floor(Math.atan2(Math.abs(nz), front ? ny : -ny) / (Math.PI / FACETS));
      const phi = (k + 0.5) * Math.PI / FACETS;
      // Along the facet, from its middle.
      const away = Math.abs(z) - loop.half, up = front ? y : -y;
      s = 2 * loop.half + (front ? 0 : end + 2 * loop.half) + (k + 0.5) * length + away * Math.cos(phi) - up * Math.sin(phi);
    }
    values.set([s, (position.getX(i) - middle) / width, 0, side], i * 4);
  }
  geometry.setAttribute(TRACK, new Float32BufferAttribute(values, 4));
}

/** Steps along a grouser: it bends with the belt round the ends. */
const STEPS = 4;
/** Its section, from its front foot over its flat top to its rear foot: along the belt (share of its half thickness) and out of it (share of its height). */
const SECTION = [[1, -0.4], [0.55, 1], [-0.55, 1], [-1, -0.4]] as const;

/**
 * The grousers of both belts, in one mesh in the robot's frame. They lie at 45° across the belt
 * (greg 2026-12-29), the two sides mirrored; a straight block that long would stand off the
 * round ends, so each one is laid along the belt again when the belts move.
 */
export class Grousers {
  readonly geometry = new BufferGeometry();
  private readonly position: BufferAttribute;
  private readonly normal: BufferAttribute;
  private readonly path: ReturnType<typeof beltPath>;
  private readonly gap: number;
  private readonly from = { z: 0, y: 0 };
  private readonly to = { z: 0, y: 0 };
  /** Place and direction (outwards, along) of each point of a grouser, rewritten for each one. */
  private readonly points = new Float64Array((STEPS + 1) * SECTION.length * 5);
  private readonly slopes: readonly (readonly [number, number])[];

  /** `width` across the belt, `thickness` measured square to the block, `height` out of the rubber (m). */
  constructor(private readonly loop: BeltLoop, private readonly width: number, private readonly thickness: number, private readonly height: number) {
    this.path = beltPath(loop);
    this.gap = beltLength(loop) / GROUSERS;
    const colors: number[] = [], index: number[] = [];
    // The normal of each face of the section: along the belt, out of it.
    this.slopes = [0, 1, 2].map(k => {
      const [a, b] = [SECTION[k]!, SECTION[k + 1]!];
      const along = (b[0] - a[0]) * thickness / 2, out = (b[1] - a[1]) * height, size = Math.hypot(along, out);
      return [out / size, -along / size] as const;
    });
    for (let block = 0; block < 2 * GROUSERS; block++) {
      // On the right the block is mirrored: its triangles turn the other way.
      const right = block >= GROUSERS;
      const quad = (a: number, b: number, c: number, d: number) => index.push(...(right ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
      for (let k = 0; k < 3; k++) {
        const first = colors.length / 3, shade = k === 1 ? 0.1 : 0.055;
        for (let step = 0; step <= STEPS; step++) for (let edge = 0; edge < 2; edge++) colors.push(shade * 0.92, shade, shade * 1.08);
        for (let step = 0; step < STEPS; step++) quad(first + step * 2, first + step * 2 + 1, first + step * 2 + 3, first + step * 2 + 2);
      }
      for (const end of [0, 1]) {
        const first = colors.length / 3;
        for (let k = 0; k < SECTION.length; k++) colors.push(0.0506, 0.055, 0.0594);
        if (end) quad(first, first + 1, first + 2, first + 3); else quad(first + 3, first + 2, first + 1, first);
      }
    }
    const count = colors.length / 3;
    this.position = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    this.normal = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('normal', this.normal);
    this.geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    this.geometry.setIndex(index);
  }

  /** Lays the blocks of one side with their belt `run` metres round, on their track (its place in the robot's frame, its slope about X). */
  lay(side: number, run: number, track: { readonly x: number; readonly y: number; readonly z: number }, slope: number) {
    const { points, loop, from, to } = this, columns = SECTION.length;
    const mirror = side ? -1 : 1, cos = Math.cos(slope), sin = Math.sin(slope);
    const places = this.position.array, normals = this.normal.array;
    let vertex = side * GROUSERS * (3 * 2 * (STEPS + 1) + 2 * columns) * 3;
    // One corner: its place, and a normal given across the belt, along it and out of it.
    const put = (step: number, column: number, across: number, along: number, out: number) => {
      const p = (step * columns + column) * 5;
      const oz = points[p + 3]!, oy = points[p + 4]!;
      // Along the belt is the outward direction a quarter turn on: (z, y) = (−oy, oz).
      const nz = out * oz - along * oy, ny = out * oy + along * oz;
      places[vertex] = points[p]!; places[vertex + 1] = points[p + 1]!; places[vertex + 2] = points[p + 2]!;
      normals[vertex] = across; normals[vertex + 1] = ny * cos - nz * sin; normals[vertex + 2] = ny * sin + nz * cos;
      vertex += 3;
    };
    for (let block = 0; block < GROUSERS; block++) {
      const middle = block * this.gap + run;
      for (let step = 0; step <= STEPS; step++) {
        const x = (step / STEPS - 0.5) * this.width;
        for (let column = 0; column < columns; column++) {
          const [share, up] = SECTION[column]!;
          const s = middle + x + share * this.thickness * Math.SQRT1_2;
          this.path(s - GRIP, from); this.path(s + GRIP, to);
          const dz = to.z - from.z, dy = to.y - from.y, size = Math.hypot(dz, dy) || 1;
          const oz = dy / size, oy = -dz / size, out = up * this.height;
          const y = loop.y + (from.y + to.y) / 2 + oy * out, z = loop.z + (from.z + to.z) / 2 + oz * out;
          const p = (step * columns + column) * 5;
          points[p] = track.x + mirror * x;
          points[p + 1] = track.y + y * cos - z * sin; points[p + 2] = track.z + y * sin + z * cos;
          points[p + 3] = oz; points[p + 4] = oy;
        }
      }
      for (let k = 0; k < 3; k++) {
        const [along, out] = this.slopes[k]!;
        // At 45°: what goes along the belt goes as much across it.
        for (let step = 0; step <= STEPS; step++) for (let edge = 0; edge < 2; edge++) put(step, k + edge, -mirror * along * Math.SQRT1_2, along * Math.SQRT1_2, out);
      }
      for (const step of [0, STEPS]) for (let column = 0; column < columns; column++) put(step, column, step ? mirror : -mirror, 0, 0);
    }
    this.position.needsUpdate = this.normal.needsUpdate = true;
  }
}

/**
 * How far a belt is drawn to move in one image, for a true way `way` (m). At R-01's full speed a
 * link travels most of the gap to the next one between two images: drawn as it is, the belt
 * seems to stand still or to run backwards. Up to 0.3 of the gap it is exact, then it settles
 * under 0.4: always read forwards, and the blur says the rest.
 */
export function drawnWay(way: number, gap: number) {
  const size = Math.abs(way), exact = 0.3 * gap, room = 0.1 * gap;
  return size <= exact ? way : Math.sign(way) * (exact + room * (1 - Math.exp((exact - size) / room)));
}

/** What the belts' material draws with: how far each belt ran (m), and the length over which it is blurred (m). */
export interface BeltUniforms { readonly run: { value: [number, number] }; readonly blur: { value: [number, number] } }
export const beltUniforms = (): BeltUniforms => ({ run: { value: [0, 0] }, blur: { value: [0, 0] } });

/** The blur of a belt drawn to move by `way` in an image: none at a crawl, half a gap at full speed (the links, two per gap, melt). */
export const beltBlur = (way: number, gap: number) => 0.5 * gap * Math.min(1, Math.abs(way) / (0.4 * gap)) ** 2;

const glsl = (value: number) => value.toFixed(5);

/** Gives the belts' material its links, wheels and rollers. */
export function patchTracks(material: MeshStandardMaterial, loop: BeltLoop, uniforms: BeltUniforms, width: number) {
  const { half, radius } = loop;
  const gap = beltLength(loop) / GROUSERS, end = FACETS * facet(loop);
  const slant = radius * Math.cos(Math.PI / FACETS / 2), cos = Math.cos(Math.PI / FACETS / 2), sin = Math.sin(Math.PI / FACETS / 2);
  const wheel = radius * 0.7, roller = radius * 0.25, band = radius * 0.2;
  patchShader(material, 'agiTracks', '#include <color_fragment>', shader => {
    shader.uniforms.agiTrackRun = uniforms.run;
    shader.uniforms.agiTrackBlur = uniforms.blur;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 ${TRACK};
uniform vec2 agiTrackRun;
uniform vec2 agiTrackBlur;
varying vec3 vAgiTrack;
varying vec2 vAgiTrackRun;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vAgiTrack = ${TRACK}.xyz;
// The links lean at 45° like the grousers, mirrored on the right.
if ( vAgiTrack.z < 0.5 ) vAgiTrack.x += ( ${TRACK}.w < 0.5 ? - ${glsl(width / 2)} : ${glsl(width / 2)} ) * ${TRACK}.y;
vAgiTrackRun = ${TRACK}.w < 0.5 ? vec2( agiTrackRun.x, agiTrackBlur.x ) : vec2( agiTrackRun.y, agiTrackBlur.y );`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vAgiTrack;
varying vec2 vAgiTrackRun;
// Share of [x - w/2, x + w/2] covered by bars [a, b] repeated at every whole number.
float agiBarsTo( float x, float a, float b ) { return floor( x ) * ( b - a ) + clamp( fract( x ) - a, 0.0, b - a ); }
float agiBars( float x, float w, float a, float b ) { return ( agiBarsTo( x + 0.5 * w, a, b ) - agiBarsTo( x - 0.5 * w, a, b ) ) / w; }
// Paints a wheel: a steel disc, a dark ring under its rim, holes that turn with the belt, a hub.
vec3 agiWheel( vec3 under, vec2 at, float size, float holes, vec2 run, float px ) {
  float d = length( at );
  if ( d > size + px ) return under;
  float turn = ( atan( - at.x, at.y ) - run.x / size ) * holes / 6.28318;
  // Its width along the turn: the pixel's, and the blur's.
  float wide = ( px / max( d, 0.001 ) + run.y / size ) * holes / 6.28318;
  float hole = holes > 0.0 ? agiBars( turn, max( wide, 0.02 ), 0.25, 0.75 ) * smoothstep( px, - px, abs( d - 0.62 * size ) - 0.17 * size ) : 0.0;
  vec3 steel = mix( vec3( 0.105, 0.12, 0.135 ), vec3( 0.2, 0.22, 0.24 ), smoothstep( - px, px, d - 0.86 * size ) );
  steel = mix( steel, vec3( 0.012, 0.014, 0.017 ), hole );
  steel = mix( steel, vec3( 0.26, 0.28, 0.3 ), smoothstep( px, - px, d - 0.26 * size ) );
  return mix( under, steel, smoothstep( px, - px, d - size ) );
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  const vec3 rubber = vec3( 0.03, 0.034, 0.039 );
  const vec3 worn = vec3( 0.052, 0.058, 0.065 );
  const vec3 dark = vec3( 0.007, 0.008, 0.010 );
  if ( vAgiTrack.z < 0.5 ) {
    // The run: a hinge between two grousers, windows of the drive teeth in the middle, smooth edges.
    float x = ( vAgiTrack.x - vAgiTrackRun.x ) / ${glsl(gap)};
    float w = max( fwidth( vAgiTrack.x ), vAgiTrackRun.y ) / ${glsl(gap)} + 0.001;
    float u = abs( vAgiTrack.y ), pu = fwidth( vAgiTrack.y );
    float hinge = agiBars( x, w, 0.46, 0.54 );
    float teeth = agiBars( 2.0 * x, 2.0 * w, 0.32, 0.68 ) * smoothstep( pu, - pu, u - 0.13 );
    diffuseColor.rgb = mix( rubber, worn, smoothstep( - pu, pu, u - 0.88 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, dark, max( hinge, teeth ) );
  } else {
    // A flank: the edge of the belt around the wheels, seen in a dark case.
    vec2 p = vAgiTrack.xy;
    float px = 0.75 * length( vec2( length( dFdx( p ) ), length( dFdy( p ) ) ) );
    vec2 q = vec2( abs( p.x ) - ${glsl(half)}, abs( p.y ) );
    float inside = min( ${glsl(radius)} - q.y, ${glsl(slant)} - max( q.x * ${glsl(cos)} + q.y * ${glsl(sin)}, q.x * ${glsl(sin)} + q.y * ${glsl(cos)} ) );
    float along = q.x < 0.0 ? ( p.y > 0.0 ? ${glsl(half)} - p.x : ${glsl(3 * half + end)} + p.x )
      : p.x < 0.0 ? ${glsl(2 * half)} + ${glsl(end / Math.PI)} * atan( q.x, p.y ) : ${glsl(4 * half + end)} + ${glsl(end / Math.PI)} * atan( q.x, - p.y );
    float x = 2.0 * ( along - vAgiTrackRun.x ) / ${glsl(gap)};
    float w = 2.0 * max( 1.5 * px, vAgiTrackRun.y ) / ${glsl(gap)} + 0.001;
    // The frame that carries the rollers, between the two end wheels.
    vec3 case_ = mix( dark, vec3( 0.045, 0.05, 0.057 ), smoothstep( px, - px, abs( p.y - ${glsl(radius * 0.1)} ) - ${glsl(radius * 0.2)} ) * step( q.x, 0.0 ) );
    float near = clamp( floor( p.x / ${glsl(half * 0.46)} + 0.5 ), -1.0, 1.0 ) * ${glsl(half * 0.46)};
    case_ = agiWheel( case_, vec2( p.x - near, p.y + ${glsl(radius - band - roller)} ), ${glsl(roller)}, 0.0, vAgiTrackRun, px );
    case_ = agiWheel( case_, vec2( p.x - sign( p.x ) * ${glsl(half)}, p.y ), ${glsl(wheel)}, 5.0, vAgiTrackRun, px );
    vec3 edge = mix( worn, dark, agiBars( x, w, 0.42, 0.58 ) * smoothstep( px, - px, ${glsl(band * 0.45)} - inside ) );
    diffuseColor.rgb = mix( case_, edge, smoothstep( px, - px, inside - ${glsl(band)} ) );
  }
}`);
  });
}
