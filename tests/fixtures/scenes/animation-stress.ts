import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';
import { ANIMATION_LIMITS } from '../../../src/content/animation/schema';
import { behave, block, clip, device, keys, link, part, type V3 } from './animation-scene-kit';

/**
 * ANIM-06 — Load bench of the animation engine (docs/39 § Performances). One « animation » is one
 * animated value: one property of one object. A room holds 150 entities at most, so the bench
 * animates up to four properties of 125 objects to reach 500. The levels add up: each one is a
 * clip that animates the next slice of values.
 *
 * `kind` picks what is animated, to cost each family apart; some families have fewer than four
 * properties and stop below 500 (`stressCapacity`). The catalogue scene is `mixed` with a step
 * button; a bench passes `autoplay` to start the levels up to a count without any control.
 */
export const stressLevels = [0, 10, 50, 100, 250, 500] as const;
export const stressKinds = ['mixed', 'procedural', 'keys', 'transform', 'material', 'light', 'finished', 'functional'] as const;
export type StressKind = typeof stressKinds[number];

const OBJECTS = 125;
const COLUMNS = 25;

type Layer = (id: string, targets: readonly string[]) => unknown;

const spin: Layer = (id, targets) => behave(id, targets, 'transform.rotation', 'spin', { axis: 'y', speed: 90 }, { stagger: { mode: 'fixed', step: 0.05 } });
const glow: Layer = (id, targets) => behave(id, targets, 'material.emission', 'pulse', { period: 2, low: 0.1, high: 1.6 }, { stagger: { mode: 'fixed', step: 0.05 } });
const shuttle: Layer = (id, targets) => behave(id, targets, 'motion.offset', 'slide', { travel: [0, 0.12, 0], period: 2, shape: 'sine' }, { stagger: { mode: 'fixed', step: 0.05 } });
const hue: Layer = (id, targets) => behave(id, targets, 'material.color', 'color-cycle', { a: '#ff8a1e', b: '#2f7bff', period: 4, smooth: true }, { stagger: { mode: 'fixed', step: 0.05 } });
const turnKeys: Layer = (id, targets) => keys(id, targets, 'transform.rotation', [[0, [0, 0, 0]], [2, [0, 180, 0], 'ease-in-out'], [4, [0, 360, 0], 'ease-in-out']], { turn: 'raw' });
const glowKeys: Layer = (id, targets) => keys(id, targets, 'material.emission', [[0, 0.1], [1, 1.6, 'sine'], [2, 0.1, 'sine'], [3, 1.6, 'sine'], [4, 0.1, 'sine']]);
const moveKeys: Layer = (id, targets) => keys(id, targets, 'motion.offset', [[0, [0, 0, 0]], [1, [0, 0.12, 0], 'ease-in-out'], [2, [0, 0, 0], 'ease-in-out'], [3, [0, 0.12, 0], 'ease-in-out'], [4, [0, 0, 0], 'ease-in-out']]);
const hueKeys: Layer = (id, targets) => keys(id, targets, 'material.color', [[0, '#ff8a1e'], [2, '#2f7bff'], [4, '#ff8a1e']]);
const scaleKeys: Layer = (id, targets) => keys(id, targets, 'transform.scale', [[0, [1, 1, 1]], [2, [1.3, 0.8, 1.3], 'ease-in-out'], [4, [1, 1, 1], 'ease-in-out']]);
const fadeKeys: Layer = (id, targets) => keys(id, targets, 'material.opacity', [[0, 1], [2, 0.4, 'sine'], [4, 1, 'sine']]);
const scroll: Layer = (id, targets) => behave(id, targets, 'uv.offset', 'scroll', { u: 0.25, v: 0 });
const dim: Layer = (id, targets) => behave(id, targets, 'light.intensity', 'pulse', { period: 2, low: 0.3, high: 1 }, { stagger: { mode: 'fixed', step: 0.05 } });
const tint: Layer = (id, targets) => behave(id, targets, 'light.color', 'color-cycle', { a: '#ffd9a0', b: '#a0c8ff', period: 4, smooth: true });
const flash: Layer = (id, targets) => keys(id, targets, 'light.on', [[0, true], [2, false, 'step'], [4, true, 'step']]);

const layers: Readonly<Record<StressKind, readonly Layer[]>> = {
  mixed: [spin, glow, moveKeys, hueKeys],
  procedural: [spin, glow, shuttle, hue],
  keys: [turnKeys, glowKeys, moveKeys, hueKeys],
  transform: [turnKeys, shuttle, scaleKeys],
  material: [glow, hueKeys, fadeKeys, scroll],
  light: [dim, tint, flash],
  // The same keys, but each clip plays once and holds: after its end nothing should cost any more.
  finished: [turnKeys, glowKeys, moveKeys, hueKeys],
  // Solid objects: their move is simulated at each tick (collisions, the robot carried).
  functional: [moveKeys],
};

/** How many animations a kind can reach in one room. */
export const stressCapacity = (kind: StressKind) => layers[kind].length * OBJECTS;

export interface StressOptions {
  readonly kind?: StressKind;
  /** Starts with the level every animation up to this count, and leaves the controls out. */
  readonly autoplay?: number;
}

export function animationStressRoom(options: StressOptions = {}): Room {
  const kind = options.kind ?? 'mixed';
  const shell = createClosedRoom('anim-06-stress', 'ANIM-06 · Banc de charge', { width: 12, depth: 8, height: 3 });
  const ids = Array.from({ length: OBJECTS }, (_, index) => `obj-${String(index + 1).padStart(3, '0')}`);
  const place = (index: number): V3 => [-4.8 + (index % COLUMNS) * 0.4, 0.5 + Math.floor(index / COLUMNS) * 0.4, -3.2];
  const object = (id: string, index: number) => {
    const label = `Objet ${index + 1}`;
    if (kind === 'light') return device(id, label, place(index), [0.2, 0.2, 0.2], '#ffd9a0', { type: 'light', kind: 'point', style: 'bulb', intensity: 0.6, range: 1.2, on: true });
    return part(id, label, place(index), [0.2, 0.2, 0.2], '#8fa3b0', kind === 'functional', kind === 'material' ? { surface: { material: 'hazard', scale: 0.2 } } : {});
  };
  const capacity = stressCapacity(kind);
  const bounds = stressLevels.map(level => Math.min(level, capacity));
  // Animation n (0-based) is layer ⌊n / 125⌋ on object n mod 125: a level fills a layer before the next one.
  const tier = (from: number, to: number, name: string) => {
    const tracks: unknown[] = [];
    for (let start = from; start < to;) {
      const layer = Math.floor(start / OBJECTS);
      const end = Math.min(to, (layer + 1) * OBJECTS, start + ANIMATION_LIMITS.targets);
      tracks.push(layers[kind][layer]!(`${name}-${tracks.length + 1}`, ids.slice(start % OBJECTS, (end - 1) % OBJECTS + 1)));
      start = end;
    }
    return tracks;
  };
  const tiers = stressLevels.slice(1).map((level, index) => ({ level, id: `palier-${index + 1}`, from: bounds[index]!, to: bounds[index + 1]! })).filter(item => item.to > item.from);
  const controlled = options.autoplay === undefined;
  const once = kind === 'finished';
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 2.5],
    lighting: kind === 'light' ? { ambient: 0.5, sun: false } : { ambient: 0.7, ambientColor: '#e8f8ff', sun: true, key: { intensity: 0.9, color: '#fff1db', azimuth: -38.7, elevation: 51.3 } },
    entities: [
      ...shell.entities,
      ...ids.map(object),
      ...(controlled ? [
        device('load', 'Nombre d’animations', [0, 0.6, 1.2], [0.3, 0.3, 0.12], '#c0392b', { type: 'step-button', count: stressLevels.length, labels: stressLevels.map(String) }),
        ...tiers.flatMap((item, index) => [
          block(`au-moins-${item.level}`, `Au moins ${item.level} animations`, [3 + index * 0.2, 0.01, 3.8], { type: 'compare', mode: 'at-least', value: stressLevels.indexOf(item.level) + 1 }),
          block(item.id, `Palier ${item.level} en cours`, [3 + index * 0.2, 0.01, 3.6], { type: 'animation', clip: item.id }),
        ]),
      ] : []),
    ],
    links: controlled ? tiers.flatMap(item => [
      link('load', `au-moins-${item.level}`), link(`au-moins-${item.level}`, item.id, 'start'), link(`au-moins-${item.level}`, item.id, 'enable'),
    ]) : [],
    animations: { clips: tiers.map(item => clip(item.id, `Palier ${item.level}`, once ? 0.5 : 4, once ? tier(item.from, item.to, item.id).map(track => shorten(track)) : tier(item.from, item.to, item.id), {
      folder: 'Charge', loop: once ? 'none' : 'loop',
      ...(!controlled && item.to <= Math.min(options.autoplay!, capacity) ? { autoplay: true } : {}),
    })) },
  });
}

/** The same keys squeezed into half a second (the « finished » bench plays each clip once). */
function shorten(track: unknown): unknown {
  const source = track as { keys?: { t: number }[] };
  return source.keys ? { ...source, keys: source.keys.map(key => ({ ...key, t: key.t / 8 })) } : track;
}
