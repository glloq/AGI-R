import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { createFormPiece, withFormChange } from '../src/content/forms';
import { railOf, railPoints, railPreset, withRail, withRailRefit } from '../src/content/platform-rails';
import { followTubes } from '../src/content/tube-follow';
import { withSolidBodies } from '../src/content/tube-solid';
import { World } from '../src/runtime/world';

const shell = () => createClosedRoom('p', 'P', { width: 8, depth: 8, height: 2.6 });
const platform = (params: Record<string, number>, x = 0, z = 0) => {
  let entity = createFormPiece({ entities: [] }, 'platform', x, z);
  for (const [key, value] of Object.entries(params)) entity = withFormChange(entity, { param: [key, value] });
  return { ...entity, id: 'deck' };
};

describe('rambarde de l’outil sur une plateforme (lot PF-7, réponse 725)', () => {
  it('posée sur les côtés libres, à hauteur du plateau, valide ; l’avant reste ouvert', () => {
    const deck = platform({ w: 2, d: 1.5, h: 0.6, scale: 1 });
    const room = withSolidBodies(withRail(roomSchema.parse({ ...shell(), entities: [...shell().entities, deck] }), deck, 'rambarde-barreaux'));
    const rail = railOf(room, 'deck') as unknown as { points: number[][]; height: number; style: string };
    expect(rail.style).toBe('bars');
    expect(rail.height).toBe(1);
    expect(rail.points).toHaveLength(4);
    for (const point of rail.points) expect(point[1]).toBeCloseTo(0.6, 3);
    // Front (−z) open: the first and last points are at the front corners.
    expect(rail.points[0]![2]).toBeLessThan(0);
    expect(rail.points[3]![2]).toBeLessThan(0);
    expect(roomSchema.safeParse(room).success).toBe(true);
    expect(railPreset(railOf(room, 'deck'))).toBe('rambarde-barreaux');
    // A robot platform keeps a low railing.
    const low = withRail(roomSchema.parse({ ...shell(), entities: [...shell().entities, platform({ h: 0.3 })] }), platform({ h: 0.3 }), 'rambarde-vitree');
    expect((railOf(low, 'deck') as unknown as { height: number }).height).toBe(0.5);
    // Taken off.
    expect(railOf(withRail(room, deck, undefined), 'deck')).toBeUndefined();
  });

  it('suit la plateforme déplacée, se repose quand elle change de hauteur ; R-01 bute dessus', () => {
    const deck = platform({ w: 2, d: 2, h: 0.07 });
    const room = withSolidBodies(withRail(roomSchema.parse({ ...shell(), entities: [...shell().entities, deck] }), deck, 'rambarde-tube'));
    const moved = { ...room, entities: room.entities.map(item => item.id === 'deck' ? { ...item, position: [1, item.position[1], 0] as [number, number, number] } : item) };
    const followed = followTubes(room, moved);
    expect((railOf(followed, 'deck') as unknown as { points: number[][] }).points[0]![0]).toBeCloseTo(1 - 1 + 0.03, 3);
    const raised = { ...room, entities: room.entities.map(item => item.id === 'deck' ? withFormChange(item, { param: ['h', 0.3] }) : item) };
    expect((railOf(withRailRefit(raised, 'deck'), 'deck') as unknown as { points: number[][] }).points[1]![1]).toBeCloseTo(0.3, 3);
    expect(railPoints(deck)).toHaveLength(1);
    // From the side, the railing stops R-01 on the low deck.
    const world = new World(room);
    world.placeRobot(-2, 0, Math.PI / 2);
    for (let i = 0; i < 120; i++) world.step(1, 0, 1 / 30);
    expect(world.player[0]).toBeLessThan(-0.9);
  });
});
