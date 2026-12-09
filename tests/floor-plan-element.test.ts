import { describe, expect, it } from 'vitest';
import { floorPlanEntities } from '../src/content/floor-plan';
import { planElementLabel, planElementOf } from '../src/content/floor-plan-element';
import { portalPlan } from './fixtures/scenes/portal-plan-lab';
import { floorPlanSchema } from '../src/content/room';

describe('élément du plan d’une entité (PL-12)', () => {
  const plan = floorPlanSchema.parse({
    ...portalPlan(),
    pillars: [{ id: 'pilier-1', x: 2, z: 2, size: 0.4 }],
    doors: [{ id: 'porte-1', x: 2, z: 0, kind: 'passage', width: 0.9 }],
  });
  const entities = floorPlanEntities(plan);
  const of = (id: string) => planElementOf(plan, entities.find(item => item.id === id)!);

  it('sols, plafonds, piliers, ouvertures, conduits, téléportations', () => {
    expect(of('plan-floor-hall')).toEqual({ kind: 'room', id: 'hall', part: 'floor' });
    expect(of('plan-ceiling-coffre')).toEqual({ kind: 'room', id: 'coffre', part: 'ceiling' });
    expect(of('plan-pillar-pilier-1')).toEqual({ kind: 'pillar', id: 'pilier-1' });
    expect(of('plan-lintel-porte-1')).toEqual({ kind: 'door', id: 'porte-1' });
    expect(of('plan-duct-conduit-hall-3')).toEqual({ kind: 'duct', id: 'conduit-hall' });
    expect(of('plan-duct-conduit-coffre-zone-2')).toEqual({ kind: 'duct', id: 'conduit-coffre' });
    expect(of('plan-portal-teleport-1-back')).toEqual({ kind: 'portal', id: 'teleport-1' });
    expect(planElementLabel(plan, of('plan-floor-hall')!)).toBe('Sol · Hall');
  });

  it('un mur entre deux pièces nomme les deux ; un mur extérieur, la sienne', () => {
    const walls = entities.filter(item => item.id.startsWith('plan-wall-')).map(item => planElementOf(plan, item));
    expect(walls.every(Boolean)).toBe(true);
    expect(walls.some(item => item?.kind === 'wall' && item.rooms.length === 2 && item.rooms.includes('hall') && item.rooms.includes('coffre'))).toBe(true);
    expect(walls.some(item => item?.kind === 'wall' && item.rooms.length === 1)).toBe(true);
  });

  it('une entité ajoutée à la main n’est pas du plan', () => {
    expect(planElementOf(plan, { id: 'interrupteur', position: [0, 0, 0] })).toBeUndefined();
  });
});
