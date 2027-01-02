import { describe, expect, it } from 'vitest';
import { gameLevel } from '../src/content/game-export';
import { niveau1Room } from '../src/content/maps/niveau-1';
import { usineRoom } from '../src/content/maps/usine';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { RoomSight } from '../src/content/room-sight';
import { hasRoomSight } from '../src/content/room-sight-rule';
import { spills } from '../src/rendering/room-mask';

/**
 * The exported game draws the same rooms as the Lab. Its plan had lost its openings: from a room,
 * the next one had its objects but no walls until R-01 stood in the doorway (greg, 2026-12-27).
 */
const shut = () => 0;
const open = () => 1;
const seenFrom = (room: Room, at: readonly [number, number, number], leaf: (id: string) => number) => {
  const plan = room.floorPlan!;
  const sight = new RoomSight({ floorPlan: plan, entities: room.entities });
  sight.update(at, at, leaf);
  return plan.rooms.filter((_, index) => sight.seen[index]).map(item => item.id);
};

describe.each([['niveau-1', niveau1Room], ['usine', usineRoom]] as const)('pièces en vue dans le jeu exporté : %s', (_, build) => {
  const lab = build();
  const game = roomSchema.parse(gameLevel(lab).room);
  const kept = new Set(game.floorPlan!.rooms.map(item => item.id));

  it('voit depuis chaque pièce et chaque conduit ce que le Lab y voit', () => {
    const spots = [
      ...game.floorPlan!.rooms.map((item): [number, number, number] => [item.x + item.width / 2, 1.2, item.z + item.depth / 2]),
      ...lab.floorPlan!.ducts.flatMap(duct => duct.points.map(([x, z], index): [number, number, number] => [x, (duct.levels?.[index] ?? duct.elevation ?? 0) + 0.15, z])),
    ];
    for (const at of spots) for (const leaf of [shut, open]) {
      expect(seenFrom(game, at, leaf), String(at)).toEqual(seenFrom(lab, at, leaf).filter(id => kept.has(id)));
    }
  });

  it('laisse passer la même lumière par les ouvertures', () => {
    if (kept.size < lab.floorPlan!.rooms.length) return;
    expect(spills(game.floorPlan!)).toEqual(spills(lab.floorPlan!));
  });
});

describe('le niveau 1 exporté', () => {
  const game = roomSchema.parse(gameLevel(niveau1Room()).room);
  it('montre l’accueil dès le local de stockage, par le passage bas', () => {
    expect(seenFrom(game, [4.2, 0.2, 4.5], shut)).toEqual(['stockage', 'accueil', 'sas']);
  });

  it('dessine toutes les pièces d’un jeu exporté avant, sans ouverture dans son plan', () => {
    expect(hasRoomSight(game)).toBe(true);
    expect(hasRoomSight({ floorPlan: { ...game.floorPlan!, doors: [], ducts: [] } })).toBe(false);
  });
});
