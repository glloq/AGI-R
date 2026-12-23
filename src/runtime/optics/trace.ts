import { intersectTurnedBox } from '../../core/segment';
import { mirrorHit, type OpticalElement, type OpticalSource } from './elements';
import { isDark, matches, multiply, type Rgb } from './spectrum';
import { add, dot, normalize, reflect, scale, sub, type Vec3 } from './vec';

const EPSILON = 1e-4;

/** Bounds that keep the trace cheap and finite, the same in every graphics profile. */
export const OPTICAL_LIMITS = {
  /** Reflections on one path (historical value of the optics lab). */
  reflections: 4,
  /** Interactions (reflections, filters) of one path before it is cut. */
  interactions: 8,
  /** Half-width of a laser beam at its source (metres): the reference of concentration 1. */
  beamRadius: 0.01,
  /** Narrowest beam: a focus concentrates the light 16 times at most (no singularity). */
  waist: 0.0025,
  /** Branches of one source (splitters, prism colours): a hard cap, the same in every profile. */
  branches: 8,
} as const;

/** `direction` turned by `angle` around the unit `axis` (Rodrigues). */
export function rotate(direction: Vec3, axis: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const k = dot(axis, direction) * (1 - c);
  const cross: Vec3 = [axis[1] * direction[2] - axis[2] * direction[1], axis[2] * direction[0] - axis[0] * direction[2], axis[0] * direction[1] - axis[1] * direction[0]];
  return normalize([direction[0] * c + cross[0] * s + axis[0] * k, direction[1] * c + cross[1] * s + axis[1] * k, direction[2] * c + cross[2] * s + axis[2] * k]);
}

/**
 * Concentration of a beam of half-widths `rh`, `rv` (metres) carrying `intensity`: its light per
 * area relative to the source beam (1). A focus is bounded by OPTICAL_LIMITS.waist.
 */
export function concentration(intensity: number, rh: number, rv: number) {
  const r0 = OPTICAL_LIMITS.beamRadius;
  const w = OPTICAL_LIMITS.waist;
  return intensity * r0 * r0 / (Math.max(Math.abs(rh), w) * Math.max(Math.abs(rv), w));
}

/** One straight piece of a beam, with the light it carries. */
export interface BeamSegment {
  readonly start: Vec3;
  readonly end: Vec3;
  readonly rgb: Rgb;
  readonly intensity: number;
  /** Half-widths of the beam at the end of the segment (across, up), metres. */
  readonly radius: readonly [number, number];
  /** Source entity of the path. */
  readonly source: string;
}

/** Why a path ended: for the Lab diagnostics and tests. */
export type PathEnd =
  | { readonly reason: 'range' }
  | { readonly reason: 'blocked'; readonly entity: string }
  | { readonly reason: 'absorbed'; readonly entity: string }
  | { readonly reason: 'received'; readonly entity: string }
  | { readonly reason: 'wrong-colour'; readonly entity: string }
  /** The receiver got the beam, not concentrated enough for its threshold. */
  | { readonly reason: 'too-weak'; readonly entity: string; readonly concentration: number }
  | { readonly reason: 'limit'; readonly entity: string };

export interface OpticalResult {
  readonly segments: readonly BeamSegment[];
  /** Receivers lit with their expected colour. */
  readonly receivers: ReadonlySet<string>;
  /** How each source's path ended, and where, in source order. */
  readonly ends: readonly { readonly source: string; readonly end: PathEnd; readonly at: Vec3 }[];
}

interface Hit {
  readonly element: OpticalElement;
  readonly fraction: number;
  readonly normal?: Vec3;
  /** Where the ray crosses a mirror or a lens, from its centre (across, up). */
  readonly offset?: readonly [number, number];
}

/** First element met by the segment `start` → `end` (fraction of it), ignoring `skip`. */
function firstHit(elements: readonly OpticalElement[], start: Vec3, direction: Vec3, reach: number, skip: (element: OpticalElement) => boolean): Hit | undefined {
  const end = add(start, direction, reach);
  let best: Hit | undefined;
  for (const element of elements) {
    if (skip(element)) continue;
    let fraction: number | null;
    let normal: Vec3 | undefined;
    let offset: readonly [number, number] | undefined;
    if (element.kind === 'mirror' || element.kind === 'lens' || element.kind === 'aperture' || element.kind === 'splitter' || element.kind === 'prism') {
      const hit = mirrorHit(start, direction, element, EPSILON);
      if (!hit) continue;
      fraction = hit.distance / reach;
      normal = hit.normal;
      offset = hit.offset;
    } else fraction = intersectTurnedBox(start, end, element.centre, element.size, element.kind === 'blocker' ? element.yaw ?? 0 : 0);
    if (fraction !== null && fraction < (best?.fraction ?? 1)) best = { element, fraction, normal, offset };
  }
  return best;
}

/**
 * Traces every source through the optical elements: straight segments, plane reflections,
 * colour filters (each crossed once), receivers that stop the beam. Pure and deterministic:
 * the logic and the view use this one result.
 */
export function traceOptics(elements: readonly OpticalElement[], sources: readonly OpticalSource[]): OpticalResult {
  const segments: BeamSegment[] = [];
  const receivers = new Set<string>();
  const ends: { source: string; end: PathEnd; at: Vec3 }[] = [];
  /** One beam on its way: where it is, what it carries, what it already met. */
  interface Beam {
    start: Vec3;
    direction: Vec3;
    remaining: number;
    rgb: Rgb;
    intensity: number;
    radius: [number, number];
    spread: [number, number];
    previous: OpticalElement['entity'];
    reflections: number;
    crossed: Set<string>;
    steps: number;
  }
  for (const source of sources) {
    // Branches are traced in order (depth first, transmitted before reflected): deterministic.
    const queue: Beam[] = [{
      start: source.origin, direction: source.direction, remaining: source.range, rgb: source.rgb, intensity: 1,
      radius: [OPTICAL_LIMITS.beamRadius, OPTICAL_LIMITS.beamRadius], spread: [0, 0], previous: source.entity, reflections: 0, crossed: new Set(), steps: 0,
    }];
    let branches = 1;
    const maxSteps = elements.length + OPTICAL_LIMITS.interactions + 1;
    while (queue.length) {
      const beam = queue.shift()!;
      let { start, direction, remaining, rgb, intensity, previous, reflections } = beam;
      const { radius, spread, crossed } = beam;
      let end: PathEnd = { reason: 'range' };
      for (let step = beam.steps; step < maxSteps && remaining > EPSILON; step++) {
        const hit = firstHit(elements, start, direction, remaining, element =>
          element.entity === previous || element.entity === source.entity || crossed.has(element.entity.id));
        const fraction = hit?.fraction ?? 1;
        const endpoint = add(start, direction, remaining * fraction);
        for (const axis of [0, 1] as const) radius[axis] += spread[axis] * remaining * fraction;
        segments.push({ start, end: endpoint, rgb, intensity, radius: [Math.abs(radius[0]), Math.abs(radius[1])], source: source.entity.id });
        if (!hit) break;
        const element = hit.element;
        if (element.kind === 'receiver') {
          const colour = !element.spectrum || matches(rgb, element.spectrum);
          const level = concentration(intensity * Math.max(rgb[0], rgb[1], rgb[2]), radius[0], radius[1]);
          const strong = element.threshold === undefined || level + 1e-9 >= element.threshold;
          if (colour && strong) receivers.add(element.entity.id);
          end = !colour ? { reason: 'wrong-colour', entity: element.entity.id }
            : strong ? { reason: 'received', entity: element.entity.id }
              : { reason: 'too-weak', entity: element.entity.id, concentration: level };
          break;
        }
        if (element.kind === 'blocker') {
          end = { reason: 'blocked', entity: element.entity.id };
          break;
        }
        const next = (branch: Partial<Beam>): Beam => ({
          start: endpoint, direction, remaining: remaining * (1 - fraction), rgb, intensity, radius: [radius[0], radius[1]], spread: [spread[0], spread[1]],
          previous: element.entity, reflections, crossed: new Set(crossed), steps: step + 1, ...branch,
        });
        if (element.kind === 'filter') {
          crossed.add(element.entity.id);
          rgb = multiply(rgb, element.transmit);
          if (isDark(rgb)) {
            end = { reason: 'absorbed', entity: element.entity.id };
            break;
          }
        } else if (element.kind === 'aperture') {
          // Through the opening only; the beam loses what the plate cuts.
          const [across, up] = hit.offset!;
          const half = element.opening / 2;
          const inside = element.round ? Math.hypot(across, up) <= half : Math.max(Math.abs(across), Math.abs(up)) <= half;
          if (!inside) {
            end = { reason: 'blocked', entity: element.entity.id };
            break;
          }
          const before = Math.max(Math.abs(radius[0]), OPTICAL_LIMITS.waist) * Math.max(Math.abs(radius[1]), OPTICAL_LIMITS.waist);
          for (const axis of [0, 1] as const) radius[axis] = Math.sign(radius[axis]) * Math.min(Math.abs(radius[axis]), half);
          intensity *= Math.max(Math.abs(radius[0]), OPTICAL_LIMITS.waist) * Math.max(Math.abs(radius[1]), OPTICAL_LIMITS.waist) / before;
        } else if (element.kind === 'lens') {
          // Thin lens: the ray bends towards the axis by its height over the focal (paraxial),
          // and the beam envelope converges or diverges the same way.
          const { horizontal, vertical, normal } = element.frame;
          const [across, up] = hit.offset!;
          const [fh, fv] = element.focal;
          const along = Math.abs(dot(direction, normal));
          direction = normalize(add(add(direction, horizontal, -along * across / fh), vertical, -along * up / fv));
          spread[0] -= radius[0] / fh;
          spread[1] -= radius[1] / fv;
          intensity *= element.transmission;
        } else if (element.kind === 'splitter') {
          // Two branches share the light: the reflected one waits its turn (bounded).
          // Beyond the branch cap the reflected share is not traced, and not taken away either.
          if (branches < OPTICAL_LIMITS.branches && reflections < OPTICAL_LIMITS.reflections) {
            branches++;
            queue.push(next({ direction: reflect(direction, hit.normal!), intensity: intensity * element.reflect, reflections: reflections + 1 }));
            intensity *= 1 - element.reflect;
          }
        } else if (element.kind === 'prism') {
          // Turned around the prism's up axis; with dispersion a white beam splits by colour.
          // Towards its base whatever side the light comes from: a reversed beam turns the other way.
          const axis = dot(direction, element.frame.normal) <= 0 ? element.frame.vertical : scale(element.frame.vertical, -1);
          const parts = element.dispersion > 0 ? ([[0, -1], [1, 0], [2, 1]] as const).filter(([channel]) => rgb[channel] > 0.001) : [];
          if (parts.length === 1) {
            // A single colour (after a filter) turns by its own angle, as within a white beam.
            direction = rotate(direction, axis, element.deviation + parts[0]![1] * element.dispersion);
          } else if (parts.length > 1 && branches + parts.length - 1 <= OPTICAL_LIMITS.branches) {
            branches += parts.length - 1;
            for (const [channel, spreadSign] of parts.slice(1)) {
              const colour: [number, number, number] = [0, 0, 0];
              colour[channel] = rgb[channel];
              queue.push(next({ direction: rotate(direction, axis, element.deviation + spreadSign * element.dispersion), rgb: colour }));
            }
            const [channel, spreadSign] = parts[0]!;
            const colour: [number, number, number] = [0, 0, 0];
            colour[channel] = rgb[channel];
            rgb = colour;
            direction = rotate(direction, axis, element.deviation + spreadSign * element.dispersion);
          } else direction = rotate(direction, axis, element.deviation);
        } else {
          if (reflections >= OPTICAL_LIMITS.reflections) {
            end = { reason: 'limit', entity: element.entity.id };
            break;
          }
          reflections++;
          if (element.kind === 'mirror' && element.curvature) {
            // Spherical mirror: the normal tilts with the height of the hit (centre of curvature
            // on the side the light comes from when concave); focal = curvature / 2.
            const facing = dot(direction, hit.normal!) < 0 ? hit.normal! : scale(hit.normal!, -1);
            const [across, up] = hit.offset!;
            const offset = add(scale(element.frame.horizontal, across), element.frame.vertical, up);
            direction = reflect(direction, normalize(sub(facing, scale(offset, 1 / element.curvature))));
            spread[0] -= 2 * radius[0] / element.curvature;
            spread[1] -= 2 * radius[1] / element.curvature;
          } else direction = reflect(direction, hit.normal!);
          if (element.kind === 'mirror') intensity *= element.reflectance;
        }
        start = endpoint;
        previous = element.entity;
        remaining *= 1 - fraction;
      }
      ends.push({ source: source.entity.id, end, at: segments.at(-1)?.end ?? start });
    }
  }
  return { segments, receivers, ends };
}
