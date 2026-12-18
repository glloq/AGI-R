// Lot PIECES-7 (greg, 2026-12-18) : escaliers, cages du tank et cloisons réglés dans la vue 3D.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkFloorPlan } from '../src/content/floor-plan';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { addStoreyOnTop } from '../src/content/rooms-in-view';
import { addPartition, addStairs } from '../src/apps/room-tool';
import { storeyPlan, withStorey } from '../src/content/floor-plan-storeys';
import { editStairs, movePartition, moveStairs, partitionOfEntity, removePartition, removeStairs, setStairsType, stairsOfEntity, turnStairs } from '../src/content/stairs-in-view';

/** Hall (x −3..3, z 0..6) and its storey above, stairs at (−2.5, 1.5) going +x. */
function withStairs(): FloorPlan {
  const room = JSON.parse(readFileSync('tests/e2e/fixtures/salles/conduit.json', 'utf8'));
  const up = addStoreyOnTop(floorPlanSchema.parse(room.floorPlan), 'hall');
  if ('reason' in up) throw new Error(up.reason);
  const laid = addStairs(up.plan, 0, storeyPlan(up.plan, 0), -2.5, 1.5);
  if ('reason' in laid) throw new Error(laid.reason);
  return withStorey(up.plan, 0, laid.plan);
}
const ok = (made: { plan: FloorPlan } | { reason: string }) => {
  if ('reason' in made) throw new Error(made.reason);
  return made.plan;
};

describe('escaliers dans la vue', () => {
  it('reconnaît l’escalier et la cloison d’un objet de la salle', () => {
    const plan = { ...withStairs(), stairs: [{ id: 'escalier-1' }, { id: 'escalier-12' }], partitions: [{ id: 'mur-3' }] } as unknown as FloorPlan;
    expect(stairsOfEntity(plan, 'plan-stairs-escalier-12-garde-corps')?.id).toBe('escalier-12');
    expect(stairsOfEntity(plan, 'plan-stairs-escalier-1')?.id).toBe('escalier-1');
    expect(stairsOfEntity(plan, 'plan-wall-3')).toBeUndefined();
    expect(partitionOfEntity(plan, 'plan-partition-mur-3-2')).toBe('mur-3');
  });

  it('change le type, la largeur et le dessous, et refuse ce qui ne tient pas', () => {
    const plan = withStairs();
    const id = plan.stairs[0]!.id;
    expect(checkFloorPlan(plan)).toEqual([]);
    // The robot's steps (6 cm) need a longer flight: its arrival leaves the room upstairs.
    expect(setStairsType(plan, id, 'robot')).toHaveProperty('reason');
    const wide = ok(editStairs(plan, id, { width: 1.4, open: true }));
    expect([wide.stairs[0]!.width, wide.stairs[0]!.open]).toEqual([1.4, true]);
    const back = ok(editStairs(wide, id, { open: undefined }));
    expect('open' in back.stairs[0]!).toBe(false);
    // Out of the room: refused with the plan's reason.
    expect(moveStairs(plan, id, 12, 1.5)).toHaveProperty('reason');
    expect(ok(moveStairs(plan, id, -2, 1.5)).stairs[0]!.x).toBe(-2);
  });

  it('tourne d’un quart de tour vers le premier sens qui tient, puis supprime', () => {
    const first = withStairs();
    const id = first.stairs[0]!.id;
    const plan = ok(moveStairs(first, id, -2.5, 0.6));
    const turned = ok(turnStairs(plan, id));
    expect(turned.stairs[0]!.direction).not.toBe(plan.stairs[0]!.direction);
    expect(checkFloorPlan(turned)).toEqual([]);
    expect(ok(removeStairs(plan, id)).stairs).toEqual([]);
  });

  it('déplace et supprime une cloison', () => {
    const plan = withStairs();
    const ground = storeyPlan(plan, 0);
    const wall = addPartition(ground, [1, 3], [1, 5]);
    if ('reason' in wall) throw new Error(wall.reason);
    const whole = withStorey(plan, 0, wall.plan);
    const id = whole.partitions[0]!.id;
    const moved = ok(movePartition(whole, id, 0.5, 0));
    expect(moved.partitions[0]!.points[0]![0]).toBe(1.5);
    expect(ok(removePartition(whole, id)).partitions).toEqual([]);
  });
});
