// Lot PIECES-1 : les opérations pures de l'outil « Pièces » (pilier, suppression, garde du plan).
import { describe, expect, it } from 'vitest';
import { floorPlanSchema } from '../src/content/room';
import { moveRoom, singleRoomPlan } from '../src/content/floor-plan';
import { interpretStroke } from '../src/content/floor-plan-ops';
import { addPartition, addPillar, addStairs, addStairsUp, stairsSpot, checked, rectOutline, removeRoom } from '../src/apps/room-tool';
import { storeyPlan } from '../src/content/floor-plan-storeys';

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

describe('outil Pièces : cloisons et escaliers (note 22)', () => {
  it('une cloison glissée dans une pièce, redressée sur un axe ; d’un mur à l’autre elle coupe la pièce', () => {
    const plan = singleRoomPlan(6, 5, 2.6);
    const room = plan.rooms[0]!;
    const inner = addPartition(plan, [room.x + 2, room.z + 1], [room.x + 2.1, room.z + 3]);
    expect('plan' in inner && !inner.split && inner.plan.partitions[0]!.points).toEqual([[room.x + 2, room.z + 1], [room.x + 2, room.z + 3]]);
    const across = addPartition(plan, [room.x + 3, room.z], [room.x + 3, room.z + room.depth]);
    expect('plan' in across && across.split && across.plan.rooms).toHaveLength(2);
    expect(addPartition(plan, [room.x + 1, room.z + 1], [room.x + 1.1, room.z + 1.1])).toEqual({ reason: 'Cloison : glissez au moins 30 cm dans une pièce.' });
  });

  it('un escalier vers l’étage du dessus, refusé sans étage ou hors d’une pièce', () => {
    const plan = singleRoomPlan(6, 5, 2.6);
    const room = plan.rooms[0]!;
    expect(addStairs(plan, 0, plan, room.x + 1, room.z + 2)).toEqual({ reason: 'Escalier : ajoutez d’abord un étage au-dessus (bouton « ＋ Étage » en haut de l’outil).' });
    // From the tool, the missing storey comes with them, over the room clicked (CONTROLE-1).
    const both = addStairsUp(plan, 0, room.x + 1, room.z + 2.5);
    expect('plan' in both && [both.plan.storeys?.length, both.plan.rooms.length, both.plan.stairs.length]).toEqual([2, 2, 1]);
    expect(addStairsUp(plan, 0, room.x - 5, room.z)).toHaveProperty('reason');
    // A click in the middle, no way fits from there: moved back to the nearest place that does.
    const spot = stairsSpot(plan, 0, room.x + 3.5, room.z + 2.5)!;
    expect(addStairsUp(plan, 0, spot.x, spot.z, 'human', spot.direction)).toHaveProperty('id');
    const up = floorPlanSchema.parse({ ...plan, storeys: [{ label: 'Rez' }, { label: 'Étage' }], rooms: [...plan.rooms, { ...room, id: 'haut', storey: 1 }] });
    const made = addStairs(up, 0, storeyPlan(up, 0), room.x + 1, room.z + 2.5);
    expect('plan' in made && made.plan.stairs).toHaveLength(1);
    expect('plan' in made && made.plan.stairs[0]!.direction).toBe('+x');
    expect('reason' in addStairs(up, 0, storeyPlan(up, 0), room.x - 3, room.z)).toBe(true);
  });
});
