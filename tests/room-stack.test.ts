// Lot PIECES-24 (greg, 2026-12-28) : « mettre 2 étages avec des ouvertures vers une grande pièce à côté […]
// facilement éditable » : la pièce empilée, ses ouvertures répétées, une ouverture déplacée d'étage.
import { describe, expect, it } from 'vitest';
import { buildTemplate, roomTemplates, type TemplateId } from '../src/content/room-templates';
import { applyFloorPlan, checkFloorPlan, leadsNowhere, planWithMovedDoors, singleRoomPlan } from '../src/content/floor-plan';
import { planElementOf } from '../src/content/floor-plan-element';
import { storeyPlan, tallRoomOf } from '../src/content/floor-plan-storeys';
import { videRoom } from '../src/content/maps/une-piece';
import { withFloorPlan } from '../src/content/plan-from-shell';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { moveOpening, stackRoom } from '../src/content/room-stack';
import { roomTopStorey } from '../src/content/room-levels';
import { roomBeside } from '../src/content/rooms-in-view';

/** The first room (6 × 5 m) with one drawn against its east wall, a passage between them. */
function beside(link: 'none' | 'passage' = 'passage'): FloorPlan {
  const made = roomBeside(singleRoomPlan(6, 5), [7, -2], [3.1, 2], 0.1, link);
  if (!made || 'reason' in made) throw new Error('pièce');
  return made.plan;
}
const got = <T extends object>(made: T | { reason: string }): T => {
  if ('reason' in made) throw new Error(made.reason as string);
  return made as T;
};
const last = (plan: FloorPlan) => plan.rooms.at(-1)!.id;
const upstairsDoors = (plan: FloorPlan, storey: number) => {
  const own = storeyPlan(plan, storey);
  return own.doors.filter(door => !leadsNowhere(own, door));
};

describe('deux étages qui donnent sur une grande pièce', () => {
  it('empile la pièce, répète son ouverture et fait monter la grande pièce', () => {
    const plan = beside();
    for (const count of [2, 3]) {
      const made = got(stackRoom(plan, last(plan), count, true));
      expect(made.rooms).toHaveLength(count);
      expect(made.raised).toEqual(['Pièce']);
      expect(roomTopStorey(made.plan, made.plan.rooms[0]!)).toBe(count - 1);
      for (let storey = 0; storey < count; storey++) expect(upstairsDoors(made.plan, storey)).toHaveLength(1);
      expect(checkFloorPlan(made.plan)).toEqual([]);
      expect(roomSchema.safeParse(applyFloorPlan(videRoom(), made.plan)).success).toBe(true);
    }
  });

  it('dit ce qui reste trop bas, sans y toucher', () => {
    const plan = beside();
    const made = got(stackRoom(plan, last(plan), 2));
    expect(made).toMatchObject({ opened: 0, raised: [], low: ['Pièce'] });
    expect(stackRoom(made.plan, last(plan), 2)).toHaveProperty('reason');
  });

  it('déplace une ouverture le long du mur, puis à l’étage, avec son identifiant et son aspect', () => {
    const plan = beside();
    const two = got(stackRoom(plan, last(plan), 2, true)).plan;
    const door = two.doors.find(item => !item.storey)!;
    const along = got(moveOpening(two, door.id, 0, [door.x, door.z + 1], 0.05)).plan.doors.find(item => item.id === door.id)!;
    expect(along.z).toBeCloseTo(door.z + 1, 1);
    const upper = two.doors.find(item => item.storey === 1)!;
    const without = { ...two, doors: two.doors.filter(item => item.id !== upper.id) };
    const up = got(moveOpening(without, door.id, 1, [door.x, door.z], 0.05)).plan;
    expect(up.doors.find(item => item.id === door.id)).toMatchObject({ storey: 1, kind: door.kind, width: door.width });
    expect(upstairsDoors(up, 1)).toHaveLength(1);
    // Off the walls, or on a wall with nothing behind: refused, said.
    expect(moveOpening(two, door.id, 0, [0, 0], 0.05)).toHaveProperty('reason');
    expect(moveOpening(two, door.id, 0, [-3, 0], 0.05)).toEqual({ reason: expect.stringContaining('Aucune pièce derrière') });
  });

  it('une porte de l’étage glisse dans la vue comme celle du bas', () => {
    const plan = beside();
    const made = got(stackRoom(plan, last(plan), 2, true)).plan;
    const doors = floorPlanSchema.parse({ ...made, doors: made.doors.map(door => ({ ...door, kind: 'door' as const })) });
    const room = applyFloorPlan(videRoom(), doors);
    for (const door of doors.doors) {
      const next = { ...room, entities: room.entities.map(entity => (entity.id === `plan-door-${door.id}` ? { ...entity, position: [entity.position[0], entity.position[1], entity.position[2] + 0.5] as [number, number, number] } : entity)) };
      expect(planWithMovedDoors(room, next)?.doors.find(item => item.id === door.id)?.z).toBeCloseTo(door.z + 0.5, 1);
    }
  });

  it('un mur de l’étage est celui des pièces de l’étage, la partie haute est la grande pièce', () => {
    const plan = beside();
    const made = got(stackRoom(plan, last(plan), 2, true));
    const room = applyFloorPlan(videRoom(), made.plan);
    const wall = room.entities.find(entity => /^plan-wall-\d+(-e1)?$/.test(entity.id) && Math.abs(entity.position[0] - 3) < 0.1 && entity.position[1] > 3 && entity.size[2] > entity.size[0] && Math.abs(entity.position[2]) < 1.5);
    expect(planElementOf(made.plan, wall!)).toMatchObject({ kind: 'wall', rooms: expect.arrayContaining(['piece-1', made.rooms[1]]) });
    expect(storeyPlan(made.plan, 1).rooms.some(item => tallRoomOf(made.plan, item.id)?.id === 'piece-1')).toBe(true);
  });
});

it('un modèle de pièce toute faite a tout de suite des pièces modifiables', () => {
  for (const id of Object.keys(roomTemplates) as TemplateId[]) {
    const room = withFloorPlan(buildTemplate(id, { width: 6, depth: 5, height: 2.6 }));
    expect(room.floorPlan?.rooms, id).toHaveLength(1);
    expect(roomSchema.safeParse(room).success, id).toBe(true);
    expect(withFloorPlan(room)).toBe(room);
  }
});

it('une ouverture vers une pièce plus basse n’a de marches que si on les demande ; celles d’avant restent', () => {
  const plan = beside();
  const flat = applyFloorPlan(videRoom(), plan);
  const steps = (room: { entities: readonly { id: string }[] }) => room.entities.filter(entity => entity.id.startsWith('plan-step-')).length;
  const raised = floorPlanSchema.parse({ ...plan, rooms: plan.rooms.map((item, index) => (index ? { ...item, raise: 0.25 } : item)) });
  // Raised in the Lab: bare, then asked for, then put away.
  const lab = applyFloorPlan(flat, raised);
  expect(steps(lab)).toBe(0);
  expect(lab.floorPlan!.doors[0]!.climb).toBe(false);
  const asked = applyFloorPlan(lab, { ...lab.floorPlan!, doors: lab.floorPlan!.doors.map(door => ({ ...door, climb: true })) });
  expect(steps(asked)).toBeGreaterThan(0);
  // A level made before, with its steps and no word about them: any other change keeps them.
  const { floorPlan: _none, ...bare } = videRoom();
  void _none;
  const old = applyFloorPlan(bare as typeof flat, raised);
  expect(steps(old)).toBeGreaterThan(0);
  expect(steps(applyFloorPlan(old, { ...raised, rooms: raised.rooms.map(item => ({ ...item, label: `${item.label} 2` })) }))).toBe(steps(old));
});

it('les murs extérieurs d’une grande pièce haute sont d’un seul tenant, le mur commun garde ses étages', () => {
  const plan = got(stackRoom(beside(), last(beside()), 3, true)).plan;
  const built = applyFloorPlan(videRoom(), plan).entities;
  const own = built.filter(entity => entity.id.startsWith('plan-wall-') && entity.label === 'Mur · Pièce' && Math.max(entity.size[0], entity.size[2]) > 3);
  expect(own).toHaveLength(3);
  for (const wall of own) expect(wall.size[1]).toBeGreaterThan(7.5);
  // Only the side shared with the pile keeps its strip, at the two floors crossed.
  expect(built.filter(entity => entity.id.startsWith('plan-void-'))).toHaveLength(2);
  expect(roomSchema.safeParse(applyFloorPlan(videRoom(), plan)).success).toBe(true);
});
