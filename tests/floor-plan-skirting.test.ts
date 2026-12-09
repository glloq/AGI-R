import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, SKIRTING_STYLES } from '../src/content/floor-plan';
import { PLAN_PRESETS } from '../src/content/floor-plan-presets';
import { collisionBodies } from '../src/content/collision-bodies';
import { floorPlanSchema, type Entity, type FloorPlan } from '../src/content/room';

const finish = { floor: { material: 'concrete' }, ceiling: { material: 'plaster' }, walls: { material: 'plaster' } };
const boards = (plan: FloorPlan) => floorPlanEntities(plan).filter(entity => entity.id.startsWith('plan-skirting-'));
const span = (entity: Entity, axis: 0 | 2) => [entity.position[axis] - entity.size[axis] / 2, entity.position[axis] + entity.size[axis] / 2].map(value => Math.round(value * 1000) / 1000);

describe('plinthes d’une pièce (PL-17)', () => {
  const box = (extra: Partial<FloorPlan['rooms'][number]> = {}) => floorPlanSchema.parse({
    version: 1, height: 2.6, wall: 0.1, doors: [],
    rooms: [JSON.parse(JSON.stringify({ id: 'a', label: 'A', x: 0, z: 0, width: 4, depth: 3, ...finish, skirting: 'wood', ...extra }))],
  });

  it('borde les quatre murs, les planches en X jusqu’aux murs, celles en Z contre elles', () => {
    const list = boards(box());
    const wood = SKIRTING_STYLES.wood;
    expect(list).toHaveLength(4);
    const alongX = list.filter(entity => entity.size[0] > entity.size[2]);
    const alongZ = list.filter(entity => entity.size[2] > entity.size[0]);
    expect(alongX.map(entity => span(entity, 0))).toEqual([[0.05, 3.95], [0.05, 3.95]]);
    expect(alongZ.map(entity => span(entity, 2))).toEqual([[0.07, 2.93], [0.07, 2.93]]);
    expect(alongX.map(entity => span(entity, 2)).sort((a, b) => a[0]! - b[0]!)).toEqual([[0.05, 0.07], [2.93, 2.95]]);
    for (const entity of list) {
      expect(entity.size[1]).toBeCloseTo(wood.height);
      expect(entity.position[1]).toBeCloseTo(wood.height / 2);
      expect(entity.surface).toEqual({ material: 'wood', tint: wood.tint });
    }
  });

  it('suit un sol surélevé et rien sans le choix', () => {
    expect(boards(box({ raise: 0.3 })).every(entity => Math.abs(entity.position[1] - 0.3 - SKIRTING_STYLES.wood.height / 2) < 1e-6)).toBe(true);
    expect(boards(box({ skirting: undefined }))).toEqual([]);
  });

  it('contourne le coin rentrant d’une pièce en L', () => {
    const plan = box({ parts: [{ x: 0, z: 3, width: 2, depth: 2 }] });
    const list = boards(plan);
    // Bottom of the long part beside the leg, from the leg's wall to the east wall: it wraps the corner.
    const ledge = list.find(entity => entity.size[0] > entity.size[2] && Math.abs(entity.position[2] - (3 - 0.05 - 0.01)) < 1e-6)!;
    expect(span(ledge, 0)).toEqual([1.93, 3.95]);
    // The leg's east wall (x = 2, its board on the west side) runs up to the ledge board.
    const leg = list.find(entity => entity.size[2] > entity.size[0] && Math.abs(entity.position[0] - (2 - 0.05 - 0.01)) < 1e-6)!;
    expect(span(leg, 2)).toEqual([2.95, 4.93]);
    expect(checkFloorPlan(plan)).toEqual([]);
  });

  it('s’arrête aux ouvertures', () => {
    const plan = PLAN_PRESETS.find(item => item.id === 'apartment')!.make();
    const sejour = plan.rooms.find(room => room.id === 'sejour')!;
    const skirted = { ...plan, rooms: plan.rooms.map(room => room === sejour ? { ...room, skirting: 'painted' as const } : room) };
    const list = boards(skirted);
    expect(list.every(entity => entity.id.startsWith('plan-skirting-sejour-'))).toBe(true);
    // The north wall of the séjour (z = -1.5) has the passage at x = 0 and the arch at x = 3: no board across them.
    const north = list.filter(entity => entity.size[0] > entity.size[2] && entity.position[2] < -1);
    for (const [centre, width] of [[0, 0.9], [3, 1.6]] as const) {
      expect(north.some(entity => { const [a, b] = span(entity, 0); return a! < centre + width / 2 - 0.01 && b! > centre - width / 2 + 0.01; })).toBe(false);
    }
    expect(north.length).toBeGreaterThanOrEqual(3);
    expect(checkFloorPlan(skirted)).toEqual([]);
  });

  it('entoure un pilier et longe un mur intérieur sans chevaucher les autres plinthes (PL-17b)', () => {
    const plan = floorPlanSchema.parse({
      version: 1, height: 2.6, wall: 0.1, doors: [],
      rooms: [{ id: 'a', label: 'A', x: 0, z: 0, width: 6, depth: 4, ...finish, skirting: 'painted' }],
      pillars: [{ id: 'p1', x: 4.5, z: 2, size: 0.4 }],
      partitions: [{ id: 'm1', points: [[2, 0], [2, 2.5]] }],
    });
    expect(checkFloorPlan(plan)).toEqual([]);
    const t = SKIRTING_STYLES.painted.thickness;
    const list = boards(plan);
    const pillar = list.find(entity => entity.id === 'plan-skirting-a-pillar-p1')!;
    expect(pillar.size[0]).toBeCloseTo(0.4 + 2 * t);
    expect(pillar.size[2]).toBeCloseTo(0.4 + 2 * t);
    expect(pillar.colliders).toHaveLength(4);
    const wall = list.find(entity => entity.id === 'plan-skirting-a-partition-m1')!;
    expect(wall).toBeDefined();
    // Every piece of skirting stays clear of the others, of the walls and of the feet it surrounds.
    const pieces = collisionBodies(list);
    const solids = collisionBodies(floorPlanEntities(plan).filter(entity => entity.solid && !entity.id.startsWith('plan-skirting-') && entity.structure !== 'floor' && entity.structure !== 'ceiling'));
    const overlap = (a: Entity, b: Entity) => [0, 1, 2].every(axis => Math.abs(a.position[axis]! - b.position[axis]!) < (a.size[axis]! + b.size[axis]!) / 2 - 1e-6);
    for (const [i, a] of pieces.entries()) {
      for (const b of pieces.slice(i + 1)) expect(overlap(a, b), `${a.id} / ${b.id}`).toBe(false);
      for (const b of solids) expect(overlap(a, b), `${a.id} / ${b.id}`).toBe(false);
    }
    // The partition's ring: its two long sides and its free end (its foot on the wall is cut there).
    const ring = pieces.filter(piece => piece.id === wall.id);
    expect(ring.length).toBeGreaterThanOrEqual(3);
  });
});
