import { intersectBox } from '../../core/segment';
import { mirrorHit, type OpticalElement, type OpticalSource } from './elements';
import { isDark, matches, multiply, type Rgb } from './spectrum';
import { add, reflect, type Vec3 } from './vec';

const EPSILON = 1e-4;

/** Bounds that keep the trace cheap and finite, the same in every graphics profile. */
export const OPTICAL_LIMITS = {
  /** Reflections on one path (historical value of the optics lab). */
  reflections: 4,
  /** Interactions (reflections, filters) of one path before it is cut. */
  interactions: 8,
} as const;

/** One straight piece of a beam, with the light it carries. */
export interface BeamSegment {
  readonly start: Vec3;
  readonly end: Vec3;
  readonly rgb: Rgb;
  readonly intensity: number;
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
}

/** First element met by the segment `start` → `end` (fraction of it), ignoring `skip`. */
function firstHit(elements: readonly OpticalElement[], start: Vec3, direction: Vec3, reach: number, skip: (element: OpticalElement) => boolean): Hit | undefined {
  const end = add(start, direction, reach);
  let best: Hit | undefined;
  for (const element of elements) {
    if (skip(element)) continue;
    let fraction: number | null;
    let normal: Vec3 | undefined;
    if (element.kind === 'mirror') {
      const hit = mirrorHit(start, direction, element, EPSILON);
      if (!hit) continue;
      fraction = hit.distance / reach;
      normal = hit.normal;
    } else fraction = intersectBox(start, end, element.centre, element.size);
    if (fraction !== null && fraction < (best?.fraction ?? 1)) best = { element, fraction, normal };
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
      segments.push({ start, end: endpoint, rgb, intensity: 1, source: source.entity.id });
      if (!hit) break;
      const element = hit.element;
      if (element.kind === 'receiver') {
        const accepted = !element.spectrum || matches(rgb, element.spectrum);
        if (accepted) receivers.add(element.entity.id);
        end = { reason: accepted ? 'received' : 'wrong-colour', entity: element.entity.id };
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
      } else {
        if (reflections >= OPTICAL_LIMITS.reflections) {
          end = { reason: 'limit', entity: element.entity.id };
          break;
        }
        reflections++;
        direction = reflect(direction, hit.normal!);
      }
      start = endpoint;
      previous = element.entity;
      remaining *= 1 - fraction;
    }
    ends.push({ source: source.entity.id, end });
  }
  return { segments, receivers, ends };
}
