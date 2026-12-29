// Lots CONDUITS-21 et 22 (docs/117 § 22 et 23, greg 2026-12-29) : le conduit allumé, et les bouts aimantés aux murs.
import { describe, expect, it } from 'vitest';
import { singleRoomPlan } from '../src/content/floor-plan';
import { ductGlow } from '../src/content/duct-glow';
import { placeFace } from '../src/content/duct-extrude';
import { gateSpot, leaveWall, reachWall, wallEnd, wallSpot } from '../src/content/duct-walls';
import { floorPlanSchema } from '../src/content/room';

const room = singleRoomPlan(8, 6);
const two = floorPlanSchema.parse({ ...room, rooms: [{ ...room.rooms[0]!, id: 'a' }, { ...room.rooms[0]!, id: 'b', label: 'B', x: 4 }], ducts: [{ id: 'conduit-1', points: [[0, 1], [3, 1]], levels: [0.5, 0.5], capped: [true, true] }] });
// Le mur entre les deux pièces est en x = 4 ; ses faces regardent −x et +x.
const west = { normal: [-1, 0, 0] as const };

describe('surlignage (CONDUITS-21)', () => {
  it('couvre le conduit entier, en traits et en surfaces', () => {
    const shapes = ductGlow(two, two.ducts[0]!, [1, 0.6, 0]);
    const filled = shapes.filter(item => item.fill);
    expect(filled.length).toBeGreaterThan(0);
    const xs = shapes.flatMap(item => item.points.filter((_, index) => index % 3 === 0));
    expect(Math.min(...xs)).toBeLessThanOrEqual(0);
    expect(Math.max(...xs)).toBeGreaterThanOrEqual(3);
  });
  it('de dessus, la branche sort du côté du pointeur', () => {
    const [up, down] = [[1.5, 3], [1.5, -1]].map(toward => placeFace(two, 'conduit-1', 0, [1.5, 1], toward as [number, number], 0.05)!);
    expect(up!.anchor).toEqual(down!.anchor);
    expect(up).not.toEqual(down);
  });
});

describe('bouts aimantés aux murs (CONDUITS-22)', () => {
  it('dans l’axe d’un conduit et à sa hauteur, au sol près du sol, au milieu du mur', () => {
    expect(wallSpot(two, { ...west, at: [3.93, 0.75, 1.1] })).toMatchObject({ along: 1, level: 0.5, axis: 'z', face: -1 });
    expect(wallSpot(two, { ...west, at: [3.93, 0.2, 0.1] })).toMatchObject({ along: 0, level: 0 });
    expect(wallSpot(two, { ...west, at: [3.93, 1.42, 2.02] })).toMatchObject({ along: 2, level: 1.25, onto: [] });
  });
  it('rien sur le dessus d’un mur, ni sur la face dehors du bâtiment', () => {
    expect(wallSpot(two, { normal: [0, 1, 0], at: [4, 2.6, 1] })).toBeUndefined();
    expect(wallSpot(two, { normal: [-1, 0, 0], at: [-4.07, 1, 0] })).toBeUndefined();
  });
  it('traverse le mur jusqu’à la face d’en face, d’un côté ou de l’autre', () => {
    const spot = wallSpot(two, { ...west, at: [3.93, 0.2, 0] })!;
    expect(wallEnd(spot, 0)[0]).toBeGreaterThan(4);
    expect(wallEnd(spot, 8)[0]).toBeLessThan(4);
    expect(leaveWall(spot, [1, 0], 0.6)).toMatchObject({ added: [[1, 0]] });
    expect(leaveWall(spot, [3.8, 0], 0.6)).toHaveProperty('reason');
    expect(reachWall([[1, 0]], spot, 0.6)).toMatchObject({ added: [[expect.any(Number), 0]] });
  });
  it('une trappe intérieure va au milieu du côté ou dans le mur traversé, sinon sur la grille', () => {
    const long = floorPlanSchema.parse({ ...two, ducts: [{ id: 'conduit-1', points: [[1, 1], [8, 1]] }] });
    const duct = long.ducts[0]!;
    expect(gateSpot(long, duct, [4.1, 1.1])).toMatchObject({ side: 0, at: 3, onto: 'dans l’épaisseur du mur' });
    expect(gateSpot(long, duct, [4.6, 1])).toMatchObject({ at: 3.5, onto: 'au milieu du côté' });
    expect(gateSpot(long, duct, [6.02, 1])).toEqual({ side: 0, at: 5 });
  });
});
