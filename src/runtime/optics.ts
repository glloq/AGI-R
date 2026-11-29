import { intersectBox } from '../core/segment';
import type { Entity } from '../content/room';

type Point = Entity['position'];
type Segment = [Point, Point];
const bands = { red: 1, green: 2, blue: 4, yellow: 3, magenta: 5, cyan: 6, white: 7 };
const EPSILON = 0.0001;

export function traceBeams(
  entities: Entity[],
  signal: (id: string) => boolean | number | undefined,
  position: (entity: Entity) => Point,
) {
  const segments: Segment[] = [];
  const colors: [number, number, number][] = [];
  const receivers = new Set<string>();
  const surfaces = entities.filter(entity => (entity.solid && entity.mechanism?.type !== 'door' &&
    (entity.mechanism?.type !== 'slider' || entity.mechanism.blocksLight)) ||
    entity.mechanism?.type === 'receiver' || entity.mechanism?.type === 'optical-filter' ||
    (entity.mechanism?.type === 'mirror' && entity.mechanism.axis === 'y'));

  for (const source of entities) {
    const projector = source.mechanism;
    if (projector?.type !== 'projector' || (projector.controlled && signal(source.id) !== true)) continue;
    let [dx, dz] = [Math.sin(projector.radians), -Math.cos(projector.radians)];
    let start = source.position;
    let remaining = projector.range;
    let previous = source;
    let reflections = 0;
    let mask = bands.white;
    const crossed = new Set<string>();
    for (let step = 0; step < surfaces.length + 5 && remaining > EPSILON; step++) {
      const end: Point = [start[0] + dx * remaining, start[1], start[2] + dz * remaining];
      let closest = 1;
      let hit: Entity | undefined;
      let normal: [number, number] | undefined;
      for (const surface of surfaces) {
        if (surface === previous || surface === source) continue;
        const filter = surface.mechanism;
        if (filter?.type === 'optical-filter' &&
            (crossed.has(surface.id) || (filter.controlled && signal(surface.id) !== true))) continue;
        const center = position(surface);
        let fraction: number | null;
        let mirrorNormal: [number, number] | undefined;
        if (surface.mechanism?.type === 'mirror' && surface.mechanism.axis === 'y') {
          const theta = Number(signal(surface.id) ?? 0);
          const nx = Math.sin(theta);
          const nz = Math.cos(theta);
          const dot = nx * dx + nz * dz;
          if (Math.abs(dot) < EPSILON || Math.abs(start[1] - center[1]) > surface.size[1] / 2) continue;
          const distance = ((center[0] - start[0]) * nx + (center[2] - start[2]) * nz) / dot;
          const lateral = (start[0] + dx * distance - center[0]) * nz -
            (start[2] + dz * distance - center[2]) * nx;
          if (distance <= EPSILON || Math.abs(lateral) > surface.size[0] / 2) continue;
          fraction = distance / remaining;
          mirrorNormal = [nx, nz];
        } else {
          fraction = intersectBox(start, end, center, surface.size);
        }
        if (fraction !== null && fraction < closest) {
          closest = fraction;
          hit = surface;
          normal = mirrorNormal;
        }
      }
      const endpoint: Point = [start[0] + dx * closest * remaining, start[1], start[2] + dz * closest * remaining];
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
        const dot = dx * normal[0] + dz * normal[1];
        dx -= 2 * dot * normal[0];
        dz -= 2 * dot * normal[1];
      }
      start = endpoint;
      previous = hit;
      remaining *= 1 - closest;
    }
  }
  return { segments, colors, receivers };
}
