import { describe, expect, it } from 'vitest';
import { isApproachLink, releaseApproach, takenDoors } from '../src/content/approach-door';
import { entityConnections } from '../src/content/connections';
import { applyFloorPlan, floorPlanRoom, singleRoomPlan, structureChange } from '../src/content/floor-plan';
import { linkedToNew } from '../src/content/link-next';
import { createPiece } from '../src/content/pieces';
import { applyModel, missingForModel, reactionModels } from '../src/content/reaction-models';
import { roomSchema } from '../src/content/room-migrations';
import { floorPlanSchema, type Room } from '../src/content/room';
import { roomBeside } from '../src/content/rooms-in-view';

/** Two rooms joined by a door that opens as R-01 comes, and a button. */
function level() {
  const one = singleRoomPlan(6, 6);
  const made = roomBeside(floorPlanSchema.parse(one), [7, -2], [3, 2], 0.5, 'door');
  if (!made || !('plan' in made)) throw new Error('pièce refusée');
  const built = floorPlanRoom(made.plan, 'r', 'R');
  const button = createPiece(built, 'kit:wall-button', 0, 0);
  return { room: roomSchema.parse({ ...built, entities: [...built.entities, button] }) as Room, button: button.id, door: `plan-door-${made.plan.doors[0]!.id}` };
}

describe('LIENS-7 : une porte qui s’ouvre à l’approche se commande comme une autre', () => {
  it('la propose à un bouton ; le fil de l’auteur remplace celui du plan', () => {
    const { room, button, door } = level();
    expect(room.links.filter(isApproachLink)).toHaveLength(1);
    expect(entityConnections(room, button)?.output?.candidates.map(item => item.value)).toContain(`${door}/in`);
    const taken = releaseApproach({ ...room, links: [...room.links, { from: button, to: door, input: 'in' }] });
    expect(taken.doors).toEqual([door]);
    const after = roomSchema.parse(taken.room) as Room;
    expect(after.links.some(isApproachLink)).toBe(false);
    expect(after.floorPlan!.doors[0]!.auto).toBe(false);
    expect(structureChange(room, after)).toBeUndefined();
    expect(takenDoors(room, after).map(item => item.id)).toEqual([door]);
    // The plan applied again does not bring the approach back.
    expect(applyFloorPlan(after, after.floorPlan!).links).toEqual(after.links);
  });

  it('une énigme toute prête prend cette porte', () => {
    const { room, door } = level();
    const model = reactionModels.find(item => item.id === 'button-door')!;
    expect(missingForModel(room, model)).toEqual([]);
    const made = applyModel(room, model);
    if ('refusal' in made) throw new Error(made.refusal);
    expect(roomSchema.safeParse(made.room).success).toBe(false);
    const released = releaseApproach(made.room);
    expect(released.doors).toEqual([door]);
    expect(roomSchema.safeParse(released.room).success).toBe(true);
  });

  it('« + Porte… » relie la porte posée entre deux pièces', () => {
    const { room, button, door } = level();
    const before = { entities: room.entities.filter(item => item.id !== door) };
    expect(linkedToNew(before, room, button)?.target.id).toBe(door);
  });

  it('laisse tranquille une porte que rien ne commande', () => {
    const { room } = level();
    expect(releaseApproach(room).room).toBe(room);
  });
});
