import { describe, expect, it } from 'vitest';
import { movedPoints } from '../src/content/duct-edit';
import { followLinePieces, lineProblem, lineWithout, movedLine, pulledLine, withConveyorLine, type LinePoint } from '../src/content/conveyor-line';
import { foldedPoints, followedPoints, turnsBack } from '../src/content/points-3d';
import { insertAnchor, pullAnchor, routePoints } from '../src/content/floor-line-route';
import type { Room } from '../src/content/room';
import type { Tube, TubePoint } from '../src/content/route-schema';
import { movedTube, tubeWithout } from '../src/content/tube-move';

const square = (points: readonly (readonly number[])[]) => points.every((at, i) => !i || [0, 1, 2].filter(axis => Math.abs(at[axis]! - points[i - 1]![axis]!) > 1e-6).length === 1);

describe('un point déplacé n’en ajoute pas (POINTS-2)', () => {
  it('les voisins suivent, tout le long d’une partie droite', () => {
    const points = [[0, 0, 0], [1, 0, 0], [2, 0, 0], [2, 0, 3]] as const;
    expect(followedPoints(points, new Map([[1, [1, 0, 1]]]))).toEqual([[0, 0, 1], [1, 0, 1], [2, 0, 1], [2, 0, 3]]);
    // A point that stays stops what follows.
    expect(followedPoints(points, new Map([[1, [1, 0, 1]]]), index => index === 0)[0]).toEqual([0, 0, 0]);
    expect(movedPoints([[0, 0], [1, 0], [2, 0], [2, 3]], 2, [2.5, 1])).toEqual([[0, 1], [1, 1], [2.5, 1], [2.5, 3]]);
  });

  it('sur une partie droite, un point s’arrête avant ses voisins : pas de demi-tour', () => {
    const points = [[0, 0, 0], [1, 0, 0], [2, 0, 0], [2, 0, 3]] as const;
    expect(followedPoints(points, new Map([[1, [2.6, 0, 0]]]))).toEqual([[0, 0, 0], [1.95, 0, 0], [2, 0, 0], [2, 0, 3]]);
    expect(followedPoints(points, new Map([[1, [-1, 0, 1]]]))).toEqual([[0, 0, 1], [0.05, 0, 1], [2, 0, 1], [2, 0, 3]]);
  });

  it('marquage au sol : un coin déplacé ne laisse pas de bout de ligne, un « + » non plus', () => {
    const line = { anchors: [[0, 3], [0, 0], [3, 0], [3, 3]], straight: [false, false, false] } as const;
    const pulled = pullAnchor(line, 2, [2, 1]);
    expect(pulled.anchors).toEqual([[0, 3], [0, 1], [2, 1], [2, 3]]);
    expect(routePoints(pulled)).toEqual(pulled.anchors);
    // An anchor kept where it is: its leg gets a corner, nothing else.
    expect(pullAnchor(line, 2, [2, 1], index => index === 3).anchors[3]).toEqual([3, 3]);
    // A line of two ends: the other end keeps its place.
    expect(pullAnchor({ anchors: [[0, 0], [2, 0]], straight: [false] }, 1, [2, 1]).anchors[0]).toEqual([0, 0]);
    // A bend pulled out of a side comes back by another way.
    const path = routePoints(insertAnchor({ anchors: [[0, 0], [4, 0]], straight: [false] }, 0, [1, 2]));
    expect(path).toEqual([[0, 0], [0, 2], [1, 2], [4, 2], [4, 0]]);
  });

  it('un coin retiré se replie sur le suivant ; un demi-tour se voit', () => {
    expect(foldedPoints([[0, 0, 0], [2, 0, 0], [2, 0, 1], [4, 0, 1]], 1)).toEqual([[0, 0, 1], [2, 0, 1], [4, 0, 1]]);
    expect(turnsBack([0, 0, 0], [2, 0, 0], [1, 0, 0])).toBe(true);
    expect(turnsBack([0, 0, 0], [2, 0, 0], [3, 0, 0])).toBe(false);
  });

  const pipe = (points: TubePoint[], more: Partial<Tube> = {}) => ({ id: 'tuyau-1', profile: 'pipe', color: 'grey', radius: 0.04, points, ...more }) as Tube;

  it('tuyau : un coin déplacé reste un seul coin, sans bout qui dépasse', () => {
    // The very pipe that grew from 8 to 10 points before (greg 2026-12-25).
    const tube = pipe([[-0.6, 0.03, 0.105, 3], [-0.6, 1.05, 0.105, 5], [1.5, 1.05, 0.105, 5], [1.5, 0.03, 0.105, 5], [1.5, 0.03, 1.5, 3]]);
    const moved = movedTube(tube, 2, [1.1, 0.55, 0.105, 5]);
    expect(moved.points).toHaveLength(5);
    expect(moved.points[moved.index]).toEqual([1.1, 0.55, 0.105, 5]);
    expect(square(moved.points)).toBe(true);
  });

  it('tuyau : ce qui est posé, attaché ou raccordé ne bouge pas, un coin suffit', () => {
    const lifted = movedTube(pipe([[0, 0.04, 0, 3], [2, 0.04, 0, 3], [2, 0.04, 2, 3]]), 1, [2, 1, 0]);
    expect(lifted.points[0]).toEqual([0, 0.04, 0, 3]);
    expect(lifted.points.at(-1)).toEqual([2, 0.04, 2, 3]);
    expect(square(lifted.points)).toBe(true);
    expect(lifted.points[lifted.index]).toEqual([2, 1, 0]);
    const attached = movedTube(pipe([[0, 1, 0, 3], [2, 1, 0], [2, 1, 2]], { attach: [{ point: 0, to: 'machine' }] }), 1, [2, 1, 1]);
    expect(attached.points[0]).toEqual([0, 1, 0, 3]);
    const host = { ...pipe([[0, 1, -2], [0, 1, 2]]), id: 'tuyau-2' } as Tube;
    const joined = movedTube(pipe([[0, 1, 0], [2, 1, 0], [2, 1, 2]]), 1, [2, 1, 1], [host]);
    expect(joined.points[0]).toEqual([0, 1, 0]);
  });

  it('câble nu : seul son point bouge ; coin de tuyau retiré : droit, pas de biais', () => {
    const cable = { id: 'cable-1', profile: 'cable', look: 'bare', color: 'black', radius: 0.01, sag: 0, points: [[0, 0, 0], [1, 0, 0], [2, 0, 0]] } as unknown as Tube;
    expect(movedTube(cable, 1, [1, 0, 1])).toEqual({ points: [[0, 0, 0], [1, 0, 1], [2, 0, 0]], index: 1 });
    const fewer = tubeWithout(pipe([[0, 1, 0], [2, 1, 0], [2, 1, 1], [4, 1, 1]]), 1)!;
    expect(fewer.length).toBeLessThan(4);
    expect(square(fewer)).toBe(true);
  });
});

describe('tapis tracé par points (POINTS-2)', () => {
  const line: LinePoint[] = [[0, 0.4, 0], [3, 0.4, 0], [3, 0.6, 3]];
  it('déplace, tire un « + », retire', () => {
    expect(movedLine(line, new Map([[1, [2, 0.4, 1] as LinePoint]]))).toEqual([[0, 0.4, 1], [2, 0.4, 1], [2, 0.6, 3]]);
    // Along the side: one point more. Across it: the belt turns there, what comes after follows.
    expect(pulledLine(line, 0, [1, 0.4, 0])).toEqual({ points: [[0, 0.4, 0], [1, 0.4, 0], [3, 0.4, 0], [3, 0.6, 3]], index: 1 });
    const pulled = pulledLine(line, 0, [1, 0.4, 1]);
    expect(pulled).toEqual({ points: [[0, 0.4, 0], [1, 0.4, 0], [1, 0.4, 1], [3, 0.4, 1], [3, 0.6, 3]], index: 2 });
    expect(lineProblem({ points: pulled.points })).toBeUndefined();
    expect(lineProblem({ points: lineWithout(pulled.points, 1) })).toBeUndefined();
    expect(lineWithout(pulled.points, 1)).toHaveLength(4);
    // The bend a « + » made, its outer corner taken off: the belt is as before, without a U-turn.
    const bend: LinePoint[] = [[0, 0.4, 3], [0, 0.4, 2], [-1, 0.4, 2], [-1, 0.4, 0], [3, 0.4, 0]];
    expect(lineWithout(bend, 2)).toEqual([[0, 0.4, 3], [0, 0.4, 0], [3, 0.4, 0]]);
  });

  it('un tronçon déplacé à la main emmène ses points ; tout effacé, la ligne part', () => {
    const empty = { entities: [], links: [] } as unknown as Room;
    const made = withConveyorLine(empty, { id: 'convoyeur-1', points: line });
    if ('reason' in made) throw new Error(made.reason);
    const { room } = made;
    const shift = (ids: readonly string[], by: number) => ({ ...room, entities: room.entities.map(item => (ids.includes(item.id) ? { ...item, position: [item.position[0], item.position[1], item.position[2] + by] } : item)) }) as Room;
    const all = followLinePieces(room, shift(['convoyeur-1-1', 'convoyeur-1-2'], 1));
    expect(all.conveyorLines![0]!.points).toEqual([[0, 0.4, 1], [3, 0.4, 1], [3, 0.6, 4]]);
    const one = followLinePieces(room, shift(['convoyeur-1-1'], 1));
    expect(one.conveyorLines![0]!.points).toEqual([[0, 0.4, 1], [3, 0.4, 1], [3, 0.6, 3]]);
    expect(one.entities.find(item => item.id === 'convoyeur-1-2')!.size[2]).toBeLessThan(room.entities.find(item => item.id === 'convoyeur-1-2')!.size[2]);
    // Refused: back on its points.
    const refused = followLinePieces(room, shift(['convoyeur-1-1'], 2.9));
    expect(refused.conveyorLines![0]!.points).toEqual(line);
    expect(refused.entities).toEqual(room.entities);
    expect(followLinePieces(room, { ...room, entities: [] }).conveyorLines).toBeUndefined();
    expect(followLinePieces(room, room)).toBe(room);
  });
});
