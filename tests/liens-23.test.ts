import { expect, it } from 'vitest';
import { floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { outsideRooms } from '../src/content/level-play-checks';
import { levelReview } from '../src/content/level-review';
import { complexeRoom } from '../src/content/maps/complexe';
import { createPiece } from '../src/content/pieces';

const at = (id: string, value: string, x: number, z: number) => ({ ...createPiece(base, value as never, x, z), id, label: id });
const base = floorPlanRoom(singleRoomPlan(6, 6), 'r', 'R');

it('LIENS-23 : une commande posée hors des pièces est signalée, pas celle du dedans ni un décor', () => {
  const { x, z, width, depth } = base.floorPlan!.rooms[0]!;
  const room = { ...base, entities: [...base.entities, at('dedans', 'switch', x + width / 2, z + depth / 2), at('dehors', 'switch', x + width + 0.4, z + 1), at('lampe', 'lamp', x + width + 0.4, z + 1)] };
  expect(outsideRooms(room).map(item => item.id)).toEqual(['dehors']);
  expect(levelReview(room).find(item => item.entity === 'dehors')?.text).toContain('hors des pièces');
});

it('LIENS-23 : rien à redire dans Complexe', () => {
  expect(outsideRooms(complexeRoom()).map(item => item.id)).toEqual([]);
});
