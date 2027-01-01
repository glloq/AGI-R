import { describe, expect, it } from 'vitest';
import { middleOf } from '../src/apps/way-overlay';
import { personnagesRoom } from '../src/content/maps/personnages';
import { roomSchema } from '../src/content/room-migrations';
import { drawWay, footOf, mayTravel, offeredPoint, wayOf, withWayPoints } from '../src/content/ways';

const room = personnagesRoom();
const of = (id: string) => room.entities.find(entity => entity.id === id)!;

describe('trajets dans la vue (TRAJETS-3)', () => {
  it('propose un trajet à un personnage mobile qui n’en a pas, et seulement à lui', () => {
    expect(['slime', 'boss', 'chien', 'aspirateur', 'clerk', 'z-pet'].filter(id => mayTravel(of(id)))).toEqual(['slime', 'boss']);
  });
  it('son premier point lui donne un trajet valide', () => {
    for (const id of ['slime', 'aspirateur']) {
      const { route: _route, ...bare } = of(id), given = withWayPoints(bare, [offeredPoint(bare)]);
      void _route;
      expect(wayOf(given)!.points).toHaveLength(1);
      expect(roomSchema.safeParse({ ...room, entities: room.entities.map(item => (item.id === id ? given : item)) }).success).toBe(true);
    }
  });
  it('dessine une partie par point, et le retour d’un circuit', () => {
    const dog = of('chien'), points = [[1, 0, 0], [1, 0, 1]] as [number, number, number][];
    const open = drawWay(dog, { points }, footOf(dog), []), closed = drawWay(dog, { points, closed: true }, footOf(dog), []);
    expect([open.parts.length, open.stops.length, closed.parts.length, closed.stops.length]).toEqual([2, 3, 3, 3]);
    expect(closed.parts.at(-1)!.at(-1)).toEqual(footOf(dog));
  });
  it('place la flèche au milieu de la longueur', () => {
    expect(middleOf([[0, 0, 0], [1, 0, 0], [1, 0, 3]])!.to).toEqual([1, 0, 1]);
    expect(middleOf([[0, 0, 0], [0.1, 0, 0]])).toBeUndefined();
  });
});
