// Lot EXTRUDE-1 (docs/137, greg 2026-12-22 « se mettre sur une face et extruder la face pour créer
// un autre conduit ») : la face d'un conduit visée, tirée, l'allonge (un bout) ou y branche un
// conduit (un côté), raccordé et son mur ouvert comme tout embranchement.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, singleRoomPlan } from '../src/content/floor-plan';
import { branchPoints, ductFaceAt, pullLength, pullTarget } from '../src/content/duct-extrude';
import { ductHeight, junctionAt } from '../src/content/floor-plan-ducts';
import { extendDuct, interpretDuct } from '../src/content/floor-plan-ops';
import { floorPlanSchema } from '../src/content/room';

const plan = () => floorPlanSchema.parse({ ...singleRoomPlan(12, 10), ducts: [{ id: 'conduit-1', points: [[-3, 0], [3, 0]] }] });
const norm = (v: [number, number, number]) => { const n = Math.hypot(...v); return v.map(x => x / n) as [number, number, number]; };

describe('face d’un conduit visée (EXTRUDE-1)', () => {
  it('le bout : le plan de son ouverture, même ouverte, sa normale vers l’extérieur', () => {
    const face = ductFaceAt(plan(), [6, 1.5, 0], norm([-3, -1.3, 0]));
    expect(face).toMatchObject({ id: 'conduit-1', kind: 'end', index: 1, anchor: [3, 0], normal: [1, 0], level: 0 });
    expect(ductFaceAt(plan(), [-6, 1.5, 0], norm([3, -1.3, 0]))).toMatchObject({ kind: 'end', index: 0, normal: [-1, 0] });
  });

  it('un côté : le mur touché, le point d’attache sur la ligne du milieu, vers l’extérieur', () => {
    const face = ductFaceAt(plan(), [0.4, 0.2, 3], norm([0, 0, -1]), { id: 'conduit-1', hit: [0.43, 0.2, 0.35], distance: 2.65 }, 0.05);
    expect(face).toMatchObject({ kind: 'side', index: 0, anchor: [0.45, 0], normal: [0, 1] });
    // Its roof or its floor: nothing to pull.
    expect(ductFaceAt(plan(), [0.4, 3, 0], norm([0, -1, 0]), { id: 'conduit-1', hit: [0.4, 0.49, 0], distance: 2.5 })).toBeUndefined();
  });

  it('tirée : sa longueur le long de la normale, sur la grille, jamais en arrière', () => {
    const face = ductFaceAt(plan(), [6, 1.5, 0], norm([-3, -1.3, 0]))!;
    const duct = plan().ducts[0]!;
    // A ray over the point x = 4.2 of the pull's line.
    expect(pullLength(face, duct, [4.2, 3, 2], norm([0, -2.78, -2]), 0.05)).toBeCloseTo(1.2, 5);
    expect(pullLength(face, duct, [1, 3, 2], norm([0, -2.78, -2]), 0.05)).toBe(0);
    expect(pullTarget(face, 1.2)).toEqual([4.2, 0]);
  });

  it('un bout tiré allonge le conduit', () => {
    const face = ductFaceAt(plan(), [6, 1.5, 0], norm([-3, -1.3, 0]))!;
    const made = extendDuct(plan(), 'conduit-1', 1, [pullTarget(face, 1.5)], [0]);
    expect('plan' in made && made.plan.ducts[0]!.points).toEqual([[-3, 0], [4.5, 0]]);
  });

  it('un côté tiré pose une branche droite, raccordée, du même style ; trop court : refus ; près d’un bout : au plus près', () => {
    const whole = plan();
    const face = ductFaceAt(whole, [0, 0.2, 3], norm([0, 0, -1]), { id: 'conduit-1', hit: [0, 0.2, 0.35], distance: 2.65 })!;
    expect(branchPoints(whole, face, 0.5)).toBeUndefined();
    const points = branchPoints(whole, face, 2)!;
    expect(points).toEqual([[0, 2], [0, 0]]);
    const made = interpretDuct(whole, points, undefined, ductHeight(whole.ducts[0]!), 0, {});
    expect(made.kind === 'invalid' ? made.reason : made.kind).toBe('duct');
    const next = made.kind === 'duct' ? made.plan : whole;
    expect(checkFloorPlan(next)).toEqual([]);
    const branch = next.ducts.find(item => item.id !== 'conduit-1')!;
    expect(junctionAt(branch, 1, next.ducts)?.duct.id).toBe('conduit-1');
    const corner = ductFaceAt(whole, [2.9, 0.2, 3], norm([0, 0, -1]), { id: 'conduit-1', hit: [2.9, 0.2, 0.35], distance: 2.65 })!;
    expect(branchPoints(whole, corner, 2)).toEqual([[2.65, 2], [2.65, 0]]);
  });
});
