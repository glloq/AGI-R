import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, SKIRTING_STYLES } from '../src/content/floor-plan';
import { planElementLabel, planElementOf } from '../src/content/floor-plan-element';
import { PLAN_PRESETS } from '../src/content/floor-plan-presets';
import { collisionBodies } from '../src/content/collision-bodies';
import { floorPlanSchema, type Entity, type FloorPlan } from '../src/content/room';

const finish = { floor: { material: 'concrete' }, ceiling: { material: 'plaster' }, walls: { material: 'plaster' } };
/** The pieces of skirting (PL-17c: a room's pieces are the colliders of one or two entities). */
const skirtingOf = (plan: FloorPlan) => floorPlanEntities(plan).filter(entity => entity.id.startsWith('plan-skirting-'));
const boards = (plan: FloorPlan) => collisionBodies(skirtingOf(plan)).map((piece, index) => ({ ...piece, id: `${piece.id}#${index}` }) as Entity);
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

  it('hauteur, couleur et matière choisies par l’auteur (PLINTHES-1)', () => {
    const list = boards(box({ skirtingHeight: 0.25, skirtingFinish: { material: 'tiles', tint: '#2f6f8f' }, raise: 0.3 }));
    expect(list).toHaveLength(4);
    for (const entity of list) {
      expect(entity.size[1]).toBeCloseTo(0.25);
      expect(entity.position[1]).toBeCloseTo(0.3 + 0.125);
      expect(entity.surface).toEqual({ material: 'tiles', tint: '#2f6f8f' });
    }
    // The floor's mat keeps the floor's finish, unless it is given one.
    expect(boards(box({ skirting: 'cove' }))[0]!.surface).toEqual(finish.floor);
    expect(boards(box({ skirting: 'cove', skirtingFinish: { material: 'brick' } }))[0]!.surface).toEqual({ material: 'brick' });
    expect(() => box({ skirtingHeight: 0.5 })).toThrow();
  });

  it('choisies dans la vue, elles désignent leur pièce', () => {
    const plan = box();
    const element = planElementOf(plan, skirtingOf(plan)[0]!)!;
    expect(element).toEqual({ kind: 'room', id: 'a', part: 'skirting' });
    expect(planElementLabel(plan, element)).toBe('Plinthes · A');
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
    // Round the pillar (4.5, 2; 40 cm): four pieces in a band as thick as the boards.
    const around = list.filter(piece => Math.abs(piece.position[0] - 4.5) < 0.3 && Math.abs(piece.position[2] - 2) < 0.3);
    expect(around).toHaveLength(4);
    const xs = around.flatMap(piece => span(piece, 0));
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(0.4 + 2 * t);
    // The whole room's skirting is one entity (PL-17c): fewer than 12 pieces.
    expect(skirtingOf(plan)).toHaveLength(1);
    // Every piece of skirting stays clear of the others, of the walls and of the feet it surrounds.
    const pieces = list;
    const solids = collisionBodies(floorPlanEntities(plan).filter(entity => entity.solid && !entity.id.startsWith('plan-skirting-') && entity.structure !== 'floor' && entity.structure !== 'ceiling'));
    const overlap = (a: Entity, b: Entity) => [0, 1, 2].every(axis => Math.abs(a.position[axis]! - b.position[axis]!) < (a.size[axis]! + b.size[axis]!) / 2 - 1e-6);
    for (const [i, a] of pieces.entries()) {
      for (const b of pieces.slice(i + 1)) expect(overlap(a, b), `${a.id} / ${b.id}`).toBe(false);
      for (const b of solids) expect(overlap(a, b), `${a.id} / ${b.id}`).toBe(false);
    }
    // The partition's ring (x 1.95..2.05, z 0..2.5): its two long sides and its free end.
    const ring = pieces.filter(piece => Math.abs(piece.position[0] - 2) < 0.1 && piece.position[2] > 0.1);
    expect(ring.length).toBeGreaterThanOrEqual(3);
  });

  it('des plinthes dans toutes les pièces de chaque plan modèle ne coûtent qu’un ou deux éléments par pièce (PL-17c)', () => {
    for (const preset of PLAN_PRESETS) {
      const bare = preset.make();
      const all = { ...bare, rooms: bare.rooms.map(room => ({ ...room, skirting: 'wood' as const })) };
      const added = floorPlanEntities(all).length - floorPlanEntities(bare).length;
      expect(added, preset.id).toBeLessThanOrEqual(2 * bare.rooms.length);
      expect(checkFloorPlan(all), preset.id).toEqual(checkFloorPlan(bare));
    }
  });
});
