// Lot PIECES-1 : les opérations pures de l'outil « Pièces » (pilier, suppression, garde du plan).
import { describe, expect, it } from 'vitest';
import { floorPlanSchema } from '../src/content/room';
import { moveRoom, singleRoomPlan } from '../src/content/floor-plan';
import { interpretStroke } from '../src/content/floor-plan-ops';
import { addPillar, checked, rectOutline, removeRoom } from '../src/apps/room-tool';

const two = () => {
  const one = singleRoomPlan(6, 5, 2.6);
  const made = interpretStroke(one, [one.rooms[0]!.x + 6, one.rooms[0]!.z], [one.rooms[0]!.x + 10, one.rooms[0]!.z + 4], { step: 0.5, reach: 0.3, click: 0.3, opening: 'passage', width: 0.9 });
  if (made.kind !== 'room') throw new Error(made.kind);
  return made;
};

describe('outil Pièces', () => {
  it('pose un pilier seulement dans une pièce', () => {
    const plan = singleRoomPlan(6, 5, 2.6);
    const room = plan.rooms[0]!;
    const inside = addPillar(plan, room.x + 1, room.z + 1);
    expect('plan' in inside && inside.plan.pillars).toHaveLength(1);
    expect(addPillar(plan, room.x - 5, room.z)).toEqual({ reason: 'Un pilier se pose dans une pièce.' });
  });

  it('supprime une pièce mais garde la dernière', () => {
    const made = two();
    const plan = floorPlanSchema.parse(made.plan);
    const removed = removeRoom(plan, made.id);
    expect('plan' in removed && removed.plan.rooms).toHaveLength(1);
    const last = 'plan' in removed ? removeRoom(removed.plan, removed.plan.rooms[0]!.id) : undefined;
    expect(last).toEqual({ reason: 'Un étage garde au moins une pièce.' });
  });

  it('refuse un déplacement qui fait chevaucher deux pièces', () => {
    const made = two();
    const plan = floorPlanSchema.parse(made.plan);
    const added = plan.rooms.find(item => item.id === made.id)!;
    const onTop = moveRoom(plan, made.id, plan.rooms[0]!.x + 1, added.z);
    expect('reason' in checked(plan, onTop)).toBe(true);
    const away = moveRoom(plan, made.id, added.x + 2, added.z);
    expect('plan' in checked(plan, away)).toBe(true);
  });

  it('dessine le contour d’un rectangle en quatre côtés', () => {
    const [guide] = rectOutline([{ x: 0, z: 0, width: 2, depth: 1 }], 0.1, [1, 1, 1]);
    expect(guide!.points).toHaveLength(24);
  });
});
