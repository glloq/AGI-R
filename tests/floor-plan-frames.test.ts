import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, OPENING_FRAMES, SKIRTING_STYLES } from '../src/content/floor-plan';
import { interpretStroke } from '../src/content/floor-plan-ops';
import { FRAME_SIZES, FRAME_STYLES } from '../src/content/opening-frame';
import { collisionBodies } from '../src/content/collision-bodies';
import { floorPlanSchema, type Entity } from '../src/content/room';

const finish = { floor: { material: 'concrete' }, ceiling: { material: 'plaster' }, walls: { material: 'plaster' } };
const plan = (door: Record<string, unknown>, extra: Record<string, unknown> = {}) => floorPlanSchema.parse({
  version: 1, height: 2.6, wall: 0.1,
  rooms: [{ id: 'a', label: 'A', x: 0, z: 0, width: 4, depth: 3, ...finish, ...extra }, { id: 'b', label: 'B', x: 4, z: 0, width: 3, depth: 3, ...finish, ...extra }],
  doors: [{ id: 'porte-1', x: 4, z: 1.5, ...door }],
});
const frames = (entities: readonly Entity[]) => entities.filter(entity => entity.id.startsWith('plan-frame-'));

describe('encadrements des ouvertures (GR-8)', () => {
  it('sans champ, aucune ouverture n’a d’encadrement (les niveaux existants ne changent pas)', () => {
    expect(frames(floorPlanEntities(plan({ kind: 'door' })))).toEqual([]);
    expect(frames(floorPlanEntities(plan({ kind: 'door', frame: 'none' })))).toEqual([]);
  });

  it('une porte encadrée : jambages et tête autour de l’ouverture, de part et d’autre du mur', () => {
    const p = plan({ kind: 'door', frame: 'wood' });
    expect(checkFloorPlan(p)).toEqual([]);
    const [frame] = frames(floorPlanEntities(p));
    const { jamb, head, proud } = FRAME_SIZES.door;
    expect(frame).toMatchObject({ id: 'plan-frame-porte-1', structure: 'lintel', solid: true, surface: { material: FRAME_STYLES.wood.material, tint: FRAME_STYLES.wood.tint } });
    // The wall runs along Z at x = 4: the frame spans the opening (0.9 m) and its two jambs.
    expect(frame!.size[2]).toBeCloseTo(0.9 + 2 * jamb);
    expect(frame!.size[0]).toBeCloseTo(0.1 + 2 * proud);
    expect(frame!.size[1]).toBeCloseTo(2.1 + head);
    expect(collisionBodies([frame!])).toHaveLength(3);
  });

  it('autour d’un passage bas, l’encadrement est plus fin ; la structure compte un élément de plus', () => {
    const [frame] = frames(floorPlanEntities(plan({ kind: 'crawl', width: 0.6, height: 0.55, frame: 'dark' })));
    expect(frame!.size[2]).toBeCloseTo(0.6 + 2 * FRAME_SIZES.crawl.jamb);
    const without = floorPlanEntities(plan({ kind: 'door' })).length;
    expect(floorPlanEntities(plan({ kind: 'door', frame: 'metal' })).length).toBe(without + 1);
  });

  it('l’outil donne à une nouvelle ouverture l’encadrement de son type', () => {
    const base = floorPlanSchema.parse({ ...plan({ kind: 'door' }), doors: [] });
    for (const kind of ['door', 'passage', 'arch'] as const) {
      const result = interpretStroke(base, [4, 1.5], [4, 1.5], { step: 0.05, reach: 0.3, click: 0.1, width: kind === 'arch' ? 2 : 0.9, opening: kind });
      expect(result.kind, kind).toBe('opening');
      if (result.kind !== 'opening') continue;
      expect(result.plan.doors[0]!.frame, kind).toBe(OPENING_FRAMES[kind] === 'none' ? undefined : OPENING_FRAMES[kind]);
    }
  });

  it('les plinthes s’arrêtent contre l’encadrement, sans le traverser', () => {
    const p = plan({ kind: 'door', frame: 'painted' }, { skirting: 'wood' });
    const entities = floorPlanEntities(p);
    const [frame] = collisionBodies(frames(entities));
    const boards = collisionBodies(entities.filter(entity => entity.id.startsWith('plan-skirting-')));
    const overlap = (a: Entity, b: Entity) => [0, 1, 2].every(axis => Math.abs(a.position[axis]! - b.position[axis]!) < (a.size[axis]! + b.size[axis]!) / 2 - 1e-6);
    for (const board of boards) expect(overlap(board, frame!), board.id).toBe(false);
    expect(boards.length).toBeGreaterThan(8);
    expect(SKIRTING_STYLES.wood.height).toBeLessThan(2.1);
  });
});
