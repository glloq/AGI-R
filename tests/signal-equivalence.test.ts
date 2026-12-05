import { describe, expect, it } from 'vitest';
import reference from './fixtures/signal-equivalence-v15.json';
import { World } from '../src/runtime/world';
import { applyControls, equivalenceRooms, roomState, type Reference } from './signal-equivalence';

/**
 * SN-1 (docs/35): with numbers instead of angles, every room behaves as it did. The reference was
 * recorded with the angle engine (commit 94b1918); here each lever and crank is set to the same
 * position by its step (index + 1), and the whole room must do the same thing: every mechanism's
 * state, door and slider places, mirror, lens, splitter and prism orientations, gimbal tilts,
 * diaphragm openings and lit receivers. The showcase, withdrawn with ADR 0080, left the reference.
 */
describe('signaux en nombres : chaque salle se comporte comme avec les angles', async () => {
  const rooms = new Map((await equivalenceRooms()).map(item => [item.key, item.room]));
  const references = reference as Reference[];

  it('couvre toutes les salles qui avaient des angles', () => {
    expect(references.length).toBe(34);
    for (const { key } of references) expect(rooms.has(key), key).toBe(true);
  });

  for (const { key, skip, cases } of references) {
    it(`${key} : ${cases.length} positions des commandes`, () => {
      const room = rooms.get(key)!;
      for (const { set, state } of cases) {
        const world = new World(room);
        applyControls(world, set, (_, index) => index + 1);
        expect(roomState(world, new Set(skip)), `${key} ${JSON.stringify(set)}`).toEqual(state);
      }
    });
  }
});
