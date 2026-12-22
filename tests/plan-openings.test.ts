import { describe, expect, it } from 'vitest';
import { applyFloorPlan, floorPlanRoom, planLamps, planWithEditedLamps, restyleDoor, singleRoomPlan } from '../src/content/floor-plan';
import { planElementOf } from '../src/content/floor-plan-element';
import { interpretStroke, roomOfRects } from '../src/content/floor-plan-ops';
import { bareOpenings, openingCommanded, openingPart, openingThrough, planDoorOf, withoutOpening } from '../src/content/plan-openings';
import { roomBeside } from '../src/content/rooms-in-view';
import { floorPlanSchema, type Room } from '../src/content/room';

const base = () => {
  const one = singleRoomPlan(6, 6);
  return floorPlanSchema.parse({ ...one, rooms: [{ ...one.rooms[0]!, theme: 'office', lights: true }] });
};
/** A room 4 × 4 m east of the first one (x 3), joined by a passage. */
const joined = () => {
  const made = roomBeside(base(), [7, -2], [3, 2], 0.5, 'passage');
  if (!made || !('plan' in made)) throw new Error('pièce refusée');
  return made.plan;
};

describe('ouvertures du plan dans la vue (PIECES-21)', () => {
  it('une ouverture se choisit par son encadrement ou par son trou, et se supprime', () => {
    const plan = joined();
    const id = plan.doors[0]!.id;
    const room = floorPlanRoom(plan, 'r', 'R');
    const part = openingPart(room.entities, id)!;
    expect(part).toBe(`plan-frame-${id}`);
    expect(planDoorOf(plan, part)?.id).toBe(id);
    expect(planElementOf(plan, room.entities.find(item => item.id === part)!)).toEqual({ kind: 'door', id });
    expect(openingThrough(plan, [0, 1, 0], [1, 0, 0])).toEqual({ door: id, storey: 0, distance: 3 });
    // Beside the hole, over it, behind.
    expect(openingThrough(plan, [0, 1, 1.5], [1, 0, 0])).toBeUndefined();
    expect(openingThrough(plan, [0, 2.4, 0], [1, 0, 0])).toBeUndefined();
    expect(openingThrough(plan, [0, 1, 0], [-1, 0, 0])).toBeUndefined();
    const shut = applyFloorPlan(room, withoutOpening(plan, id));
    expect(shut.floorPlan!.doors).toEqual([]);
    expect(shut.entities.some(item => planDoorOf(plan, item.id))).toBe(false);
  });

  it('une arche n’a aucune pièce à cliquer : son trou la trouve', () => {
    const plan = joined();
    const id = plan.doors[0]!.id;
    const arch = floorPlanSchema.parse(restyleDoor({ ...plan, doors: plan.doors.map(door => ({ ...door, frame: 'none' as const })) }, id, { kind: 'arch' }));
    expect(openingPart(floorPlanRoom(arch, 'r', 'R').entities, id)).toBeUndefined();
    expect(bareOpenings(floorPlanRoom(arch, 'r', 'R')).map(door => door.id)).toEqual([id]);
    expect(bareOpenings(floorPlanRoom(plan, 'r', 'R'))).toEqual([]);
    expect(openingThrough(arch, [0, 1, 0], [1, 0, 0])?.door).toBe(id);
  });

  it('une porte automatique à deux vantaux se supprime ; une porte câblée par l’auteur, non', () => {
    const made = interpretStroke({ ...joined(), doors: [] }, [3, 0], [3, 0], { step: 0.05, reach: 0.3, click: 0.3, opening: 'door', motion: 'swing2', width: 1.2 });
    if (made.kind !== 'opening') throw new Error('porte refusée');
    const plan = floorPlanSchema.parse({ ...made.plan, doors: made.plan.doors.map(door => ({ ...door, auto: true })) });
    const room = floorPlanRoom(plan, 'r', 'R');
    expect(room.links.length).toBe(2);
    expect(openingCommanded(room, made.id)).toBe(false);
    expect(openingCommanded({ ...room, links: [...room.links, { ...room.links[0]!, from: 'bouton', to: `plan-door-${made.id}` }] }, made.id)).toBe(true);
  });
});

describe('lampes du plan changées dans la vue (PIECES-22)', () => {
  const start = () => floorPlanRoom(base(), 'r', 'R');
  const edited = (room: Room, change: (entities: Room['entities']) => Room['entities']) => {
    const after = { ...room, entities: change(room.entities) };
    const made = planWithEditedLamps(room, after)!;
    return { made, room: applyFloorPlan(room, made.plan) };
  };
  const lights = (room: Room) => room.entities.filter(item => item.structure === 'light');

  it('supprimée, elle ne revient ni quand la pièce est redessinée, ni quand elle est déplacée', () => {
    const room = start();
    const before = lights(room);
    const { room: next } = edited(room, all => all.filter(item => item !== before[1]));
    expect(lights(next).map(item => item.position)).toEqual(before.filter((_, index) => index !== 1).map(item => item.position));
    const plan = next.floorPlan!;
    const moved = applyFloorPlan(next, { ...plan, rooms: plan.rooms.map(item => ({ ...item, depth: 7 })) });
    expect(lights(moved)).toHaveLength(before.length - 1);
  });

  it('déplacée, tournée vers le bas, réglée : le plan le garde, et une suppression d’une autre aussi', () => {
    const room = start();
    const [first, second] = lights(room);
    const { made, room: next } = edited(room, all => all.map(item => item === first
      ? { ...item, color: '#ff0000', position: [item.position[0] + 0.5, item.position[1] - 0.4, item.position[2]], mechanism: { ...item.mechanism, intensity: 7, range: 9, on: false } } as typeof item : item).filter(item => item !== second));
    const id = made.renamed.get(first!.id)!;
    const again = applyFloorPlan(next, next.floorPlan!).entities.find(item => item.id === id)!;
    expect(again).toMatchObject({ color: '#ff0000', mechanism: { intensity: 7, range: 9, on: false } });
    expect(again.position[0]).toBeCloseTo(first!.position[0] + 0.5, 3);
    expect(again.position[1]).toBeCloseTo(first!.position[1] - 0.4, 3);
    expect(lights(next)).toHaveLength(lights(room).length - 1);
    // Up again: never through the ceiling.
    const up = edited(next, all => all.map(item => item.id === id ? { ...item, position: [item.position[0], item.position[1] + 3, item.position[2]] } as typeof item : item));
    expect(up.room.entities.find(item => item.id === id)!.position[1]).toBeCloseTo(first!.position[1], 3);
  });

  it('rien de changé : pas de plan ; une taille changée est refusée ; hors des pièces aussi', () => {
    const room = start();
    const lamp = lights(room)[0]!;
    expect(planWithEditedLamps(room, room)).toBeUndefined();
    expect(() => planWithEditedLamps(room, { entities: room.entities.map(item => item === lamp ? { ...item, size: [2, 2, 2] } : item) })).toThrow(/taille/);
    expect(() => edited(room, all => all.map(item => item === lamp ? { ...item, position: [40, item.position[1], 0] } : item))).toThrow(/hors des pièces/);
  });

  it('les suspensions gardent leur hauteur ; à l’étage, les lampes restent à leur étage', () => {
    const plan = base();
    const whole = floorPlanSchema.parse({ ...plan, storeys: [{ label: 'RDC' }, { label: 'Étage 1' }],
      rooms: [plan.rooms[0]!, { ...plan.rooms[0]!, id: 'haut', label: 'Haut', storey: 1, fixtures: { kind: 'pendant', drop: 1 } }] });
    const room = floorPlanRoom(whole, 'r', 'R');
    const before = lights(room).filter(item => item.id.startsWith('plan-light-haut-'));
    const { room: next } = edited(room, all => all.filter(item => item.id !== before[0]!.id));
    const kept = lights(next).filter(item => item.id.startsWith('plan-lamp-'));
    expect(kept.map(item => [item.position, item.size])).toEqual(before.slice(1).map(item => [item.position, item.size]));
    expect(planLamps(next.floorPlan!).filter(item => item.own).every(item => item.room === 'haut')).toBe(true);
    expect(lights(next).filter(item => item.id.startsWith('plan-light-piece-1-'))).toHaveLength(lights(room).length - before.length);
  });

  it('une pièce ajoutée après garde ses lampes', () => {
    const { room } = edited(start(), all => all.filter(item => item.id !== 'plan-light-piece-1-1'));
    const made = roomOfRects(room.floorPlan!, [{ x: 3, z: -2, width: 4, depth: 4 }]);
    if (made.kind !== 'room') throw new Error('pièce refusée');
    expect(planLamps(made.plan).some(item => item.room === made.id && !item.own)).toBe(true);
  });
});
