import { describe, expect, it } from 'vitest';
import { applyFloorPlan, checkFloorPlan, DOOR_LOOK_SPECS, doorLook, doorLooksFor, floorPlanEntities, floorPlanRoom, openingKindsFor, restyleDoor, singleRoomPlan } from '../src/content/floor-plan';
import { interpretStroke } from '../src/content/floor-plan-ops';
import { kitAssets } from '../src/content/kit-catalog';
import { floorPlanSchema, ROOM_SCHEMA_VERSION, type FloorPlan } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';

/** One room 6 × 5 m (x −3..3, z −2.5..2.5) and another east of it, a door between them; a door on the outside west wall. */
const plan = (doors: FloorPlan['doors'] extends readonly (infer D)[] ? Partial<D>[] : never): FloorPlan => {
  const base = singleRoomPlan(6, 5);
  return floorPlanSchema.parse({ ...base, rooms: [...base.rooms, { ...base.rooms[0]!, id: 'piece-2', label: 'Est', x: 3, width: 4 }], doors });
};
const door = (entities: ReturnType<typeof floorPlanEntities>, id: string) => entities.find(entity => entity.id === `plan-door-${id}`);

describe('aspects des portes du plan (ADR 0084)', () => {
  it('chaque aspect est un modèle du kit qui sait être une porte', () => {
    for (const spec of Object.values(DOOR_LOOK_SPECS)) {
      expect(kitAssets[spec.model as keyof typeof kitAssets], spec.model).toBeDefined();
      expect(kitAssets[spec.model as keyof typeof kitAssets].mechanisms.length + (spec.nowhere ? 1 : 0), spec.model).toBeGreaterThan(0);
    }
  });

  it('une porte entre deux pièces prend le modèle choisi, tourné vers la pièce, et garde son mécanisme', () => {
    const entities = floorPlanEntities(plan([
      { id: 'bois', x: 3, z: 0, kind: 'door', look: 'wood' },
      { id: 'vitre', x: 3, z: -1.8, kind: 'sliding', width: 0.8, look: 'glass' },
    ]));
    const wood = door(entities, 'bois')!;
    expect(wood).toMatchObject({ model: 'wooden-door', yaw: 3, structure: 'door', solid: true, mechanism: { type: 'door' } });
    expect(wood.label).toMatch(/^Porte bois à panneaux · /);
    // The box stays the opening: thin across the wall (x), as wide as the door along it (z).
    expect(wood.size[0]).toBeLessThan(wood.size[2]);
    expect(door(entities, 'vitre')).toMatchObject({ model: 'glass-door', mechanism: { type: 'door' } });
    // Without a look: the plain panel, no model.
    const plain = door(floorPlanEntities(plan([{ id: 'p', x: 3, z: 0, kind: 'door' }])), 'p')!;
    expect(plain.model).toBeUndefined();
    expect(plain.color).toBe('#7f8f99');
  });

  it('sur un mur extérieur : porte murée, chatière, grille ou trappe, fermées ; une pièce derrière les rend à une porte qui s’ouvre', () => {
    const outside = plan([
      { id: 'muree', x: -3, z: 0, kind: 'door', look: 'bricked' },
      { id: 'grille', x: 0, z: -2.5, kind: 'crawl', width: 0.6, height: 0.55, look: 'vent' },
      { id: 'trappe', x: 0, z: 2.5, kind: 'crawl', width: 0.6, height: 0.55, look: 'hatch' },
      { id: 'chatiere', x: -1.5, z: 2.5, kind: 'crawl', width: 0.6, height: 0.55 },
    ]);
    expect(checkFloorPlan(outside)).toEqual([]);
    const entities = floorPlanEntities(outside);
    expect(door(entities, 'muree')).toMatchObject({ model: 'bricked-doorway', label: 'Porte murée · Pièce', yaw: 1 });
    expect(door(entities, 'muree')!.mechanism).toBeUndefined();
    expect(door(entities, 'grille')).toMatchObject({ model: 'vent-cover', label: expect.stringMatching(/^Grille d’aération condamnée/) });
    expect(door(entities, 'trappe')).toMatchObject({ model: 'tilt-hatch', yaw: 2 });
    expect(door(entities, 'chatiere')).toMatchObject({ model: 'robot-flap' });
    // A room west of the bricked door: a plain door that opens (a bricked doorway never opens).
    const behind = floorPlanSchema.parse({ ...outside, rooms: [...outside.rooms, { ...outside.rooms[0]!, id: 'piece-3', label: 'Ouest', x: -7, width: 4 }] });
    const opened = door(floorPlanEntities(behind), 'muree')!;
    expect(opened.model).toBeUndefined();
    expect(opened.mechanism?.type).toBe('door');
  });

  it('un aspect qui ne va pas au type est ignoré, et le choix suit le mur', () => {
    expect(doorLook({ kind: 'door', look: 'flap' }, true)).toBeUndefined();
    expect(doorLook({ kind: 'crawl', look: 'wood' }, true)).toBe('flap');
    expect(doorLook({ kind: 'crawl' }, false)).toBeUndefined();
    expect(doorLook({ kind: 'sliding', look: 'bricked' }, false)).toBeUndefined();
    // With a room behind: only what opens; on the outside: what stays shut too; the tool: everything.
    expect(doorLooksFor('door', false)).not.toContain('bricked');
    expect(doorLooksFor('door', true)).toContain('bricked');
    expect(doorLooksFor('crawl', false)).toEqual(['flap', 'vent']);
    expect(doorLooksFor('crawl', true)).toEqual(['flap', 'vent', 'hatch']);
    expect(doorLooksFor('door', undefined)).toContain('bricked');
    expect(openingKindsFor(false)).toEqual(['passage', 'door', 'sliding', 'arch', 'crawl']);
    expect(openingKindsFor(true)).toEqual(['door', 'crawl']);
    expect(openingKindsFor(true, 'sliding')).toEqual(['door', 'sliding', 'crawl']);
  });

  it('changer le type ou l’aspect d’une porte : hauteur usuelle, aspect gardé s’il va', () => {
    const before = plan([{ id: 'p', x: 3, z: 0, kind: 'door', look: 'wood' }]);
    const sliding = restyleDoor(before, 'p', { kind: 'sliding', look: 'wood' });
    expect(sliding.doors[0]).toMatchObject({ kind: 'sliding', look: 'wood', height: 2.1 });
    const arch = restyleDoor(before, 'p', { kind: 'arch', look: 'wood' });
    expect(arch.doors[0]!.look).toBeUndefined();
    expect(arch.doors[0]!.height).toBe(before.height);
    const plain = restyleDoor(before, 'p', { kind: 'door' });
    expect('look' in plain.doors[0]!).toBe(false);
    // Applied to a room: the leaf gets its model, the content stays.
    const room = floorPlanRoom(before, 'r', 'R');
    const restyled = applyFloorPlan(room, restyleDoor(room.floorPlan!, 'p', { kind: 'door', look: 'fire' }));
    expect(restyled.entities.find(entity => entity.id === 'plan-door-p')?.model).toBe('fire-door');
  });

  it('l’outil pose l’ouverture dans l’aspect choisi quand il va au mur', () => {
    const options = { step: 0.5, reach: 0.2, click: 0.15, width: 0.6 };
    const lone = singleRoomPlan(6, 5);
    const vent = interpretStroke(lone, [0, 2.5], [0, 2.5], { ...options, opening: 'crawl', look: 'vent' });
    expect(vent.kind === 'opening' && vent.plan.doors[0]).toMatchObject({ kind: 'crawl', look: 'vent' });
    // A bricked doorway between two rooms would never open: a plain door.
    const between = interpretStroke(plan([]), [3, 0], [3, 0], { ...options, width: 0.9, opening: 'door', look: 'bricked' });
    expect(between.kind).toBe('opening');
    expect(between.kind === 'opening' && 'look' in between.plan.doors[0]!).toBe(false);
    const wood = interpretStroke(plan([]), [3, 0], [3, 0], { ...options, width: 0.9, opening: 'sliding', look: 'wood' });
    expect(wood.kind === 'opening' && wood.plan.doors[0]!.look).toBe('wood');
  });

  it('schéma v37 : un aspect inconnu est refusé ; une salle v36 migre sans changement', () => {
    expect(() => floorPlanSchema.parse({ ...singleRoomPlan(6, 5), doors: [{ id: 'p', x: -3, z: 0, kind: 'door', look: 'gold' }] })).toThrow();
    const room = floorPlanRoom(plan([{ id: 'p', x: 3, z: 0, kind: 'door' }]), 'r', 'R');
    const old = { ...room, schemaVersion: 36 };
    const migrated = roomSchema.parse(migrateRoom(old));
    expect(migrated.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(37);
    expect(migrated.floorPlan).toEqual(room.floorPlan);
  });
});
