import { expect, it } from 'vitest';
import { lockCommandedExits, lockedExitsText } from '../src/content/exit-lock';
import { singleRoomPlan, floorPlanRoom } from '../src/content/floor-plan';
import { createPiece } from '../src/content/pieces';
import { applyModel, reactionModels } from '../src/content/reaction-models';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

function level() {
  const built = floorPlanRoom(singleRoomPlan(6, 6), 'r', 'R');
  const button = createPiece(built, 'kit:wall-button', 0, 0);
  const exit = createPiece(built, 'exit', 1, 1);
  return { room: roomSchema.parse({ ...built, entities: [...built.entities, button, exit] }) as Room, button: button.id, exit: exit.id };
}
const locked = (room: Room, id: string) => { const m = room.entities.find(item => item.id === id)?.mechanism; return m?.type === 'exit' && m.locked; };

it('LIENS-14 : une sortie que l’auteur commande attend sa commande, par un fil ou une énigme', () => {
  const { room, button, exit } = level();
  expect(locked(room, exit)).toBe(false);
  expect(lockCommandedExits(room, room)).toBe(room);
  const wired = lockCommandedExits(room, { ...room, links: [...room.links, { from: button, to: exit, input: 'in' }] });
  expect(locked(wired, exit)).toBe(true);
  expect(roomSchema.safeParse(wired).success).toBe(true);
  expect(lockedExitsText(room, wired)).toContain('verrouillée au départ');
  const made = applyModel(room, reactionModels.find(item => item.id === 'button-door')!);
  if ('refusal' in made) throw new Error(made.refusal);
  expect(locked(lockCommandedExits(room, made.room), exit)).toBe(true);
});

it('LIENS-14 : l’auteur peut la rouvrir ensuite', () => {
  const { room, button, exit } = level();
  const wired = { ...room, links: [...room.links, { from: button, to: exit, input: 'in' }] } as Room;
  expect(lockCommandedExits(wired, wired)).toBe(wired);
  expect(lockedExitsText(room, wired)).toBeUndefined();
});
