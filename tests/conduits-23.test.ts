// Lot CONDUITS-23 (docs/117 § 24, greg 2026-12-29) : des trappes à niveau d'accès n'importe où dans un conduit.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanLinks, floorPlanRoom, rebuiltByPlan, singleRoomPlan } from '../src/content/floor-plan';
import { gateRoom } from '../src/content/floor-plan-ducts';
import { planElementOf } from '../src/content/floor-plan-element';
import { extendDuct, insertDuctPoint, removeDuctPoint, setDuctGates } from '../src/content/floor-plan-ops';
import { ACCESS_MEMORY, accessGiver, gateAccess, withAccessAtStart, withAccessGiver, withGateAccess, withoutLostGates } from '../src/content/duct-access';
import { floorPlanSchema, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

type Gate = { n: number; side: number; at: number; opens?: 'auto' | 'level'; slide?: 'down' | 'left' | 'right'; look?: 'grate' | 'flap' };
const plan = (hatches: Gate[], more: object = {}) => floorPlanSchema.parse({ ...singleRoomPlan(14, 8), ducts: [{ id: 'conduit-1', points: [[-4, 0], [4, 0]], hatches, ...more }] });
const roomOf = (hatches: Gate[]) => {
  const base = floorPlanRoom(plan(hatches), 'conduit', 'Conduit');
  return roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } });
};
const GATE = 'plan-duct-conduit-1-gate-1';
/** Où R-01 arrive en roulant tout droit dans le conduit, `seconds` secondes. */
function drive(room: Room, seconds = 14) {
  const world = new World(roomSchema.parse(room));
  world.player[0] = -5.2;
  world.player[2] = 0;
  for (let i = 0; i < seconds * 30; i++) world.step(1, 0, 1 / 30);
  return world;
}

describe('trappes intérieures (CONDUITS-23)', () => {
  it('pose la trappe, son encadrement et son volume d’approche, là où on veut', () => {
    const made = plan([{ n: 1, side: 0, at: 2.5, opens: 'auto' }, { n: 4, side: 0, at: 5, slide: 'left', look: 'grate' }]);
    expect(checkFloorPlan(made)).toEqual([]);
    const entities = floorPlanEntities(made);
    const of = (id: string) => entities.find(item => item.id === id);
    expect(of(GATE)).toMatchObject({ position: [-1.5, 0.17, 0], structure: 'door', mechanism: { type: 'door' } });
    expect(of('plan-duct-conduit-1-gatezone-1')).toMatchObject({ mechanism: { type: 'zone' } });
    expect(of('plan-duct-conduit-1-gate-4')).toMatchObject({ model: 'vent-cover' });
    // Sans commande automatique, rien d'autre ne la fait bouger : pas de volume.
    expect(of('plan-duct-conduit-1-gatezone-4')).toBeUndefined();
    expect(floorPlanLinks(made)).toEqual([{ from: 'plan-duct-conduit-1-gatezone-1', to: GATE }]);
    for (const id of [GATE, 'plan-duct-conduit-1-gatebox-4']) expect(planElementOf(made, of(id)!)).toEqual({ kind: 'duct', id: 'conduit-1' });
  });

  it('commandée : fermée, elle arrête R-01 ; automatique, il passe', () => {
    expect(drive(roomOf([{ n: 1, side: 0, at: 4 }])).player[0]).toBeLessThan(0);
    expect(drive(roomOf([{ n: 1, side: 0, at: 4, opens: 'auto' }])).player[0]).toBeGreaterThan(1);
    expect(drive(roomOf([{ n: 1, side: 0, at: 4, opens: 'auto', slide: 'down' }])).player[0]).toBeGreaterThan(1);
  });

  it('à niveau d’accès : refusée sous le niveau, ouverte à ce niveau, par une réaction visible', () => {
    const room = withGateAccess(roomOf([{ n: 1, side: 0, at: 4, opens: 'level' }]), 'conduit-1', 1, 2);
    expect(gateAccess(room, 'conduit-1', 1)).toBe(2);
    expect(room.memories).toMatchObject([{ id: ACCESS_MEMORY, initial: 0 }]);
    expect(room.reactions).toHaveLength(1);
    expect(drive(room).player[0]).toBeLessThan(0);
    expect(drive(withAccessAtStart(room, 1)).player[0]).toBeLessThan(0);
    expect(drive(withAccessAtStart(room, 2)).player[0]).toBeGreaterThan(1);
  });

  it('le niveau demandé se change dans la même réaction, et part avec la trappe', () => {
    const room = withGateAccess(roomOf([{ n: 1, side: 0, at: 4, opens: 'level' }]), 'conduit-1', 1, 2);
    const three = withGateAccess(room, 'conduit-1', 1, 3);
    expect(three.reactions).toHaveLength(1);
    expect(gateAccess(three, 'conduit-1', 1)).toBe(3);
    expect(JSON.stringify(three.reactions)).not.toContain('niveau 2');
    expect(withGateAccess(three, 'conduit-1', 1, undefined).reactions).toEqual([]);
    const without = setDuctGates(three.floorPlan!, 'conduit-1', []);
    if ('reason' in without) throw new Error(without.reason);
    const next = withoutLostGates(rebuiltByPlan(three, without.plan));
    expect(next.reactions).toEqual([]);
    expect(roomSchema.safeParse(next).success).toBe(true);
  });

  it('un objet donne le niveau à R-01, sans jamais le baisser', () => {
    const base = roomOf([{ n: 1, side: 0, at: 4, opens: 'level' }]);
    const button = { id: 'bouton', label: 'Bouton', position: [-6, 0.5, 3], size: [0.2, 0.2, 0.2], color: '#ffffff', solid: false, mechanism: { type: 'switch', initial: false } };
    const room = withAccessGiver(roomSchema.parse({ ...base, entities: [...base.entities, button] }), 2, 'bouton');
    expect(roomSchema.safeParse(room).success).toBe(true);
    expect(accessGiver(room, 2)).toBe('bouton');
    expect(accessGiver(room, 3)).toBeUndefined();
    expect(withAccessGiver(room, 2, undefined).reactions).toEqual([]);
  });

  it('refuse un coude, une ouverture, une autre trappe ou un embranchement, avec la raison', () => {
    const bent = { points: [[-4, 0], [0, 0], [0, 3]] };
    expect(checkFloorPlan(plan([{ n: 1, side: 0, at: 3.9 }], bent)).join()).toMatch(/partie droite et à plat/);
    expect(checkFloorPlan(plan([{ n: 1, side: 0, at: 4 }], { openings: [{ side: 0, at: 4, face: 'top' }] })).join()).toMatch(/partie droite et à plat/);
    expect(checkFloorPlan(plan([{ n: 1, side: 0, at: 4 }, { n: 2, side: 0, at: 4.1 }])).join()).toMatch(/partie droite et à plat/);
    const branch = floorPlanSchema.parse({ ...plan([{ n: 1, side: 0, at: 4 }]), ducts: [...plan([{ n: 1, side: 0, at: 4 }]).ducts, { id: 'conduit-2', points: [[0, 0], [0, 3]] }] });
    expect(checkFloorPlan(branch).join()).toMatch(/embranchement/);
    // La place libre est donnée à l'outil, qui y amène la trappe.
    const free = gateRoom(branch.ducts[0]!, 0, branch.ducts, 1);
    expect(free).toHaveLength(2);
    expect(free[0]![1]).toBeLessThan(4);
  });

  it('suit son côté quand le conduit gagne ou perd un point, ou s’allonge', () => {
    const made = plan([{ n: 1, side: 0, at: 5 }]);
    const cut = insertDuctPoint(made, 'conduit-1', 0, [-1, 0]);
    if ('reason' in cut) throw new Error(cut.reason);
    expect(cut.plan.ducts[0]!.hatches).toEqual([{ n: 1, side: 1, at: 2 }]);
    const back = removeDuctPoint(cut.plan, 'conduit-1', 1);
    if ('reason' in back) throw new Error(back.reason);
    expect(back.plan.ducts[0]!.hatches).toEqual([{ n: 1, side: 0, at: 5 }]);
    const longer = extendDuct(made, 'conduit-1', 0, [[-5, 0]], [0]);
    if ('reason' in longer) throw new Error(longer.reason);
    expect(longer.plan.ducts[0]!.hatches).toEqual([{ n: 1, side: 0, at: 6 }]);
  });
});
