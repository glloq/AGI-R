import { ductBase } from './duct-edit';
import { ductHeight, ductLevels, ductWidth, type PlanDuct } from './floor-plan-ducts';
import { createPiece } from './pieces';
import type { Entity, FloorPlan, Room } from './room';

/*
 * The end of a level inside a duct (docs/200). Levels 1 and 2 finish there: R-01 drives over a spot
 * nothing shows, before something nobody sees that stops it where the duct seems to go on. Dropped
 * from the catalogue they were refused, the shell of the duct being in the way.
 */

const round = (value: number) => Math.round(value * 1000) / 1000;

/** Height of the duct's floor at a point of one of its sides, in the world. */
function floorAt(plan: FloorPlan, duct: PlanDuct, side: number, [x, z]: readonly [number, number]) {
  const levels = ductLevels(duct);
  const [from, to] = [duct.points[side]!, duct.points[side + 1]!];
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  const along = Math.hypot(x - from[0], z - from[1]) / length;
  return ductBase(plan, duct) + levels[side]! + (levels[side + 1]! - levels[side]!) * along;
}

/** What fits between the walls of the duct at `at`, on its floor. */
function inDuct(plan: FloorPlan, duct: PlanDuct, side: number, at: readonly [number, number]): Pick<Entity, 'position' | 'size'> {
  const across = round(ductWidth(duct) - 0.14);
  const height = round(ductHeight(duct));
  return { size: [across, height, across], position: [at[0], round(floorAt(plan, duct, side, at) + height / 2), at[1]] };
}

/** « Fin du niveau ici » : R-01 finishes the level as it drives there. */
export const levelEndInDuct = (room: Room, plan: FloorPlan, duct: PlanDuct, side: number, at: readonly [number, number]): Entity =>
  ({ ...createPiece(room, 'exit'), ...inDuct(plan, duct, side, at) });

/** « Finir le niveau à ce bout » : before the closed end of the duct. */
export function levelEndAtEnd(room: Room, plan: FloorPlan, duct: PlanDuct, end: 0 | 1): Entity {
  const side = end ? duct.points.length - 2 : 0;
  const [last, before] = end ? [duct.points[side + 1]!, duct.points[side]!] : [duct.points[0]!, duct.points[1]!];
  const length = Math.hypot(before[0] - last[0], before[1] - last[1]) || 1;
  const back = Math.min(ductWidth(duct) / 2, length / 2) / length;
  return levelEndInDuct(room, plan, duct, side, [round(last[0] + (before[0] - last[0]) * back), round(last[1] + (before[1] - last[1]) * back)]);
}

/** « Arrêt invisible » : R-01 is stopped there, and the duct is still seen going on. */
export const hiddenStopInDuct = (room: Room, plan: FloorPlan, duct: PlanDuct, side: number, at: readonly [number, number]): Entity =>
  ({ ...createPiece(room, 'block'), ...inDuct(plan, duct, side, at), label: 'Arrêt invisible', mesh: { hidden: true } });
