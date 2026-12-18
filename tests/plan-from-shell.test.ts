import { describe, expect, it } from 'vitest';
import { applyFloorPlan, checkFloorPlan } from '../src/content/floor-plan';
import { planFromShell, withoutOldShell } from '../src/content/plan-from-shell';
import { buildTemplate } from '../src/content/room-templates';

// Lot BUGS-1 (greg 2026-12-16) : une salle sans plan ouverte dans le plan 2D ne donne plus une pièce dans la pièce.
describe('plan 2D d’une salle sans plan', () => {
  const room = buildTemplate('workshop', { width: 8, depth: 6, height: 3 });

  it('part de la coque de la salle, à sa place et à sa taille', () => {
    const plan = planFromShell(room)!;
    expect(plan.rooms).toHaveLength(1);
    const [piece] = plan.rooms;
    expect(piece!.width).toBeCloseTo(8, 1);
    expect(piece!.depth).toBeCloseTo(6, 1);
    expect(piece!.x).toBeCloseTo(-4, 1);
    expect(piece!.z).toBeCloseTo(-3, 1);
    expect(plan.height).toBeCloseTo(3, 1);
    expect(checkFloorPlan(plan)).toEqual([]);
  });

  it('appliqué, le plan remplace les anciens murs au lieu de construire dedans', () => {
    const plan = planFromShell(room)!;
    const built = applyFloorPlan(withoutOldShell(room), plan);
    const old = ['floor', 'ceiling', 'north', 'south', 'east', 'west'];
    expect(built.entities.filter(item => old.includes(item.id))).toEqual([]);
    expect(built.entities.filter(item => item.structure === 'floor')).toHaveLength(1);
    // Ce que l'auteur a posé reste.
    const kept = room.entities.filter(item => !old.includes(item.id)).map(item => item.id);
    for (const id of kept) expect(built.entities.some(item => item.id === id)).toBe(true);
  });

  it('ne touche pas une salle qui a déjà un plan', () => {
    const built = applyFloorPlan(withoutOldShell(room), planFromShell(room)!);
    expect(planFromShell(built)).toBeUndefined();
    expect(withoutOldShell(built)).toBe(built);
  });
});
