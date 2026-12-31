// Lot PIECES-8 (greg, 2026-12-18) : ascenseurs entre deux étages, posés depuis l'outil « Pièces ».
import { describe, expect, it } from 'vitest';
import { addHatch } from '../src/apps/room-tool';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { nextId } from '../src/content/floor-plan-ops';
import { addLift, liftProblems } from '../src/content/floor-plan-lifts';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { addStoreyOnTop, removeTopStorey } from '../src/content/rooms-in-view';

const twoStoreys = () => {
  const up = addStoreyOnTop(singleRoomPlan(6, 5, 2.6));
  if ('reason' in up) throw new Error(up.reason);
  return up.plan;
};

describe('ascenseurs entre étages', () => {
  it('une trappe et un ascenseur percent le même sol, sans deux morceaux du même nom (CONTROLE-1)', () => {
    const plan = twoStoreys();
    const room = plan.rooms[0]!;
    const lift = addLift(plan, 0, room.x + 3, room.z + 2.5, used => nextId('ascenseur', used));
    if ('reason' in lift) throw new Error(lift.reason);
    for (const [x, z] of [[1, 2.5], [5, 2.5], [3, 1], [1, 1]] as const) {
      const made = addHatch(lift.plan, 1, room.x + x, room.z + z);
      if ('reason' in made) throw new Error(made.reason);
      const ids = floorPlanEntities(made.plan).map(entity => entity.id);
      expect(ids.filter((id, index) => ids.indexOf(id) !== index), `${x} ; ${z}`).toEqual([]);
    }
  });

  it('pose un ascenseur qui monte du rez à l’étage, plateforme et dalles percées', () => {
    const plan = twoStoreys();
    const room = plan.rooms[0]!;
    const made = addLift(plan, 0, room.x + 1, room.z + 1, used => nextId('ascenseur', used));
    if ('reason' in made) throw new Error(made.reason);
    expect(made.plan.lifts).toEqual([{ id: 'ascenseur-1', storey: 1, x: room.x + 1, z: room.z + 1, width: 1.2, depth: 1.2, mode: 'auto' }]);
    expect(checkFloorPlan(made.plan)).toEqual([]);
    const built = floorPlanRoom(made.plan, 'salle-test', 'Test');
    const deck = built.entities.find(entity => entity.id === 'plan-lift-ascenseur-1')!;
    expect(deck.mechanism).toMatchObject({ type: 'elevator', mode: 'auto', travel: storeyElevation(made.plan, 1) });
    // Nothing of the upper floor stays over the shaft.
    const top = storeyElevation(made.plan, 1);
    const over = built.entities.filter(entity => (entity.structure === 'floor' || entity.structure === 'ceiling') && entity.id !== deck.id
      && Math.abs(entity.position[1] - top) < 0.4 && Math.abs(entity.position[0] - (room.x + 1)) < entity.size[0] / 2 - 0.1 && Math.abs(entity.position[2] - (room.z + 1)) < entity.size[2] / 2 - 0.1);
    expect(over).toEqual([]);
  });

  it('descend depuis le dernier étage, refuse sans étage ou hors pièce, part avec l’étage retiré', () => {
    const plan = twoStoreys();
    const room = plan.rooms[0]!;
    const down = addLift(plan, 1, room.x + 2, room.z + 2, used => nextId('ascenseur', used));
    expect('plan' in down && down.plan.lifts?.[0]?.storey).toBe(1);
    expect(addLift(singleRoomPlan(6, 5, 2.6), 0, 1, 1, used => nextId('ascenseur', used))).toHaveProperty('reason');
    expect(addLift(plan, 0, room.x - 5, room.z, used => nextId('ascenseur', used))).toHaveProperty('reason');
    if ('reason' in down) throw new Error(down.reason);
    const removed = removeTopStorey(down.plan);
    expect('plan' in removed && removed.plan.lifts).toBeUndefined();
    expect(liftProblems({ ...plan, lifts: [{ id: 'a', storey: 2, x: 0, z: 0, width: 1, depth: 1 }] })[0]).toContain('pas d’étage 2');
  });
});

describe('ascenseur entre étages en jeu', () => {
  it('R-01 posé dessus monte jusqu’au sol de l’étage', async () => {
    const { World } = await import('../src/runtime/world');
    const plan = twoStoreys();
    const room = plan.rooms[0]!;
    const [x, z] = [room.x + 1, room.z + 1];
    const made = addLift(plan, 0, x, z, used => nextId('ascenseur', used));
    if ('reason' in made) throw new Error(made.reason);
    const built = floorPlanRoom(made.plan, 'salle-test', 'Test');
    const world = new World({ ...built, spawn: [x, 0.1, z] });
    const top = storeyElevation(made.plan, 1);
    let highest = 0;
    for (let tick = 0; tick < 30 * 14; tick++) {
      world.step(0, 0, 1 / 30);
      highest = Math.max(highest, world.player[1]);
    }
    expect(highest).toBeGreaterThan(top - 0.1);
  });
});

describe('boutons d’appel aux paliers (ESC-4)', () => {
  it('un ascenseur à la demande a un bouton par étage, du côté qui a de la place', () => {
    const plan = twoStoreys();
    const room = plan.rooms[0]!;
    const made = addLift(plan, 0, room.x + 1, room.z + 1, used => nextId('ascenseur', used));
    if ('reason' in made) throw new Error(made.reason);
    const auto = { ...made.plan, lifts: made.plan.lifts!.map(lift => ({ ...lift, mode: 'auto' as const })) };
    const built = floorPlanRoom(auto, 'salle-test', 'Test');
    const deck = built.entities.find(entity => entity.id === 'plan-lift-ascenseur-1')!;
    expect(deck.mechanism).toMatchObject({ calls: ['plan-lift-ascenseur-1-appel-0', 'plan-lift-ascenseur-1-appel-1'] });
    const buttons = built.entities.filter(entity => entity.mechanism?.type === 'timed-button');
    expect(buttons.map(entity => entity.id)).toEqual(['plan-lift-ascenseur-1-appel-0', 'plan-lift-ascenseur-1-appel-1']);
    // Each on its floor, outside the shaft.
    expect(buttons[1]!.position[1]).toBeCloseTo(storeyElevation(auto, 1) + 0.45, 3);
    for (const button of buttons) {
      expect(Math.abs(button.position[0] - (room.x + 1)) > 0.6 || Math.abs(button.position[2] - (room.z + 1)) > 0.6).toBe(true);
    }
    // The cycle lift has none.
    const cycle = { ...made.plan, lifts: made.plan.lifts!.map(lift => ({ ...lift, mode: 'cycle' as const })) };
    expect(floorPlanRoom(cycle, 'salle-test', 'Test').entities.some(entity => entity.id.includes('-appel-'))).toBe(false);
  });
});

it('les boutons de palier sont reconstruits avec le plan, jamais en double (ESC-4)', async () => {
  const { applyFloorPlan } = await import('../src/content/floor-plan');
  const plan = twoStoreys();
  const room = plan.rooms[0]!;
  const made = addLift(plan, 0, room.x + 1, room.z + 1, used => nextId('ascenseur', used));
  if ('reason' in made) throw new Error(made.reason);
  const auto = { ...made.plan, lifts: made.plan.lifts!.map(lift => ({ ...lift, mode: 'auto' as const })) };
  const once = floorPlanRoom(auto, 'salle-test', 'Test');
  const twice = applyFloorPlan(applyFloorPlan(once, auto), auto);
  expect(twice.entities.filter(entity => entity.id.includes('-appel-')).length).toBe(4);
});
