/**
 * Belts that go on into one another (docs/223, greg 2026-12-28): where a belt ends at the start of
 * the next, both running the same way, its marks go on without a jump and it does not go round a
 * drum there. Found from where the pieces lie, so a line, a duct or belts laid by hand all join and
 * no level says it. Pure.
 */
import type { Entity } from '../../content/room';
import { curvePoint, curveRadii } from '../../content/belt-curve';
import { conveyorTrim } from '../../content/conveyor-frame';

type Conveyor = Extract<NonNullable<Entity['mechanism']>, { type: 'conveyor' }>;
export type BeltEntity = Pick<Entity, 'id' | 'position' | 'size' | 'slope'> & { readonly mechanism: Conveyor };

/** How a belt is laid beside the others: `shift` (m) along its picture, and which ends (−, + along its axis) another goes on from. */
export interface BeltJoin {
  readonly shift: number;
  readonly on: readonly [low: boolean, high: boolean];
}

interface End { readonly x: number; readonly y: number; readonly z: number; readonly dx: number; readonly dz: number }
interface Run { readonly id: string; readonly look: string; readonly length: number; readonly way: 1 | -1; readonly curved: boolean; readonly start: End | undefined; readonly end: End | undefined }

/** How far apart two ends may be (m): the belts of a duct lie 4 mm one over the other. */
const NEAR = 0.03;

function runOf({ id, position, size, slope, mechanism }: BeltEntity): Run {
  const { axis, curve, speed, look, tint, sidesOpen } = mechanism;
  const way = speed < 0 ? -1 : 1;
  const picture = `${look ?? 'chevron'}|${tint ?? ''}`;
  const top = position[1] + size[1] / 2;
  const back = (end: End): End => ({ ...end, dx: -end.dx, dz: -end.dz });
  if (curve) {
    const [cx, cz] = curve.centre;
    const y = top - (curve.bank ?? 0);
    const at = (share: 0 | 1): End => {
      const [x, z] = curvePoint({ size, mechanism }, position, share);
      return { x, y, z, dx: share ? cx : 0, dz: share ? 0 : -cz };
    };
    const [first, last] = [at(0), at(1)];
    return { id, look: picture, way, curved: true, length: curveRadii(size, curve).middle * Math.PI / 2, start: way > 0 ? first : back(last), end: way > 0 ? last : back(first) };
  }
  const [run, across] = axis === 'x' ? [size[0], size[2]] : [size[2], size[0]];
  const tilted = slope !== undefined && slope[1] === axis;
  const trim = conveyorTrim(sidesOpen, across);
  // An end cut in the middle of a corner's square meets nothing straight on.
  const at = (side: 1 | -1): End | undefined => (trim[side > 0 ? 1 : 0] ? undefined : {
    x: position[0] + (axis === 'x' ? side * run / 2 : 0), z: position[2] + (axis === 'z' ? side * run / 2 : 0),
    y: tilted && (slope[0] === '+') !== (side > 0) ? top - size[1] : top,
    dx: axis === 'x' ? way : 0, dz: axis === 'z' ? way : 0,
  });
  return { id, look: picture, way, curved: false, length: tilted ? Math.hypot(run, size[1]) : run, start: at(-way as 1 | -1), end: at(way) };
}

const meets = (a: End, b: End) => Math.abs(a.x - b.x) < NEAR && Math.abs(a.z - b.z) < NEAR && Math.abs(a.y - b.y) < NEAR && a.dx * b.dx + a.dz * b.dz > 0.9;

/** The belts that another goes on from or into; the others are not listed. */
export function beltJoins(belts: readonly BeltEntity[]): ReadonlyMap<string, BeltJoin> {
  const runs = belts.map(runOf);
  const next = new Map<Run, Run>();
  const before = new Set<Run>();
  for (const run of runs) {
    const { end } = run;
    const found = end && runs.find(other => other !== run && !before.has(other) && other.look === run.look && other.start && meets(end, other.start));
    if (!found) continue;
    next.set(run, found);
    before.add(found);
  }
  const joins = new Map<string, BeltJoin>();
  const follow = (head: Run) => {
    // The first piece keeps its marks where they were alone: centred on a straight one, from the first angle of a curve.
    let ran = head.curved ? (head.way > 0 ? 0 : -head.length) : -head.length / 2;
    for (let run: Run | undefined = head; run && !joins.has(run.id); run = next.get(run)) {
      const [from, to] = [before.has(run), next.has(run)];
      joins.set(run.id, { shift: ran + (run.curved ? (run.way > 0 ? 0 : run.length) : run.length / 2), on: run.way > 0 ? [from, to] : [to, from] });
      ran += run.length;
    }
  };
  for (const run of runs) if (next.has(run) && !before.has(run)) follow(run);
  // Belts that go round in a ring: from any of them (its marks meet but at one place).
  for (const run of runs) if (next.has(run) && !joins.has(run.id)) follow(run);
  return joins;
}
