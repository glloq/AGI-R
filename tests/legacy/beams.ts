/**
 * Reference tracer of lot P5, kept only for the parity test of the shared optical layer
 * (src/runtime/optics/). Not used by the runtime.
 */
import { intersectBox } from '../../src/core/segment';
import type { Entity } from '../../src/content/room';

type Point = Entity['position'];
type Segment = [Point, Point];
const bands = { red: 1, green: 2, blue: 4, yellow: 3, magenta: 5, cyan: 6, white: 7 };
const EPSILON = 0.0001;

const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function mirrorHit(start: Point, direction: Point, center: Point, size: Point, axis: 'x' | 'y' | 'z', angle: number) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  let normal: Point = [0, 0, 1];
  let horizontal: Point = [1, 0, 0];
  let vertical: Point = [0, 1, 0];
  if (axis === 'x') {
    normal = [0, -s, c];
    vertical = [0, c, s];
  } else if (axis === 'y') {
    normal = [s, 0, c];
    horizontal = [c, 0, -s];
  } else {
    horizontal = [c, s, 0];
    vertical = [-s, c, 0];
  }
  const denominator = dot(direction, normal);
  if (Math.abs(denominator) < EPSILON) return;
  const relative: Point = [start[0] - center[0], start[1] - center[1], start[2] - center[2]];
  const distance = -dot(relative, normal) / denominator;
  if (distance <= EPSILON) return;
  const hit: Point = [
    relative[0] + direction[0] * distance,
    relative[1] + direction[1] * distance,
    relative[2] + direction[2] * distance,
  ];
  if (Math.abs(dot(hit, horizontal)) > size[0] / 2 || Math.abs(dot(hit, vertical)) > size[1] / 2) return;
  return { distance, normal };
}

export function traceBeams(
  entities: Entity[],
  signal: (id: string) => boolean | number | undefined,
  position: (entity: Entity) => Point,
  held?: Entity,
) {
  const segments: Segment[] = [];
  const colors: [number, number, number][] = [];
  const receivers = new Set<string>();
  const surfaces = entities.filter(entity => entity !== held && ((entity.solid && entity.mechanism?.type !== 'door' &&
    (entity.mechanism?.type !== 'slider' || entity.mechanism.blocksLight)) ||
    entity.mechanism?.type === 'receiver' || entity.mechanism?.type === 'optical-filter' ||
    entity.mechanism?.type === 'mirror'));

  for (const source of entities) {
    const projector = source.mechanism;
    if (projector?.type !== 'projector' || (projector.controlled && signal(source.id) !== true)) continue;
    const elevation = projector.elevation ?? 0;
    const horizontalLength = Math.cos(elevation);
    let direction: Point = [
      Math.sin(projector.radians) * horizontalLength,
      Math.sin(elevation),
      -Math.cos(projector.radians) * horizontalLength,
    ];
    let start = source.position;
    let remaining = projector.range;
    let previous = source;
    let reflections = 0;
    let mask = bands.white;
    const crossed = new Set<string>();
    for (let step = 0; step < surfaces.length + 5 && remaining > EPSILON; step++) {
      const end: Point = [
        start[0] + direction[0] * remaining,
        start[1] + direction[1] * remaining,
        start[2] + direction[2] * remaining,
      ];
      let closest = 1;
      let hit: Entity | undefined;
      let normal: Point | undefined;
      for (const surface of surfaces) {
        if (surface === previous || surface === source) continue;
        const filter = surface.mechanism;
        if (filter?.type === 'optical-filter' &&
            (crossed.has(surface.id) || (filter.controlled && signal(surface.id) !== true))) continue;
        const center = position(surface);
        let fraction: number | null;
        let mirrorNormal: Point | undefined;
        if (surface.mechanism?.type === 'mirror') {
          const reflection = mirrorHit(start, direction, center, surface.size, surface.mechanism.axis, Number(signal(surface.id) ?? 0));
          if (!reflection) continue;
          fraction = reflection.distance / remaining;
          mirrorNormal = reflection.normal;
        } else {
          fraction = intersectBox(start, end, center, surface.size);
        }
        if (fraction !== null && fraction < closest) {
          closest = fraction;
          hit = surface;
          normal = mirrorNormal;
        }
      }
      const endpoint: Point = [
        start[0] + (end[0] - start[0]) * closest,
        start[1] + (end[1] - start[1]) * closest,
        start[2] + (end[2] - start[2]) * closest,
      ];
      segments.push([start, endpoint]);
      colors.push([Number(Boolean(mask & 1)), Number(Boolean(mask & 2)), Number(Boolean(mask & 4))]);
      const mechanism = hit?.mechanism;
      if (hit && mechanism?.type === 'receiver') {
        if (!mechanism.spectrum || mask === bands[mechanism.spectrum]) receivers.add(hit.id);
        break;
      }
      if (!hit) break;
      if (mechanism?.type === 'optical-filter') {
        crossed.add(hit.id);
        mask &= bands[mechanism.spectrum];
        if (!mask) break;
      } else {
        if (!normal || reflections >= 4) break;
        reflections++;
        const projection = 2 * dot(direction, normal);
        direction = [
          direction[0] - projection * normal[0],
          direction[1] - projection * normal[1],
          direction[2] - projection * normal[2],
        ];
      }
      start = endpoint;
      previous = hit;
      remaining *= 1 - closest;
    }
  }
  return { segments, colors, receivers };
}
