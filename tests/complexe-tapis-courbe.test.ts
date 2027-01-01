// Complexe, le tapis courbe du grand hall (docs/223).
import { describe, expect, it } from 'vitest';
import { withConveyorLine } from '../src/content/conveyor-line';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { soundBudget } from '../src/apps/sound-editor/sound-budget';
import { World } from '../src/runtime/world';
import { at, directAccueil } from './complexe-kit';

/** How far outside the middle of the belt R-01 gets in the turn, and where it is let off. */
function ride(room: Room) {
  const world = new World(room);
  at(world, 5.2, 11.1, Math.PI / 2);
  let out = 0;
  for (let i = 0; i < 60 * 5; i++) {
    world.step(0, 0, 1 / 60);
    const [x, , z] = world.player;
    if (x < 3.3 && z > 9.9) out = Math.max(out, Math.hypot(x - 3.3, z - 9.9) - 1.2);
  }
  return { out, player: world.player, heading: world.heading };
}

describe('Complexe, le tapis courbe', () => {
  it('ses pièces sont celles que sa ligne pose', () => {
    const room = directAccueil();
    const pieces = room.entities.filter(item => item.id.startsWith('convoyeur-1-'));
    const line = room.conveyorLines![0]!;
    const drawn = withConveyorLine({ ...room, conveyorLines: [], entities: room.entities.filter(item => !pieces.includes(item)) }, line);
    if ('reason' in drawn) throw new Error(drawn.reason);
    expect(pieces).toEqual(roomSchema.parse(drawn.room).entities.slice(-pieces.length));
  });
  it('toute la ligne ne fait qu’un son continu, dans ce qu’un PC modeste joue', () => {
    expect(soundBudget(directAccueil()).lines.find(line => line.id === 'continuous')!.text).toBe('4 / 4');
  });
  it('joué : R-01 fait le virage relevé à 3 m/s et descend au nord, tourné avec la bande', () => {
    const { out, player, heading } = ride(directAccueil());
    expect(out).toBeLessThan(0.12);
    expect(player[2]).toBeLessThan(8.8);
    expect(Math.abs(player[0] - 2.1)).toBeLessThan(0.2);
    expect(Math.cos(heading)).toBeGreaterThan(0.95);
  });
  it('joué : le même virage à plat le laisse glisser vers l’extérieur', () => {
    const room = directAccueil();
    const flat = withConveyorLine(room, { ...room.conveyorLines![0]!, curve: { radius: 1.2 } });
    if ('reason' in flat) throw new Error(flat.reason);
    expect(ride(flat.room).out).toBeGreaterThan(ride(room).out + 0.05);
  });
});
