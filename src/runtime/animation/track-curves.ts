import { properties } from '../../content/animation/properties';
import type { AnimationTrack } from '../../content/animation/schema';
import { trackValueAt } from './compile';

type KeysTrack = Extract<AnimationTrack, { type: 'keys' }>;

/** How many curves a keys track draws: one per number of its value; none for yes/no or a colour. */
export function curveComponents(track: Pick<KeysTrack, 'property'>): number {
  switch (properties[track.property].type) {
    case 'number': return 1;
    case 'vec2': return 2;
    case 'vec3': return 3;
    default: return 0;
  }
}

/**
 * The curves of a keys track (docs/39 § 10.5): for each component of its value, the value from 0
 * to `duration` seconds as the engine plays it (`trackValueAt`: arrivals, turns, smooth paths).
 * Points at `samples` regular instants, at each key, and just before a « Palier » key (the step
 * is drawn upright). Pure.
 */
export function trackCurves(track: KeysTrack, duration: number, samples = 120): { component: number; points: [number, number][] }[] {
  const count = curveComponents(track);
  if (!count || !(duration > 0)) return [];
  const times = new Set<number>();
  for (let i = 0; i <= samples; i++) times.add(Math.round((duration * i) / samples * 1e6) / 1e6);
  track.keys.forEach((key, index) => {
    if (key.t > duration) return;
    times.add(key.t);
    const stepped = key.ease === 'step' || (key.ease === undefined && properties[track.property].easings === 'step');
    if (index > 0 && stepped && key.t > 0) times.add(Math.round((key.t - 1e-4) * 1e6) / 1e6);
  });
  const instants = [...times].sort((a, b) => a - b);
  const values = instants.map(t => trackValueAt(track, t));
  return Array.from({ length: count }, (_, component) => ({
    component,
    points: instants.map((t, i) => {
      const value = values[i]!;
      return [t, typeof value === 'number' ? value : Array.isArray(value) ? Number(value[component] ?? 0) : 0] as [number, number];
    }),
  }));
}

/**
 * The values a graph of these curves spans, padded by a tenth (at least ±`floor` around a flat
 * curve), so that a point is never on the edge and can be dragged both ways.
 */
export function curveRange(curves: readonly { points: readonly (readonly [number, number])[] }[], floor = 0.5): [number, number] {
  let low = Infinity;
  let high = -Infinity;
  for (const curve of curves) for (const [, value] of curve.points) { low = Math.min(low, value); high = Math.max(high, value); }
  if (!Number.isFinite(low)) return [-floor, floor];
  const pad = Math.max((high - low) * 0.1, floor);
  return [low - pad, high + pad];
}
