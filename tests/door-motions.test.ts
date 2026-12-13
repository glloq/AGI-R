import { describe, expect, it } from 'vitest';
import { applyFloorPlan, checkFloorPlan, isPlanDoorLeaf, planWithMovedDoors, structureChange, doorMotion, doorMotionsFor, DOOR_LOOK_SPECS, floorPlanEntities, floorPlanLinks, floorPlanRoom, restyleDoor, singleRoomPlan } from '../src/content/floor-plan';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { World } from '../src/runtime/world';

/** Lot AC-1 (docs/93): how a door of the plan opens follows its look. */
const plan = (doors: FloorPlan['doors'] extends readonly (infer D)[] ? Partial<D>[] : never): FloorPlan => {
  const base = singleRoomPlan(6, 5);
  // West room 6 × 5 (x −3..3), east room 4 × 5 (x 3..7): the west one is the larger.
  return floorPlanSchema.parse({ ...base, rooms: [...base.rooms, { ...base.rooms[0]!, id: 'piece-2', label: 'Est', x: 3, width: 4 }], doors });
};
const find = (entities: ReturnType<typeof floorPlanEntities>, id: string) => entities.find(entity => entity.id === id);
const mechanism = (entities: ReturnType<typeof floorPlanEntities>, id: string) => find(entities, id)?.mechanism as { travel: number[]; swing?: { hinge: string; toward: string } } | undefined;

describe('mouvement des portes du plan selon leur aspect (AC-1)', () => {
  it('chaque aspect qui s’ouvre a des mouvements, son défaut en premier ; la grange ne monte jamais', () => {
    for (const [id, spec] of Object.entries(DOOR_LOOK_SPECS)) {
      if (spec.nowhere) expect(spec.motions, id).toBeUndefined();
      else expect(spec.motions?.length, id).toBeGreaterThan(0);
    }
    expect(doorMotionsFor('barn')).not.toContain('up');
    expect(doorMotionsFor(undefined)).toHaveLength(6);
  });

  it('sans mouvement écrit : l’ancien comportement si l’aspect le permet, sinon celui de l’aspect (question 740)', () => {
    expect(doorMotion({ kind: 'door' }, undefined)).toBe('up');
    expect(doorMotion({ kind: 'sliding' }, undefined)).toBe('slide');
    expect(doorMotion({ kind: 'door' }, 'rollup')).toBe('up');
    expect(doorMotion({ kind: 'door' }, 'barn')).toBe('slide');
    expect(doorMotion({ kind: 'door' }, 'wood')).toBe('swing');
    expect(doorMotion({ kind: 'sliding' }, 'glass')).toBe('slide');
    // A motion the look refuses: the look's default.
    expect(doorMotion({ kind: 'door', motion: 'swing' }, 'rollup')).toBe('up');
    expect(doorMotion({ kind: 'door', motion: 'swing2' }, 'office')).toBe('swing2');
  });

  it('construit monte, descend, coulisse, bat, à un ou deux vantaux', () => {
    const doors = plan([
      { id: 'monte', x: 3, z: -1.8, kind: 'door', width: 0.8 },
      { id: 'grange', x: 3, z: 0, kind: 'door', look: 'barn', width: 0.8 },
      { id: 'bois', x: 3, z: 1.6, kind: 'door', look: 'wood', width: 0.8 },
    ]);
    expect(checkFloorPlan(doors)).toEqual([]);
    const entities = floorPlanEntities(doors);
    expect(mechanism(entities, 'plan-door-monte')!.travel[1]).toBeGreaterThan(1.5);
    // The wall runs along z at x = 3: the barn door slides along z.
    const barn = mechanism(entities, 'plan-door-grange')!;
    expect(barn.travel[1]).toBe(0);
    expect(Math.abs(barn.travel[2]!)).toBeGreaterThan(0.7);
    // The wooden door swings into the larger (west) room, hinged at one end of the wall.
    expect(mechanism(entities, 'plan-door-bois')!.swing).toEqual({ hinge: '-z', toward: '-x' });
    const flipped = floorPlanEntities(plan([{ id: 'bois', x: 3, z: 1.6, kind: 'door', look: 'wood', width: 0.8, flip: true }]));
    expect(mechanism(flipped, 'plan-door-bois')!.swing).toEqual({ hinge: '+z', toward: '+x' });
    const down = floorPlanEntities(plan([{ id: 'grille', x: 3, z: 0, kind: 'door', look: 'bars', motion: 'down' }]));
    expect(mechanism(down, 'plan-door-grille')!.travel[1]).toBeLessThan(-1.5);
  });

  it('une double porte a deux vantaux : le second suit le premier, ouvert par la zone ou un signal', () => {
    const doors = plan([
      { id: 'vitre', x: 3, z: 0, kind: 'sliding', look: 'glass', motion: 'slide2', width: 1.2 },
      { id: 'bureau', x: 3, z: -1.6, kind: 'door', look: 'office', motion: 'swing2', width: 1.2, auto: false },
    ]);
    expect(checkFloorPlan(doors)).toEqual([]);
    const entities = floorPlanEntities(doors);
    const [a, b] = [find(entities, 'plan-door-vitre')!, find(entities, 'plan-leaf-vitre')!];
    expect(a.size[2]).toBeCloseTo(0.6);
    expect(b.size[2]).toBeCloseTo(0.6);
    expect(Math.sign((a.mechanism as { travel: number[] }).travel[2]!)).toBe(-Math.sign((b.mechanism as { travel: number[] }).travel[2]!));
    expect(mechanism(entities, 'plan-door-bureau')!.swing!.hinge).toBe('-z');
    expect(mechanism(entities, 'plan-leaf-bureau')!.swing!.hinge).toBe('+z');
    const links = floorPlanLinks(doors);
    expect(links).toContainEqual({ from: 'plan-door-vitre', to: 'plan-leaf-vitre' });
    expect(links).toContainEqual({ from: 'plan-door-bureau', to: 'plan-leaf-bureau' });
    // In play: forcing the first leaf open opens the second.
    const world = new World(floorPlanRoom(doors, 'portes', 'Portes'));
    world.force('plan-door-bureau', true);
    expect(world.active('plan-leaf-bureau')).toBe(true);
  });

  it('changer l’aspect garde le mouvement s’il lui va, sinon le retire', () => {
    const doors = plan([{ id: 'p', x: 3, z: 0, kind: 'door', look: 'office', motion: 'swing2', width: 1.2 }]);
    const glass = restyleDoor(doors, 'p', { kind: 'door', look: 'glass' }).doors[0]!;
    expect(glass.motion).toBe('swing2');
    const rollup = restyleDoor(doors, 'p', { kind: 'door', look: 'rollup' }).doors[0]!;
    expect(rollup.motion).toBeUndefined();
    const chosen = restyleDoor(doors, 'p', { kind: 'door', look: 'glass', motion: 'slide2' }).doors[0]!;
    expect(chosen.motion).toBe('slide2');
  });
});

describe('portes du plan déplacées dans la vue 3D (AC-2)', () => {
  it('glisser un vantail fait courir la porte le long de son mur, sans en sortir', () => {
    const doors = plan([{ id: 'vitre', x: 3, z: 0, kind: 'sliding', look: 'glass', motion: 'slide2', width: 1.2 }]);
    const room = floorPlanRoom(doors, 'portes', 'Portes');
    const leaf = room.entities.find(entity => entity.id === 'plan-leaf-vitre')!;
    expect(isPlanDoorLeaf(leaf)).toBe(true);
    // Moved by 0.8 m along the wall (z) and 0.5 m across it (x): only the first counts.
    const moved = { ...room, entities: room.entities.map(entity => entity.id === leaf.id ? { ...entity, position: [leaf.position[0] + 0.5, leaf.position[1], leaf.position[2] + 0.8] as [number, number, number] } : entity) };
    const next = planWithMovedDoors(room, moved)!;
    expect(next.doors[0]).toMatchObject({ x: 3, z: 0.8 });
    const rebuilt = applyFloorPlan(moved, next);
    expect(rebuilt.entities.find(entity => entity.id === 'plan-door-vitre')!.position[2]).toBeCloseTo(0.5);
    expect(structureChange(room, rebuilt)).toBeDefined();
    // Too far: it stops at the end of its wall.
    const far = { ...room, entities: room.entities.map(entity => entity.id === 'plan-door-vitre' ? { ...entity, position: [entity.position[0], entity.position[1], 40] as [number, number, number] } : entity) };
    expect(planWithMovedDoors(room, far)!.doors[0]!.z).toBeLessThan(2.5);
    expect(planWithMovedDoors(room, room)).toBeUndefined();
  });

  it('changer le mouvement d’une porte battante lui retire ses gonds', () => {
    const doors = plan([{ id: 'bois', x: 3, z: 0, kind: 'door', look: 'wood' }]);
    const room = floorPlanRoom(doors, 'portes', 'Portes');
    expect((room.entities.find(entity => entity.id === 'plan-door-bois')!.mechanism as { swing?: unknown }).swing).toBeDefined();
    const sliding = applyFloorPlan(room, restyleDoor(doors, 'bois', { kind: 'door', look: 'wood', motion: 'slide' }));
    expect((sliding.entities.find(entity => entity.id === 'plan-door-bois')!.mechanism as { swing?: unknown }).swing).toBeUndefined();
  });
});
