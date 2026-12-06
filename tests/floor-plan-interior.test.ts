import { describe, expect, it } from 'vitest';
import { applyFloorPlan, checkFloorPlan, floorPlanEntities, floorPlanRoom, moveRoom, movePartition, partitionBoxes, planSegments, singleRoomPlan } from '../src/content/floor-plan';
import { interpretPartition, interpretStroke } from '../src/content/floor-plan-ops';
import { floorPlanSchema, ROOM_SCHEMA_VERSION, type Entity, type FloorPlan } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

const box = (entity: Entity) => ({
  min: entity.position.map((value, axis) => value - entity.size[axis]! / 2),
  max: entity.position.map((value, axis) => value + entity.size[axis]! / 2),
});
const blocked = (entities: readonly Entity[], x: number, y: number, z: number) => entities.some(entity => {
  if (!entity.solid) return false;
  const { min, max } = box(entity);
  return x > min[0]! && x < max[0]! && y > min[1]! && y < max[1]! && z > min[2]! && z < max[2]!;
});
/** Whether two boxes share some volume (touching is not overlapping). */
const overlap = (a: Entity, b: Entity) => {
  const [p, q] = [box(a), box(b)];
  return [0, 1, 2].every(axis => Math.min(p.max[axis]!, q.max[axis]!) - Math.max(p.min[axis]!, q.min[axis]!) > 1e-6);
};
/** One room 6 × 5 m (x −3..3, z −2.5..2.5) and another 4 m east of it, a passage between them. */
const twoRooms = (): FloorPlan => {
  const base = singleRoomPlan(6, 5);
  return floorPlanSchema.parse({
    ...base,
    rooms: [...base.rooms, { ...base.rooms[0]!, id: 'piece-2', label: 'Est', x: 3, width: 4 }],
    doors: [{ id: 'porte-1', x: 3, z: 0, kind: 'passage' }],
  });
};
const withPartition = (plan: FloorPlan, points: [number, number][]) =>
  floorPlanSchema.parse({ ...plan, partitions: [{ id: 'mur-1', points }] });

describe('murs intérieurs (ADR 0083)', () => {
  it('un mur en L dans une pièce : une boîte par côté, sans chevauchement, la pièce reste une seule pièce', () => {
    // From the north wall (z = −2.5) down to z = 0.5, then west to x = −2.
    const plan = withPartition(singleRoomPlan(6, 5), [[0, -2.5], [0, 0.5], [-2, 0.5]]);
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const walls = entities.filter(entity => entity.id.startsWith('plan-partition-mur-1-'));
    expect(walls).toHaveLength(2);
    expect(walls.every(wall => wall.structure === 'wall' && wall.solid && wall.label.includes('Mur intérieur'))).toBe(true);
    // The two sides share no volume (the corner is closed once); the only overlap with the room's
    // walls is the 5 mm of the end set into the north wall (no crack, no face in the same plane).
    const structure = entities.filter(entity => entity.structure === 'wall');
    expect(overlap(walls[0]!, walls[1]!)).toBe(false);
    const touched = structure.filter(other => !walls.includes(other) && walls.some(wall => overlap(wall, other)));
    expect(touched.map(other => box(other).max[2])).toEqual([-2.5 + 0.075]);
    expect(blocked(entities, 0, 1, 0.5)).toBe(true);
    // The end against the north wall stops at its face (5 mm into it), the free end where it was drawn.
    const along = walls.find(wall => wall.size[2] > wall.size[0])!;
    expect(box(along).min[2]).toBeCloseTo(-2.5 + 0.075 - 0.005, 6);
    const across = walls.find(wall => wall.size[0] > wall.size[2])!;
    expect(box(across).min[0]).toBeCloseTo(-2, 6);
    // One room, one floor: nothing split it.
    expect(plan.rooms).toHaveLength(1);
    expect(planSegments(plan).filter(item => item.kind === 'wall')).toHaveLength(4);
    // R-01 is stopped by it.
    const world = new World(floorPlanRoom(plan, 'interieur', 'Intérieur'));
    world.player[0] = 1;
    world.player[2] = 0;
    for (let i = 0; i < 120; i++) world.step(-1, 0, 1 / 30);
    expect(world.player[0]).toBeGreaterThan(0.075);
  });

  it('va du sol au plafond, dans la finition des murs de sa pièce sur toutes ses faces', () => {
    const plan = withPartition(singleRoomPlan(6, 5), [[-1, 0], [1, 0]]);
    const [wall] = floorPlanEntities(plan).filter(entity => entity.id.startsWith('plan-partition-'));
    expect(wall!.size[1]).toBe(plan.height);
    expect(wall!.position[1]).toBeCloseTo(plan.height / 2, 6);
    expect(wall!.surface).toEqual({ material: plan.rooms[0]!.walls.material, tint: plan.rooms[0]!.walls.tint });
  });

  it('refuse un mur hors pièce, à cheval sur deux pièces, en biais, qui revient sur lui-même ou bouche une ouverture', () => {
    const plan = twoRooms();
    const reason = (points: [number, number][]) => interpretPartition(plan, points);
    expect(reason([[-5, 0], [-4, 0]])).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/dans une pièce/) });
    expect(reason([[1, -1], [4, -1]])).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/seule pièce/) });
    expect(reason([[0, 0], [1, 1]])).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/biais/) });
    expect(reason([[0, 0], [2, 0], [1, 0]])).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/revient/) });
    // Ending on the passage between the two rooms (x = 3, z −0.45..0.45).
    expect(reason([[1, 0], [3, 0]])).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/ouverture/) });
    // Along a wall of the room: refused (it would be inside that wall).
    expect(reason([[-2, -2.5], [2, -2.5]])).toMatchObject({ kind: 'invalid' });
    // A pillar on it is refused by the plan check.
    const pillared = floorPlanSchema.parse({ ...withPartition(plan, [[-1, 1], [1, 1]]), pillars: [{ id: 'p', x: 0, z: 1, size: 0.3 }] });
    expect(checkFloorPlan(pillared).join()).toMatch(/touche un mur intérieur/);
  });

  it('les points en ligne se fondent, et le mur reçoit un identifiant libre', () => {
    const result = interpretPartition(singleRoomPlan(6, 5), [[-2, 1], [-1, 1], [-1, 1], [1, 1], [1, -1]]);
    expect(result.kind).toBe('interior');
    if (result.kind !== 'interior') return;
    expect(result.points).toEqual([[-2, 1], [1, 1], [1, -1]]);
    expect(result.plan.partitions).toEqual([{ id: 'mur-1', points: [[-2, 1], [1, 1], [1, -1]] }]);
    expect(interpretPartition(result.plan, [[-2, -1], [0, -1]])).toMatchObject({ kind: 'interior', id: 'mur-2' });
  });

  it('suit sa pièce quand elle bouge, se déplace seul, et R-01 ne démarre pas dedans', () => {
    const plan = withPartition(twoRooms(), [[-2, 0], [2, 0]]);
    const moved = moveRoom(plan, 'piece-1', -5, -3.5);
    expect(moved.partitions[0]!.points).toEqual([[-4, -1], [0, -1]]);
    expect(movePartition(plan, 'mur-1', 0, 1).partitions[0]!.points).toEqual([[-2, 1], [2, 1]]);
    // The middle of the first room is in the wall: R-01 starts at the nearest free spot.
    const room = floorPlanRoom(plan, 'depart', 'Départ');
    expect(Math.abs(room.spawn[2])).toBeGreaterThanOrEqual(0.3);
    expect(blocked(room.entities, room.spawn[0], 0.2, room.spawn[2])).toBe(false);
    // Applied to a room whose start was there, the start moves too.
    const before = floorPlanRoom(twoRooms(), 'depart', 'Départ');
    const after = applyFloorPlan(before, plan);
    expect(blocked(after.entities, after.spawn[0], 0.2, after.spawn[2])).toBe(false);
  });

  it('compte dans le budget de structure et reste dans le groupe de sa pièce', () => {
    const plan = withPartition(singleRoomPlan(6, 5), [[-2, -1], [2, -1], [2, 1]]);
    const without = floorPlanEntities(singleRoomPlan(6, 5)).length;
    expect(floorPlanEntities(plan).length).toBe(without + partitionBoxes(plan, plan.partitions[0]!).length);
  });
});

describe('ouvertures sur l’extérieur', () => {
  it('un passage bas sur un mur extérieur est fermé par une chatière tournée vers la pièce', () => {
    // West wall (x = −3) and north wall (z = −2.5) of a lone room.
    const plan = floorPlanSchema.parse({ ...singleRoomPlan(6, 5), doors: [
      { id: 'ouest', x: -3, z: 0, kind: 'crawl', width: 0.6, height: 0.55 },
      { id: 'nord', x: 0, z: -2.5, kind: 'crawl', width: 0.6, height: 0.55 },
    ] });
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const west = entities.find(entity => entity.id === 'plan-door-ouest')!;
    expect(west).toMatchObject({ model: 'robot-flap', structure: 'door', solid: true, yaw: 1 });
    expect(west.mechanism).toBeUndefined();
    expect(west.size[0]).toBeLessThan(west.size[2]);
    const north = entities.find(entity => entity.id === 'plan-door-nord')!;
    expect(north.model).toBe('robot-flap');
    expect(north.yaw).toBeUndefined();
    // Shut: R-01 cannot leave through it.
    expect(blocked(entities, -3, 0.2, 0)).toBe(true);
    // A room behind it: an open low passage again, no flap.
    const behind = floorPlanSchema.parse({ ...plan, rooms: [...plan.rooms, { ...plan.rooms[0]!, id: 'piece-2', label: 'Ouest', x: -7, width: 4 }] });
    expect(floorPlanEntities(behind).some(entity => entity.id === 'plan-door-ouest')).toBe(false);
    expect(blocked(floorPlanEntities(behind), -3, 0.2, 0)).toBe(false);
  });

  it('le stylo pose une porte fermée quand on clique un passage sur l’extérieur', () => {
    const options = { step: 0.5, reach: 0.2, click: 0.15, opening: 'arch' as const, width: 2 };
    const stroke = interpretStroke(singleRoomPlan(6, 5), [0, 2.5], [0, 2.5], options);
    expect(stroke).toMatchObject({ kind: 'opening', note: expect.stringMatching(/posée en porte fermée/) });
    if (stroke.kind === 'opening') {
      const door = stroke.plan.doors[0]!;
      expect(door).toMatchObject({ kind: 'door', width: 2 });
      expect(door.height).toBeLessThan(stroke.plan.height);
      expect(floorPlanEntities(stroke.plan).find(entity => entity.id === `plan-door-${door.id}`)!.label).toMatch(/condamnée/);
    }
  });
});

describe('formes des piliers', () => {
  it('chaque forme dessine son modèle du kit et garde la boîte carrée pour les collisions', () => {
    const shapes = ['square', 'round', 'base', 'octagon', 'steel', 'industrial'] as const;
    const plan = floorPlanSchema.parse({ ...singleRoomPlan(8, 6), pillars: shapes.map((shape, index) => ({ id: `p${index}`, x: -2.5 + index, z: 0, size: 0.4, shape })) });
    expect(checkFloorPlan(plan)).toEqual([]);
    const pillars = floorPlanEntities(plan).filter(entity => entity.structure === 'pillar');
    expect(pillars.map(entity => entity.model)).toEqual([undefined, 'round-column', 'plinth-column', 'octagonal-column', 'steel-column', 'pillar']);
    for (const entity of pillars) expect(entity.size).toEqual([0.4, plan.height, 0.4]);
    // The square one keeps the walls' finish; a room built from it is valid.
    expect(pillars[0]!.surface).toBeDefined();
    expect(roomSchema.safeParse(floorPlanRoom(plan, 'piliers', 'Piliers')).success).toBe(true);
  });

  it('une salle v35 se relit en v36 sans changement, un pilier sans forme reste carré', () => {
    const room = floorPlanRoom(singleRoomPlan(), 'ancienne', 'Ancienne');
    const old = { ...room, schemaVersion: 35, floorPlan: { ...room.floorPlan!, partitions: undefined, pillars: [{ id: 'p', x: 0, z: 0, size: 0.3 }] } };
    const migrated = roomSchema.parse(migrateRoom(JSON.parse(JSON.stringify(old))));
    expect(migrated.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(36);
    expect(migrated.floorPlan!.partitions).toEqual([]);
    expect(migrated.floorPlan!.pillars[0]!.shape).toBeUndefined();
  });
});
