// LIENS-33 (docs/140) : une sortie verrouillée ne prend pas la touche E au levier qui la déverrouille.
import { expect, test } from 'vitest';
import { floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { createPiece } from '../src/content/pieces';
import type { Entity, Room } from '../src/content/room';
import { placeOnFloorNear } from '../src/runtime/placement';
import { World } from '../src/runtime/world';

const base = floorPlanRoom(singleRoomPlan(6, 6), 'r', 'R');
const [x, , z] = base.spawn;
const lever = { ...createPiece(base, 'lever' as never, x, z - 0.5), position: [x, 0.3, z - 0.5] } as Entity;
const exit = (locked: boolean) => ({ ...createPiece(base, 'exit', x, z), mechanism: { type: 'exit', locked } }) as Entity;
const first = (locked: boolean) => new World({ ...base, entities: [...base.entities, lever, exit(locked)] } as Room).nearestInteractable()?.id;

test('sous les pieds de R-01, la sortie verrouillée passe après le levier, la sortie ouverte garde l’ordre des distances', () => {
  expect(first(true)).toBe(lever.id);
  expect(first(false)).toBe('exit-1');
});

test('« + Sortie » laisse à R-01 la place de se tenir devant la commande', () => {
  const room = { ...base, entities: [...base.entities, lever] };
  const placed = placeOnFloorNear(room, exit(true), lever, 0.05)!;
  const gap = Math.hypot(placed.position[0] - lever.position[0], placed.position[2] - lever.position[2]);
  expect(gap).toBeGreaterThan(1.2);
});
