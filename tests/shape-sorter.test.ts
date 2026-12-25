import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { niveau1Room } from '../src/content/maps/niveau-1';
import { HOLES, HOLE_X, PIECES, SLIDE, TABLE } from '../src/content/maps/niveau-1/02-formes';
import { roomSchema } from '../src/content/room-migrations';
import { withRobotStart } from '../src/apps/robot-settings';
import { World } from '../src/runtime/world';
import { drive } from './complexe-kit';

// Greg, 2026-12-25: « mettre le rond dans le rond ne fonctionne pas […] le rond reste au-dessus à bouger ».
const room = roomSchema.parse(withRobotStart(niveau1Room(), 'direct'));

/** R-01 pushes a piece east, from `gap` metres before a hole, `off` metres beside its middle; the piece turned by `turn`. */
function pushed(piece: (typeof PIECES)[number], hole: (typeof HOLES)[number], off: number, turn: number) {
  const entities = room.entities.map(entity => entity.id !== piece.id ? entity : { ...entity, position: [HOLE_X - 0.95, TABLE.top + piece.size / 2, hole.z + off], ...(turn ? { angle: turn } : {}) });
  const world = new World(roomSchema.parse({ ...room, entities }));
  world.player.splice(0, 3, HOLE_X - 1.5, TABLE.top, hole.z + off);
  world.heading = -Math.PI / 2;
  const entity = world.room.entities.find(item => item.id === piece.id)!;
  let ticks = 0;
  for (; ticks < 30 * 5; ticks++) {
    world.step(world.player[0] < HOLE_X - 0.45 ? 1 : 0, 0, 1 / 30);
    if (world.position(entity)[1] < TABLE.top - 0.1) break;
  }
  return { fell: world.position(entity)[1] < TABLE.top - 0.1, at: world.position(entity) };
}

describe('test 1 : les trois formes et leurs trous', { timeout: 60_000 }, () => {
  const own = [['piece-ronde', 'rond'], ['piece-cube', 'carre'], ['piece-triangle', 'triangle']] as const;
  for (const [id, to] of own) {
    it(`${id} tombe dans « ${to} », droite, de côté ou tournée`, () => {
      const piece = PIECES.find(item => item.id === id)!, hole = HOLES.find(item => item.id === to)!;
      const missed = [-0.18, -0.12, -0.06, 0, 0.06, 0.12, 0.18].flatMap(off => [0, 0.3, 0.78, -0.5].filter(turn => !pushed(piece, hole, off, turn).fell).map(turn => `${off} m, ${turn} rad`));
      expect(missed).toEqual([]);
    });
  }
  it('le cube ne passe pas dans les petits trous', () => {
    for (const hole of HOLES) if (hole.id !== 'carre') expect(pushed(PIECES[0], hole, 0, 0).fell, hole.id).toBe(false);
  });

  it('tombé dans le trou carré, R-01 sort par le sud et remonte par le toboggan', () => {
    for (const mode of ['compact', 'tall'] as const) {
      const world = new World(roomSchema.parse({ ...room, settings: { ...room.settings, robotModes: { allowed: ['compact', 'tall'], start: mode } } }));
      expect(world.body.mode).toBe(mode);
      world.player.splice(0, 3, HOLE_X, 0, 6);
      drive(world, [[HOLE_X, 8.6], [27, 9.45], [SLIDE.x, 9.45], [SLIDE.x, 6.9]]);
      expect(world.player[1], mode).toBeCloseTo(TABLE.top, 2);
    }
  });
});
