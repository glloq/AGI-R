// Points d'un conduit déplacés, ajoutés et retirés dans le plan (PL-19, docs/57 § 2.3e).
import { describe, expect, it } from 'vitest';
import { singleRoomPlan } from '../src/content/floor-plan';
import { insertDuctPoint, interpretDuct, moveDuctPoint, removeDuctPoint } from '../src/content/floor-plan-ops';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';

/** One room of 10 × 8 m (x −5..5, z −4..4) and an L duct: (−3, −2) → (2, −2) → (2, 2). */
function withL(): { plan: FloorPlan; id: string } {
  const plan = floorPlanSchema.parse(singleRoomPlan(10, 8));
  const made = interpretDuct(plan, [[-3, -2], [2, -2], [2, 2]]);
  if (made.kind !== 'duct') throw new Error(JSON.stringify(made));
  return { plan: made.plan, id: made.id };
}
const pointsOf = (plan: FloorPlan, id: string) => plan.ducts.find(item => item.id === id)!.points;

describe('points d’un conduit (PL-19)', () => {
  it('un coin déplacé entraîne ses voisins : les côtés restent droits', () => {
    const { plan, id } = withL();
    const moved = moveDuctPoint(plan, id, 1, [3, -1]);
    if ('reason' in moved) throw new Error(moved.reason);
    expect(pointsOf(moved.plan, id)).toEqual([[-3, -1], [3, -1], [3, 2]]);
  });

  it('un bout déplacé le long de son côté allonge le conduit', () => {
    const { plan, id } = withL();
    const moved = moveDuctPoint(plan, id, 2, [2, 3]);
    if ('reason' in moved) throw new Error(moved.reason);
    expect(pointsOf(moved.plan, id)).toEqual([[-3, -2], [2, -2], [2, 3]]);
  });

  it('un point ajouté coupe un côté en deux, à 60 cm au moins des bouts ; il se retire ensuite', () => {
    const { plan, id } = withL();
    const added = insertDuctPoint(plan, id, 0, [-2.8, -1.7]);
    if ('reason' in added) throw new Error(added.reason);
    expect(added.index).toBe(1);
    expect(pointsOf(added.plan, id)).toEqual([[-3, -2], [-2.4, -2], [2, -2], [2, 2]]);
    const back = removeDuctPoint(added.plan, id, 1);
    if ('reason' in back) throw new Error(back.reason);
    expect(pointsOf(back.plan, id)).toEqual([[-3, -2], [2, -2], [2, 2]]);
  });

  it('un coin ne se retire pas ; un bout, oui, tant qu’il reste deux points', () => {
    const { plan, id } = withL();
    expect(removeDuctPoint(plan, id, 1)).toMatchObject({ reason: expect.stringMatching(/coin/) });
    const shorter = removeDuctPoint(plan, id, 2);
    if ('reason' in shorter) throw new Error(shorter.reason);
    expect(pointsOf(shorter.plan, id)).toEqual([[-3, -2], [2, -2]]);
    expect(removeDuctPoint(shorter.plan, id, 0)).toMatchObject({ reason: expect.stringMatching(/deux points/) });
  });

  it('un bout déplacé hors des pièces devient une impasse (greg 2026-12-10)', () => {
    const { plan, id } = withL();
    const moved = moveDuctPoint(plan, id, 0, [-9, -2]);
    expect(moved).toHaveProperty('plan');
    expect(('plan' in moved ? moved.plan : plan).ducts.find(item => item.id === id)?.capped).toEqual([true, false]);
  });
});
