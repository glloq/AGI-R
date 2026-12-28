/** What the conveyor's frame (kit `conveyor`), its moving belt and its collisions agree on (lot TAPIS-2), in metres. */
import { curveStations, type BeltCurve } from './belt-curve';
import type { Entity } from './room';

/** Into how many flat pieces a curved belt is drawn: its bed, its rails and its moving surface agree. */
export const CURVE_SEGMENTS = { bare: 12, dressed: 8 } as const;

/** Width of the side rails, which the belt runs between. */
export const CONVEYOR_RAIL = (across: number) => Math.min(0.04, 0.1 * across);

/** Thickness of the bed; undefined for a low conveyor, one block down to the floor. */
export function conveyorBed(height: number, legs: number | undefined, sloped: boolean) {
  if (sloped) return Math.min(0.08, 0.5 * height + 0.04);
  if (legs !== undefined) return height;
  return height < 0.2 ? undefined : Math.min(0.12, 0.3 * height);
}

/**
 * What is not drawn at each end (−, +) of a piece of a line that stops in the middle of a corner:
 * the other piece draws that square alone. Its open side is half the width there, the whole width
 * on the piece that covers the square (`sidesOpen`, content/conveyor-line.ts).
 */
export function conveyorTrim(open: readonly number[] | undefined, across: number): readonly [number, number] {
  const half = across / 2;
  const at = (end: 0 | 1) => (open && [open[end]!, open[end + 2]!].some(value => Math.abs(value - half) < 0.002) ? half : 0);
  return [at(0), at(1)];
}

/** A pair of legs every so far at most (m). */
const LEG_SPAN = 1.6;

/**
 * The legs of a conveyor along its run (0 in the middle): how thick, how far in from the edges and
 * where each pair stands. The kit draws them, `conveyorLegBodies` stops R-01 at them.
 */
export function conveyorStations(run: number, across: number, open: readonly number[] | undefined) {
  const trim = conveyorTrim(open, across);
  const [from, to] = [trim[0] - run / 2, run / 2 - trim[1]];
  const leg = Math.min(0.05, 0.15 * across, 0.15 * run);
  const inset = leg / 2 + Math.min(0.04, 0.05 * run);
  const pairs = Math.max(2, Math.ceil((to - from - 2 * inset) / LEG_SPAN) + 1);
  return { leg, inset, stations: Array.from({ length: pairs }, (_, i) => from + inset + i * (to - from - 2 * inset) / (pairs - 1)) };
}

/**
 * What stops R-01 under a raised conveyor (`legs`, a line laid by points): its box is the bed alone,
 * its legs go under it down to the floor. One thin box per pair of legs (their cross-bar holds them
 * together), so R-01 still goes under the belt between two pairs. They stop neither the camera nor
 * light: only the robot and what is pushed test them.
 */
export function conveyorLegBodies(entity: Entity): Entity[] {
  const { mechanism, size, position, slope, angle } = entity;
  if (mechanism?.type === 'conveyor' && mechanism.curve) return curveLegBodies(entity, mechanism.curve, mechanism.legs);
  if (mechanism?.type !== 'conveyor' || entity.model !== 'conveyor' || !mechanism.legs || angle || !(entity.solid || slope)) return [];
  const axis = mechanism.axis === 'x' ? 0 : 2;
  const run = size[axis];
  const across = size[2 - axis]!;
  const bottom = position[1] - size[1] / 2;
  const { leg, inset, stations } = conveyorStations(run, across, mechanism.sidesOpen);
  return stations.flatMap(at => {
    // On a slope, up to the bed at that place; flat, up to the box.
    const under = slope ? size[1] * (0.5 + (slope[0] === '+' ? at : -at) / run) - conveyorBed(size[1], mechanism.legs, true)! : 0;
    const height = mechanism.legs! + under;
    if (height < 0.01) return [];
    const place: Entity['position'] = [position[0], bottom - mechanism.legs! + height / 2, position[2]];
    place[axis] += at;
    const extent: Entity['size'] = [leg, height, leg];
    extent[2 - axis] = across - 2 * inset + leg;
    return [{
      id: entity.id, label: entity.label, color: entity.color, shape: 'box', solid: true, position: place, size: extent,
      mesh: { ...entity.mesh, camera: false, optics: false },
    } as Entity];
  });
}

/** The legs of a curved belt (docs/223), a thin box each: R-01 goes under it between them. */
function curveLegBodies({ id, label, color, position, size, mesh }: Entity, curve: BeltCurve, legs: number | undefined): Entity[] {
  if (!legs) return [];
  const { leg, radii, angles } = curveStations(size, curve);
  const [cx, cz] = curve.centre;
  const height = legs + size[1] - (curve.bank ?? 0) - 0.1;
  const bottom = position[1] - size[1] / 2 - legs;
  if (height < 0.01) return [];
  return angles.flatMap(angle => radii.map(radius => ({
    id, label, color, shape: 'box', solid: true, size: [leg, height, leg],
    position: [position[0] + cx * (size[0] / 2 - radius * Math.cos(angle)), bottom + height / 2, position[2] + cz * (size[2] / 2 - radius * Math.sin(angle))],
    mesh: { ...mesh, camera: false, optics: false },
  } as Entity)));
}
