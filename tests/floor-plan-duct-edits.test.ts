// Conduits modifiables partout (retour de greg du 2026-12-10) : étage avec escalier, impasses,
// jumeaux téléportés, conduit déplacé en entier.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan } from '../src/content/floor-plan';
import { interpretDuct, linkedDucts, moveDuct, restyleDuct, setDuctLayout } from '../src/content/floor-plan-ops';
import { storeyPlan } from '../src/content/floor-plan-storeys';
import { complexePlan } from '../src/content/maps/complexe';
import { floorPlanSchema } from '../src/content/room';

const complexe = () => floorPlanSchema.parse(complexePlan());

describe('conduits modifiables (greg 2026-12-10)', () => {
  it('un étage qui a un escalier accepte un nouveau conduit, un embranchement, une impasse', () => {
    const ground = storeyPlan(complexe(), 0);
    // Stairs for the humanoid and the stairwell of the tank (ES-3).
    expect(ground.stairs.length).toBe(2);
    // In the airlock, onto the dead end's side: a branch.
    expect(interpretDuct(ground, [[7.5, 1.5], [7.5, 3.55]])).toMatchObject({ kind: 'duct' });
    // Out of the airlock to nowhere: a dead end, no longer refused.
    expect(interpretDuct(ground, [[11, 1.5], [11, 6.5]])).toMatchObject({ kind: 'duct', plan: { ducts: expect.arrayContaining([expect.objectContaining({ capped: [false, true] })]) } });
  });

  it('changer un conduit garde son impasse et son étage ; ses jumeaux téléportés suivent sa hauteur', () => {
    const plan = complexe();
    const taller = setDuctLayout(plan, 'conduit-monte', { height: 0.45 });
    if ('reason' in taller) throw new Error(taller.reason);
    const monte = taller.plan.ducts.find(item => item.id === 'conduit-monte')!;
    const zia = taller.plan.ducts.find(item => item.id === 'conduit-zia')!;
    expect(monte.capped).toEqual([false, true]);
    expect(zia).toMatchObject({ storey: 1, height: 0.45 });
    expect(checkFloorPlan(taller.plan)).toEqual([]);
    // Upstairs, laid higher: the storey stays, the dead end too.
    const chute = setDuctLayout(plan, 'conduit-chute', { elevation: 0.25 });
    if ('reason' in chute) throw new Error(chute.reason);
    expect(chute.plan.ducts.find(item => item.id === 'conduit-chute')).toMatchObject({ storey: 1, capped: [false, true] });
  });

  it('habillage et lumière passent aux conduits reliés par une téléportation', () => {
    const plan = complexe();
    // (The hall's duct is a trap since greg's point 308: its hole leads nowhere, it is linked to no other.)
    expect(linkedDucts(plan, 'conduit-accueil')).toEqual(['conduit-accueil']);
    expect(linkedDucts(plan, 'conduit-chute').sort()).toEqual(['conduit-chute', 'conduit-reserve']);
    const lit = restyleDuct(plan, 'conduit-chute', { look: 'inox', light: true });
    expect(checkFloorPlan(lit)).toEqual([]);
    expect(lit.ducts.find(item => item.id === 'conduit-reserve')).toMatchObject({ look: 'inox', light: true });
    expect(lit.ducts.find(item => item.id === 'conduit-dehors')?.look).toBeUndefined();
  });

  it('un conduit déplacé en entier : ses points suivent, l’arrivée d’une téléportation aussi', () => {
    const ground = storeyPlan(complexe(), 0);
    const moved = moveDuct(ground, 'conduit-monte', 0, -0.5);
    if ('reason' in moved) throw new Error(moved.reason);
    expect(moved.plan.ducts.find(item => item.id === 'conduit-monte')?.points[0]).toEqual([6.8, 1.9]);
    expect(moved.plan.ducts.find(item => item.id === 'conduit-monte')?.capped).toEqual([false, true]);
    // Into a wall's door leaf: refused, with the reason.
    expect(moveDuct(ground, 'conduit-accueil', 5.5, 0)).toMatchObject({ reason: expect.stringMatching(/croise/) });
  });
});
