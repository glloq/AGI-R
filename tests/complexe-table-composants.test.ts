import { describe, expect, it } from 'vitest';
import { World } from '../src/runtime/world';
import { TABLE } from './fixtures/maps/complexe-valides/61-table-composants';
import { useVerb } from '../src/runtime/action-spots';
import { tableOf } from '../src/content/logic-table';
import { withSolution } from '../src/content/logic-solver';
import type { Mechanism } from '../src/content/room';
import { at, directValides, settle } from './complexe-kit';

describe('Complexe, la table à composants (LOGIQUE-1, docs/164)', () => {
  it('joué : dans la salle rouge, R-01 atteint la table ; son circuit trouvé, elle s’active et ZIA parle', () => {
    const world = new World(directValides());
    const table = world.room.entities.find(entity => entity.id === TABLE)!;
    expect(table.model).toBe('logic-table');
    // CIRCUIT-2: its result is written by hand, and its drawer gives it.
    expect(withSolution(tableOf((table.mechanism as Extract<Mechanism, { type: 'terminal' }>).circuit!))?.solution).toHaveLength(3);
    at(world, 11.2, 2.35);
    settle(world);
    expect(useVerb(world, table)).toBe('Câbler');
    const affordance = world.affordance(TABLE);
    expect(affordance).toMatchObject({ kind: 'answer', solved: false, circuit: { own: { result: '00101010' }, answer: 'circuit' } });
    expect(world.active(TABLE)).toBe(false);
    expect(world.submitAnswer(TABLE, 'circuit')).toBe('accepted');
    settle(world);
    expect(world.active(TABLE)).toBe(true);
    expect(world.room.reactions?.find(reaction => reaction.id === 'zia-circuit')?.when).toEqual([{ on: 'turns-on', entity: TABLE }]);
  });
});
