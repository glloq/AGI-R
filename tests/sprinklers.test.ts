import { describe, expect, it } from 'vitest';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { pipeSchema, type Pipe } from '../src/content/route-schema';
import { BRANCH_RADIUS, headRows, sprinklerBranches, UNDER_CEILING, withSprinklers } from '../src/content/sprinklers';
import { pipeJunctions } from '../src/content/tube-junctions';
import { tubesMesh } from '../src/rendering/tube-mesh';

const finish = { floor: { material: 'concrete' }, ceiling: { material: 'plaster' }, walls: { material: 'plaster' } };
const room = (id: string, x: number, z: number, width: number, depth: number, height?: number) => ({ id, label: id, x, z, width, depth, ...finish, ...(height ? { height } : {}) });
/** A corridor along x (z 0 to 2), an office (6 × 6) and a store (3 × 3, 3.5 m high) north of it, a far room. */
const plan: FloorPlan = floorPlanSchema.parse(JSON.parse(JSON.stringify({
  version: 1, height: 2.6, wall: 0.1, doors: [],
  rooms: [room('couloir', 0, 0, 12, 2), room('bureau', 0, 2, 6, 6), room('reserve', 6, 2, 3, 3, 3.5), room('loin', 20, 20, 4, 4)],
})));
const main = pipeSchema.parse({ id: 'incendie', profile: 'pipe', color: 'red', radius: 0.04, clamps: true, points: [[0.5, 1.2, 1], [11.5, 1.2, 1]] }) as Pipe;

describe('sprinklers générés depuis une conduite (TR-9)', () => {
  it('une tête pour environ 9 m², en rangées le long du grand côté', () => {
    expect(headRows({ x: 0, z: 0, width: 6, depth: 6 }).flat()).toHaveLength(4);
    expect(headRows({ x: 0, z: 0, width: 3, depth: 3 }).flat()).toEqual([[1.5, 1.5]]);
    // A corridor 12 × 2: one row of four heads.
    expect(headRows({ x: 0, z: 0, width: 12, depth: 2 })).toEqual([[[1.5, 1], [4.5, 1], [7.5, 1], [10.5, 1]]]);
  });

  it('une branche par pièce proche, sous son plafond, partie de la conduite', () => {
    const branches = sprinklerBranches(main, plan);
    expect(branches.map(branch => branch.id)).toEqual(['incendie-sp1', 'incendie-sp2', 'incendie-sp3']);
    for (const branch of branches) {
      expect(pipeSchema.safeParse(branch).success).toBe(true);
      expect(branch).toMatchObject({ from: 'incendie', color: 'red', radius: BRANCH_RADIUS });
      // Starts on the main pipe: a tee joins them.
      expect(branch.points[0]![1]).toBe(1.2);
      expect(branch.points[0]![2]).toBe(1);
    }
    const store = branches[2]!;
    expect(store.heads).toEqual([[7.5, 3.5 - UNDER_CEILING, 3.5]]);
    expect(branches[1]!.heads).toHaveLength(4);
    expect(branches[1]!.heads!.every(head => head[1] === 2.6 - UNDER_CEILING)).toBe(true);
    // Every branch starts with a tee on the main pipe.
    expect(pipeJunctions([main, ...branches]).filter(junction => junction.host === 'incendie')).toHaveLength(3);
  });

  it('générer à nouveau remplace les branches, retirer les enlève ; les têtes sont dessinées', () => {
    const other = { id: 'eau', profile: 'pipe', points: [[0, 1, 0], [1, 1, 0]] };
    const once = withSprinklers([main, other], main, plan);
    const twice = withSprinklers(once, main, plan);
    expect(twice.map(route => route.id)).toEqual(['incendie', 'eau', 'incendie-sp1', 'incendie-sp2', 'incendie-sp3']);
    expect(withSprinklers(twice, main, plan, false).map(route => route.id)).toEqual(['incendie', 'eau']);
    expect(sprinklerBranches(main, undefined)).toEqual([]);
    const plain = tubesMesh([main, ...sprinklerBranches(main, plan).map(branch => ({ ...branch, heads: undefined }))]).triangles;
    expect(tubesMesh([main, ...sprinklerBranches(main, plan)]).triangles).toBeGreaterThan(plain);
  });

  it('ne sert que les pièces de l’étage de la conduite, sous leur propre plafond (Complexe, 2026-12-10)', () => {
    const storeys = floorPlanSchema.parse({ ...plan, storeys: [{ label: 'Bas' }, { label: 'Haut' }], rooms: [...plan.rooms, { ...room('haut', 0, 0, 6, 6), storey: 1 }] });
    const ground = sprinklerBranches(main, storeys);
    expect(ground.map(branch => branch.heads![0]![1])).toEqual([2.6 - UNDER_CEILING, 2.6 - UNDER_CEILING, 3.5 - UNDER_CEILING]);
    const upstairs = pipeSchema.parse({ ...main, id: 'haut', points: [[0.5, 5, 1], [5.5, 5, 1]] }) as Pipe;
    const branches = sprinklerBranches(upstairs, storeys);
    expect(branches).toHaveLength(1);
    // Floor of the storey above the tallest room under it (3,5 m), its slab and a centimetre.
    expect(branches[0]!.heads![0]![1]).toBeCloseTo(3.5 + 0.16 + 2.6 - UNDER_CEILING, 4);
  });
});
