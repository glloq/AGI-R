// Complexe, lot PORTER-1 (docs/193): the dressed table of the hall is dragged with what is laid on it.
import { describe, expect, it } from 'vitest';
import { handlingOf, leftBehind, pushes } from '../src/content/handling';
import { levelIssues } from '../src/content/level-checks';
import { complexeAccueilRoom } from './fixtures/maps/complexe-valides-accueil';
import { DRAGGED_LAMP, DRAGGED_SWITCH, DRAGGED_TABLE } from './fixtures/maps/complexe-valides-accueil/99-porter-table';
import { ridersOf } from '../src/content/riders';
import { roomSchema } from '../src/content/room-migrations';

const room = complexeAccueilRoom();
const table = room.entities.find(entity => entity.id === DRAGGED_TABLE)!;

describe('la table à traîner de Complexe', () => {
  it('se traîne avec le tank levé et l’humanoïde, et emporte ce qui est posé dessus', () => {
    expect(() => roomSchema.parse(room)).not.toThrow();
    expect(handlingOf(table)).toBe('drag');
    expect(pushes(table, 'tall') && pushes(table, 'humanoid')).toBe(true);
    const laid = room.entities.filter(entity => entity.parent === DRAGGED_TABLE);
    expect(laid.length).toBeGreaterThan(1);
    for (const item of laid) expect(ridersOf(room.entities).get(item.id)).toBe(DRAGGED_TABLE);
    expect(levelIssues(room).filter(issue => JSON.stringify(issue).includes(DRAGGED_TABLE))).toEqual([]);
  });

  it('sa lampe s’allume par son interrupteur, et les deux la suivent (PORTER-2)', () => {
    expect(room.links).toContainEqual({ from: DRAGGED_SWITCH, to: DRAGGED_LAMP, input: 'in' });
    const riders = ridersOf(room.entities);
    for (const id of [DRAGGED_LAMP, DRAGGED_SWITCH, 'trainer-panneau']) expect(riders.get(id), id).toBe(DRAGGED_TABLE);
    expect(leftBehind(room, DRAGGED_TABLE)).toEqual([]);
  });

  it('a sa place : rien de solide ne la touche', () => {
    const near = room.entities.filter(entity => entity.id !== DRAGGED_TABLE && entity.solid && !entity.structure && [0, 1, 2].every(axis =>
      Math.abs(entity.position[axis]! - table.position[axis]!) < (entity.size[axis]! + table.size[axis]!) / 2 + (axis === 1 ? -0.02 : 0.5)));
    expect(near.map(entity => entity.id)).toEqual([]);
  });
});
