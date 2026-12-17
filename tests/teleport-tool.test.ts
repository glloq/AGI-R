// Lot TELEPORT-1 : le piège dans une porte et son arrivée.
import { expect, it } from 'vitest';
import { trapInDoor, trapsOf, withTarget } from '../src/apps/teleport-tool';

it('un piège en travers d’une porte, puis son arrivée et son quart de tour', () => {
  const door = { id: 'p1', x: 2, z: 0, kind: 'door', width: 0.9, height: 2.1 } as const;
  const trap = trapInDoor('piege-1', door as never, 'x', 0, -1);
  expect(trap.size).toEqual([0.9, 2.1, 0.1]);
  expect(trap.position).toEqual([2, 1.05, 0]);
  expect(trap.mechanism).toMatchObject({ type: 'teleport', axis: 'z', direction: -1 });
  const sent = withTarget(trap, 5.123, -3, 0.3, 1);
  expect(sent.mechanism).toMatchObject({ target: [5.12, 0.3, -3], turn: 1 });
  expect(trapsOf({ entities: [sent, { ...sent, id: 'plan', structure: 'trigger' }] }).map(item => item.id)).toEqual(['piege-1']);
});
