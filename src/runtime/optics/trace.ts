import { intersectBox } from '../../core/segment';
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
} as const;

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
  /** How each source's path ended, in source order. */
  readonly ends: readonly { readonly source: string; readonly end: PathEnd }[];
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
    if (element.kind === 'mirror' || element.kind === 'lens' || element.kind === 'aperture') {
      const hit = mirrorHit(start, direction, element, EPSILON);
      if (!hit) continue;
      fraction = hit.distance / reach;
      normal = hit.normal;
      offset = hit.offset;
    } else fraction = intersectBox(start, end, element.centre, element.size);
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
  const ends: { source: string; end: PathEnd }[] = [];
  for (const source of sources) {
    let start = source.origin;
    let direction = source.direction;
    let remaining = source.range;
    let rgb = source.rgb;
    let intensity = 1;
    // Beam envelope per axis (across, up): half-width and its growth per metre (paraxial).
    const radius: [number, number] = [OPTICAL_LIMITS.beamRadius, OPTICAL_LIMITS.beamRadius];
    const spread: [number, number] = [0, 0];
    let previous: OpticalElement['entity'] = source.entity;
    let reflections = 0;
    let end: PathEnd = { reason: 'range' };
    const crossed = new Set<string>();
    const maxSteps = elements.length + OPTICAL_LIMITS.interactions + 1;
    for (let step = 0; step < maxSteps && remaining > EPSILON; step++) {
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
    ends.push({ source: source.entity.id, end });
  }
  return { segments, receivers, ends };
}
