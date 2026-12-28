import { describe, expect, it } from 'vitest';
import { niveau1Room } from '../src/content/maps/niveau-1';
import type { Entity } from '../src/content/room';

// Greg, 2026-12-25: « chaise dans un meuble ». No piece of furniture of level 1 stands in another one.
const room = niveau1Room();
/** What is meant to be in another box: goods on their shelves, a thing on its stand, a ramp on its stage. */
const MEANT = [/^rayon-fete/, /^estrade/, /^capsule-r/, /^objectif-toile/, /^panneau-/, /^cadeau-/, /^piece-/];
const flatOrHidden = (entity: Entity) => ['zone', 'decal', 'light', 'door'].includes(entity.mechanism?.type ?? '') || entity.structure !== undefined || entity.id.startsWith('plan-') || Math.min(...entity.size) <= 0.015;

describe('niveau 1 : rangement des pièces', () => {
  it('aucun meuble n’en traverse un autre', () => {
    const things = room.entities.filter(entity => entity.solid && !flatOrHidden(entity) && !MEANT.some(meant => meant.test(entity.id)));
    const crossed = things.flatMap((a, index) => things.slice(index + 1).filter(b =>
      ([0, 1, 2] as const).every(axis => (a.size[axis] + b.size[axis]) / 2 - Math.abs(a.position[axis] - b.position[axis]) > 0.025)).map(b => `${a.id} × ${b.id}`));
    expect(crossed).toEqual([]);
  });

  it('deux portes de décor par pièce, taille humain et taille robot, que rien n’ouvre', () => {
    const doors = room.floorPlan!.doors.filter(door => door.id.startsWith('decor-'));
    expect(doors).toHaveLength(12);
    for (const { id } of doors) {
      const leaves = room.entities.filter(entity => entity.id === `plan-door-${id}`);
      expect(leaves.map(leaf => [leaf.solid, leaf.mechanism]), id).toEqual([[true, undefined]]);
      expect(room.entities.some(entity => entity.id === `${id}-nom`), id).toBe(true);
    }
  });
});
