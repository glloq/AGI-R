import { describe, expect, it } from 'vitest';
import { clipCues, clipStart, withClipCue, withClipStart } from '../src/content/animation/clip-cue';
import { newClip } from '../src/content/animation/edit';
import { floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { createPiece } from '../src/content/pieces';
import { roomSchema } from '../src/content/room-migrations';
import type { Room } from '../src/content/room';
import { placeBeside, placeOn, surfaceHit } from '../src/runtime/placement';

const base = () => floorPlanRoom(singleRoomPlan(6, 6), 'r', 'R');

describe('LIENS-8 : le voyant se pose à côté de sa commande', () => {
  it('sur le même mur', () => {
    const room = base();
    const hit = surfaceHit(room, [0, 1, 0], [0, 0, -1])!;
    const button = placeOn(room, createPiece(room, 'kit:wall-button'), hit, 'any', 0.05).entity;
    const lamp = placeBeside({ entities: [...room.entities, button] }, createPiece(room, 'lamp'), button, 0.05)!;
    expect(lamp.position[1]).toBeCloseTo(button.position[1], 1);
    expect(Math.abs(lamp.position[0] - button.position[0])).toBeLessThan(0.6);
    expect(lamp.parent).toBe(hit.entity.id);
    expect(roomSchema.safeParse({ ...room, entities: [...room.entities, button, lamp] }).success).toBe(true);
  });
  it('au sol près d’une commande qui ne tient à aucun mur', () => {
    const room = base();
    const lever = placeOn(room, createPiece(room, 'switch'), surfaceHit(room, [0, 1, 0], [0, -1, 0])!, 'any', 0.05).entity;
    const lamp = placeBeside({ entities: [...room.entities, lever] }, createPiece(room, 'lamp'), lever, 0.05)!;
    expect(lamp.position[1]).toBeLessThan(0.3);
    expect(Math.hypot(lamp.position[0] - lever.position[0], lamp.position[2] - lever.position[2])).toBeLessThan(1);
  });
});

describe('LIENS-8 : une animation lancée par un objet', () => {
  it('écrit la réaction et ne démarre plus avec le niveau', () => {
    const plain = base();
    const button = createPiece(plain, 'kit:wall-button', 0, 0);
    const clip = { ...newClip({ clips: [] } as never, 'Clignotement'), autoplay: true };
    const room = { ...plain, entities: [...plain.entities, button], animations: { clips: [clip], cameras: [] } } as unknown as Room;
    expect(clipCues(room).map(item => item.entity.id)).toEqual([button.id]);
    const made = withClipCue(room, clip.id, button.id)!;
    expect(made.reaction).toMatchObject({ when: [{ on: 'activated', entity: button.id }], do: [{ do: 'play', clip: clip.id }] });
    expect(made.room.animations!.clips[0]!.autoplay).toBe(false);
    expect(withClipCue(room, clip.id, 'absent')).toBeUndefined();
  });
  it('dit ce qui la lance, et en change sans laisser l’ancienne réaction (docs/248)', () => {
    const plain = base();
    const button = createPiece(plain, 'kit:wall-button', 0, 0);
    const clip = { ...newClip({ clips: [] } as never, 'Salut'), autoplay: true };
    const room = { ...plain, entities: [...plain.entities, button], animations: { clips: [clip], cameras: [] } } as unknown as Room;
    expect(clipStart(room, clip.id)).toEqual({ kind: 'level' });
    const pressed = withClipStart(room, clip.id, { entity: button.id })!;
    expect(clipStart(pressed, clip.id)).toMatchObject({ kind: 'object', entity: button.id });
    const none = withClipStart(pressed, clip.id, 'none')!;
    expect([clipStart(none, clip.id), none.reactions]).toEqual([{ kind: 'none' }, undefined]);
    // A reaction the author made richer is told, never taken away.
    const richer = { ...pressed, reactions: [{ ...pressed.reactions![0]!, label: 'Accueil', do: [{ do: 'play', clip: clip.id }, { do: 'wait', seconds: 1 }] }] } as unknown as Room;
    expect(clipStart(richer, clip.id)).toMatchObject({ kind: 'other', text: 'la réaction « Accueil » la lance' });
    expect(withClipStart(richer, clip.id, 'level')!.reactions).toEqual(richer.reactions);
  });
});
