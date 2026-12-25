// Lots PIECES-4 à PIECES-6 (greg, 2026-12-18) : étages, pièces côte à côte et passages, depuis l'outil « Pièces ».
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, roomAt, singleRoomPlan } from '../src/content/floor-plan';
import { storeyCount, storeyPlan } from '../src/content/floor-plan-storeys';
import { addStoreyOnTop, glueRoomMove, linkRoom, rectBetween, removeTopStorey, roomBeside, sharedWalls, snapToWalls } from '../src/content/rooms-in-view';

const base = () => singleRoomPlan(6, 5, 2.6);

describe('pièces dans la vue', () => {
  it('ajoute un étage au-dessus d’une pièce, puis le retire', () => {
    const plan = base();
    const room = plan.rooms[0]!;
    const added = addStoreyOnTop(plan, room.id);
    if ('reason' in added) throw new Error(added.reason);
    expect(added.storey).toBe(1);
    expect(storeyCount(added.plan)).toBe(2);
    const upper = storeyPlan(added.plan, 1).rooms;
    expect(upper).toHaveLength(1);
    expect([upper[0]!.x, upper[0]!.z, upper[0]!.width, upper[0]!.depth]).toEqual([room.x, room.z, room.width, room.depth]);
    expect(checkFloorPlan(added.plan)).toEqual([]);
    // Up to 8 storeys (PIECES-16), then refused.
    let top = added.plan;
    for (let count = 2; count < 8; count++) {
      const next = addStoreyOnTop(top);
      if ('reason' in next) throw new Error(next.reason);
      top = next.plan;
    }
    expect(storeyCount(top)).toBe(8);
    expect(checkFloorPlan(top)).toEqual([]);
    expect(addStoreyOnTop(top)).toHaveProperty('reason', expect.stringMatching(/^8 étages au plus/));
    const removed = removeTopStorey(top);
    if ('reason' in removed) throw new Error(removed.reason);
    expect(storeyCount(removed.plan)).toBe(7);
    expect(removeTopStorey(plan)).toHaveProperty('reason');
  });

  it('aimante un rectangle tracé près d’un mur sur ce mur', () => {
    const plan = base();
    const room = plan.rooms[0]!;
    const east = room.x + room.width;
    // Drawn 30 cm away from the east wall: set on it.
    const { rect, snapped } = snapToWalls(plan, rectBetween([east + 0.3, room.z], [east + 4, room.z + 3.8]), 0.45, 0.5);
    expect(rect.width).toBe(4);
    expect(rect.x).toBe(east);
    expect(snapped).toBeGreaterThan(0);
  });

  it('colle une pièce glissée près d’une autre, bords alignés (FINITION-1)', () => {
    const plan = base();
    const room = plan.rooms[0]!;
    const east = room.x + room.width;
    const far = roomBeside(plan, [east + 2, room.z + 1], [east + 6, room.z + 4], 0, 'none');
    if (!far || 'reason' in far) throw new Error('pièce refusée');
    // 1,95 m to the west: 5 cm from the wall, 1 m too low; the sides are too far to line up.
    expect(glueRoomMove(far.plan, far.id, [-1.95, 0], 0.05)).toEqual({ shift: [-2, 0], glued: true });
    // Slightly inside the wall, and 10 cm from lining up with the north side.
    expect(glueRoomMove(far.plan, far.id, [-2.2, -0.9], 0.05)).toEqual({ shift: [-2, -1], glued: true });
    // Near the corner only: against the wall, never corner to corner.
    expect(glueRoomMove(far.plan, far.id, [-2.1, 3.7], 0.05).glued).toBe(true);
    // Too far: moved freely.
    expect(glueRoomMove(far.plan, far.id, [-1, 0], 0.05)).toEqual({ shift: [-1, 0], glued: false });
  });

  it('crée une pièce collée à une autre, reliée par un passage, sans l’entailler', () => {
    const plan = base();
    const room = plan.rooms[0]!;
    const east = room.x + room.width;
    // The drag ends 20 cm inside the room (behind its wall in the view): not a notch.
    const made = roomBeside(plan, [east + 4, room.z], [east - 0.2, room.z + room.depth], 0.5, 'passage');
    if (!made || 'reason' in made) throw new Error(made ? made.reason : 'aucune');
    expect(made.rect.x).toBe(east);
    expect(made.linked).toEqual([room.id]);
    expect(made.plan.doors).toHaveLength(1);
    expect(made.plan.doors[0]!.kind).toBe('passage');
    expect(made.plan.rooms.find(item => item.id === room.id)!.width).toBe(room.width);
    expect(checkFloorPlan(made.plan)).toEqual([]);
    expect(sharedWalls(made.plan, made.id)[0]!.other).toBe(room.id);
    // Without a link: no opening.
    const apart = roomBeside(plan, [east + 4, room.z], [east, room.z + room.depth], 0.5, 'none');
    expect(apart && 'plan' in apart && apart.plan.doors).toEqual([]);
  });

  it('laisse le stylo du plan décider quand le tracé part d’une pièce', () => {
    const plan = base();
    const room = plan.rooms[0]!;
    expect(roomAt(plan, room.x + 1, room.z + 1)).toBeTruthy();
    expect(roomBeside(plan, [room.x + 1, room.z + 1], [room.x + 9, room.z + 3], 0.5, 'passage')).toBeUndefined();
  });

  it('relie par une porte quand on le demande', () => {
    const plan = base();
    const room = plan.rooms[0]!;
    const east = room.x + room.width;
    const made = roomBeside(plan, [east + 3, room.z], [east, room.z + 3], 0.5, 'none');
    if (!made || 'reason' in made) throw new Error('aucune');
    const linked = linkRoom(made.plan, made.id, 'door');
    expect(linked.plan.doors.map(item => item.kind)).toEqual(['door']);
  });
});
