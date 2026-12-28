import { describe, expect, it } from 'vitest';
import { clampLevel, joinPoints, ductHandles, ductMiddles, ductOutline, HANDLE_LIFT, movedGroup, movedPoints, snapTo, nextDuctPoints, squareCorner } from '../src/content/duct-edit';
import { DUCT, junctionAt } from '../src/content/floor-plan-ducts';
import { extendDuct, interpretDuct, moveDuctPoint } from '../src/content/floor-plan-ops';
import { floorPlanSchema } from '../src/content/room';
import { singleRoomPlan } from '../src/content/floor-plan';
import { complexePlan } from './fixtures/maps/complexe-v1';

const plan = floorPlanSchema.parse({
  ...singleRoomPlan(6, 4),
  ducts: [{ id: 'conduit-1', points: [[-2, 0], [1, 0], [1, 1.5]], levels: [0, 0.5, 0.5] }],
});
const duct = plan.ducts[0]!;

describe('conduits réglés dans la vue (lot CD-1, docs/81)', () => {
  it('pose une croix par point au-dessus du toit, à la hauteur du point', () => {
    const top = DUCT.height + DUCT.shell + HANDLE_LIFT;
    expect(ductHandles(plan, duct)).toEqual([[-2, +(top).toFixed(3), 0], [1, +(0.5 + top).toFixed(3), 0], [1, +(0.5 + top).toFixed(3), 1.5]]);
    expect(ductMiddles(plan, duct).map(([x, , z]) => [x, z])).toEqual([[-0.5, 0], [1, 0.75]]);
  });

  it('déplace un point comme le plan 2D : ses voisins gardent des côtés droits', () => {
    const moved = movedPoints(duct.points, 1, [1.5, 0.4]);
    expect(moved).toEqual([[-2, 0.4], [1.5, 0.4], [1.5, 1.5]]);
    const flat = floorPlanSchema.parse({ ...plan, ducts: [{ id: 'conduit-1', points: duct.points }] });
    const fromPlan = moveDuctPoint(flat, 'conduit-1', 1, [1.5, 0.4]);
    expect(fromPlan).not.toHaveProperty('reason');
    expect('plan' in fromPlan && fromPlan.plan.ducts[0]!.points).toEqual(moved);
  });

  it('ajoute un coin à angle droit quand un clic sort des deux axes', () => {
    expect(squareCorner(undefined, [1, 2])).toEqual([[1, 2]]);
    expect(squareCorner([0, 0], [3, 0])).toEqual([[3, 0]]);
    expect(squareCorner([0, 0], [3, 1])).toEqual([[3, 0], [3, 1]]);
    expect(squareCorner([0, 0], [1, 3])).toEqual([[0, 3], [1, 3]]);
    expect(squareCorner([0, 0], [0, 0])).toEqual([]);
  });

  it('garde la hauteur d’un point de 0 à 20 m et suit la grille', () => {
    expect(clampLevel(-0.3)).toBe(0);
    expect(clampLevel(2.7)).toBe(2.7);
    expect(clampLevel(27)).toBe(20);
    expect(snapTo(1.237, 0.05)).toBe(1.25);
  });

  it('dessine le contour d’un conduit pendant le glisser (un trait par côté)', () => {
    expect(ductOutline(duct.points, [0, 0.5, 0.5], 0, DUCT.height, [1, 1, 1])).toHaveLength(2);
  });

  it('prolonge un conduit depuis un bout en gardant son id, ses bouts et ses ouvertures (CONDUITS-3)', () => {
    const base = floorPlanSchema.parse({ ...singleRoomPlan(6, 4), ducts: [{ id: 'conduit-1', points: [[-2, 0], [0, 0]], capped: [false, true], openings: [{ side: 0, at: 1, face: 'top', grate: true }] }] });
    // From its arrival, straight on: the old end is taken off, one side.
    const straight = extendDuct(base, 'conduit-1', 1, [[2, 0]], [0]);
    expect(straight).not.toHaveProperty('reason');
    const longer = 'plan' in straight ? straight.plan.ducts[0]! : undefined;
    expect(longer?.points).toEqual([[-2, 0], [2, 0]]);
    expect(longer?.capped).toEqual([false, true]);
    expect(longer?.openings).toEqual([{ side: 0, at: 1, face: 'top', grate: true }]);
    // From its start, around a corner: the sides it had move on by the points added.
    const bent = extendDuct(base, 'conduit-1', 0, [[-2.5, 0], [-2.5, 1.5]], [0, 0]);
    expect(bent).not.toHaveProperty('reason');
    const around = 'plan' in bent ? bent.plan.ducts[0]! : undefined;
    expect(around?.points).toEqual([[-2.5, 1.5], [-2.5, 0], [0, 0]]);
    expect(around?.openings?.[0]).toMatchObject({ side: 1, at: 1.5, face: 'top' });
    expect(around?.capped).toEqual([false, true]);
  });

  it('raccorde un tracé au côté d’un autre conduit, à angle droit et loin de ses bouts (CONDUITS-4)', () => {
    const side = [[-2.5, 0], [2.5, 0]] as const;
    // Straight in front: one point on its middle line.
    expect(joinPoints([0.5, -1.5], side, [1.2, 0.1])).toEqual([[0.5, 0]]);
    // Off its length: a corner, then the click, kept clear of its ends.
    expect(joinPoints([4, -1.5], side, [2.4, 0.1])).toEqual([[1.85, -1.5], [1.85, 0]]);
    // On its line, or a side too short: no join.
    expect(joinPoints([3, 0], side, [1, 0])).toBeUndefined();
    expect(joinPoints([0, -1], [[0, 0], [1, 0]], [0.5, 0])).toBeUndefined();
    // The duct laid that way is joined (the engine's PL-14c junction).
    const base = floorPlanSchema.parse({ ...singleRoomPlan(6, 4), ducts: [{ id: 'conduit-1', points: [[-2.5, 0], [2.5, 0]] }] });
    const made = interpretDuct(base, [[0.5, -1.5], ...joinPoints([0.5, -1.5], side, [1.2, 0.1])!]);
    expect(made.kind).toBe('duct');
    const laid = made.kind === 'duct' ? made.plan.ducts.at(-1)! : undefined;
    expect(laid && junctionAt(laid, 1, made.kind === 'duct' ? made.plan.ducts : [])?.duct.id).toBe('conduit-1');
  });

  it('les conduits de Complexe ont tous leurs croix', () => {
    const complexPlan = floorPlanSchema.parse(complexePlan());
    expect(complexPlan.ducts.length).toBeGreaterThan(0);
    for (const item of complexPlan.ducts) expect(ductHandles(complexPlan, item)).toHaveLength(item.points.length);
  });
});

describe('trou posé d’un clic sur un conduit (lot CD-2b)', () => {
  it('trouve le côté et la distance depuis son début', async () => {
    const { sideAt } = await import('../src/content/duct-edit');
    const points = [[-2, 0], [1, 0], [1, 1.5]] as const;
    expect(sideAt(points, [-1, 0.1])).toEqual({ side: 0, at: 1 });
    expect(sideAt(points, [1.2, 1])).toEqual({ side: 1, at: 1 });
    expect(sideAt(points, [0, 1])).toBeUndefined();
  });
});

describe('conduit entier (lot CD-5)', () => {
  it('la poignée du conduit entier est au milieu de ses croix, plus haut qu’elles', async () => {
    const { ductCentre } = await import('../src/content/duct-edit');
    expect(ductCentre([[0, 0.5, 3], [0, 0.6, -2], [4, 0.5, -2]])).toEqual([1.333, 0.85, -0.333]);
  });
});

describe('conduit retiré (lot CD-6)', () => {
  it('ses téléportations partent avec lui ; un trou qui y tombait tombe désormais dans la pièce ou le noir', async () => {
    const { removeDuct } = await import('../src/content/floor-plan-ops');
    const plan = floorPlanSchema.parse(complexePlan());
    const target = plan.ducts.find(item => plan.portals.some(portal => portal.to === item.id) || plan.ducts.some(other => other.openings?.some(opening => opening.to === item.id)))!;
    const after = removeDuct(plan, target.id);
    expect(after.ducts.some(item => item.id === target.id)).toBe(false);
    expect(after.portals.some(portal => portal.from === target.id || portal.to === target.id)).toBe(false);
    expect(after.ducts.some(item => item.openings?.some(opening => opening.to === target.id))).toBe(false);
    expect(floorPlanSchema.safeParse(after).success).toBe(true);
  });
});

describe('points déplacés ensemble (CONDUITS-6)', () => {
  const points: [number, number][] = [[0, 0], [2, 0], [2, 2], [4, 2]];
  const levels = [0, 0, 0.4, 0.4];
  it('le long de Y : seules les hauteurs des points pris changent', () => {
    expect(movedGroup(points, levels, [1, 2], 'y', 0.2)).toEqual({ points, levels: [0, 0.2, 0.6, 0.4] });
  });
  it('le long de X : le côté pris bouge, ses voisins suivent en travers, chaque côté reste droit', () => {
    const { points: moved } = movedGroup(points, levels, [1, 2], 'x', 0.5);
    expect(moved).toEqual([[0, 0], [2.5, 0], [2.5, 2], [4, 2]]);
  });
  it('le long de Z : un point pris tire ses voisins pour garder les angles droits', () => {
    const { points: moved } = movedGroup(points, levels, [2], 'z', 1);
    expect(moved).toEqual([[0, 0], [2, 0], [2, 3], [4, 3]]);
  });
});

describe('nextDuctPoints : un tracé toujours posable (FINITION-3, docs/190)', () => {
  it('un clic presque dans l’axe reste droit, sans coin trop court', () => {
    expect(nextDuctPoints([[0, 0]], [3, 0.2], 0.6)).toEqual({ added: [[3, 0]] });
    expect(nextDuctPoints([[0, 0]], [3, 1], 0.6)).toEqual({ added: [[3, 0], [3, 1]] });
  });
  it('refuse un point trop près, garde le dernier recliqué pour finir', () => {
    expect(nextDuctPoints([[0, 0]], [0.3, 0.2], 0.6)).toEqual({ reason: 'Trop près du dernier point : 60 cm au moins par côté.' });
    expect(nextDuctPoints([[0, 0], [2, 0]], [2, 0], 0.6)).toEqual({ added: [] });
  });
  it('ne revient jamais sur lui-même : le coin de l’autre côté, ou un refus', () => {
    expect(nextDuctPoints([[0, 0], [3, 0]], [0, 2], 0.6)).toEqual({ added: [[3, 2], [0, 2]] });
    expect(nextDuctPoints([[0, 0], [3, 0]], [1, 0], 0.6)).toHaveProperty('reason');
  });
});
