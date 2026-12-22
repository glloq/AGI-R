import { describe, expect, it } from 'vitest';
import { removeRoom } from '../src/apps/room-tool';
import { planRemoval } from '../src/content/entity-uses';
import { applyFloorPlan, floorPlanRoom, rebuiltByPlan, singleRoomPlan } from '../src/content/floor-plan';
import { createPiece } from '../src/content/pieces';
import { withoutOpening } from '../src/content/plan-openings';
import { roomSchema } from '../src/content/room-migrations';
import { floorPlanSchema, type Room } from '../src/content/room';
import { roomBeside } from '../src/content/rooms-in-view';

function level() {
  const made = roomBeside(floorPlanSchema.parse(singleRoomPlan(6, 6)), [7, -2], [3, 2], 0.5, 'door');
  if (!made || !('plan' in made)) throw new Error('pièce refusée');
  const built = floorPlanRoom(made.plan, 'r', 'R');
  const button = createPiece(built, 'kit:wall-button', 0, 0);
  const room = roomSchema.parse({ ...built, entities: [...built.entities, button] }) as Room;
  return { room, button: button.id, id: made.plan.doors[0]!.id, door: `plan-door-${made.plan.doors[0]!.id}` };
}

describe('LIENS-16 : retirer du plan ce que le niveau utilise', () => {
  it('se tait quand rien ne s’en sert : le fil d’approche est celui du plan', () => {
    const { room, id } = level();
    const after = applyFloorPlan(room, withoutOpening(room.floorPlan!, id));
    expect(planRemoval(room, after).uses).toEqual([]);
    expect(planRemoval(room, room).uses).toEqual([]);
  });

  it('dit le fil et la réaction, puis retire la porte avec eux', () => {
    const { room, id, door, button } = level();
    const used = { ...room, links: [{ from: button, to: door, input: 'in' }],
      reactions: [{ id: 'fermer', label: 'Fermer', when: [{ on: 'level-starts' }], do: [{ do: 'toggle', entity: door, input: 'in' }], rerun: 'ignore' }] } as Room;
    const after = rebuiltByPlan(used, withoutOpening(used.floorPlan!, id));
    const lost = planRemoval(used, after);
    expect(lost.uses.map(use => use.open?.at)).toEqual(['rule', 'reaction']);
    expect(lost.labels).toHaveLength(1);
    expect(roomSchema.safeParse(after).success).toBe(false);
    const clean = lost.clean();
    expect(roomSchema.safeParse(clean).success).toBe(true);
    expect(clean.reactions).toEqual([]);
  });

  it('une pièce supprimée ferme sa porte pour toujours : c’est dit, la porte reste dans son mur', () => {
    const { room, door, button } = level();
    const used = { ...room, links: [{ from: button, to: door, input: 'in' }] } as Room;
    const made = removeRoom(used.floorPlan!, used.floorPlan!.rooms[1]!.id);
    if ('reason' in made) throw new Error(made.reason);
    const lost = planRemoval(used, rebuiltByPlan(used, made.plan));
    expect(lost.uses).toHaveLength(1);
    const clean = roomSchema.parse(lost.clean());
    expect(clean.links).toEqual([]);
    expect(clean.entities.some(item => item.id === door)).toBe(true);
  });
});
