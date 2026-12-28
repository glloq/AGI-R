import { describe, expect, it } from 'vitest';
import { bankRise, curveHeight, curvePlace, curvePoint, curveStations, holdSpeed } from '../src/content/belt-curve';
import { followLinePieces, curveFor, curveRadius, lineEntities, lineHold, linePath, lineProblem, nextPoints, tightTurns, turnOf, withConveyorLine, withTurns, type ConveyorLine } from '../src/content/conveyor-line';
import { conveyorLegBodies } from '../src/content/conveyor-frame';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { withDrawnBoxes } from '../src/content/drawn-boxes';
import { createPiece } from '../src/content/pieces';
import type { Entity, Room } from '../src/content/room';
import { World } from '../src/runtime/world';

const shell = () => roomSchema.parse(createClosedRoom('p', 'P', { width: 12, depth: 12, height: 3 }));
const laid = (room: Room, line: ConveyorLine) => {
  const made = withConveyorLine(room, line);
  if ('reason' in made) throw new Error(made.reason);
  return roomSchema.parse(made.room);
};
const curves = (room: Room) => room.entities.filter(item => item.shape === 'curve');
const run = (world: World, seconds: number, each = () => {}) => { for (let i = 0; i < 60 * seconds; i++) { world.step(0, 0, 1 / 60); each(); } };
/** Four ways round: from -x or +x, then towards +z or -z. */
const TURNS = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const path = (way: number, side: number, y = 0.06): ConveyorLine['points'] => [[-3 * way, y, 0], [0, y, 0], [0, y, 3 * side]];

describe('tapis courbes : la géométrie (docs/223)', () => {
  it('un virage par coin, entre deux tronçons raccourcis ; sans courbe, rien ne change', () => {
    const line: ConveyorLine = { id: 'l', points: path(1, 1, 0.8), width: 0.6 };
    expect(lineEntities(line).map(item => item.id)).toEqual(['l-1', 'l-2']);
    const pieces = lineEntities({ ...line, curve: { radius: 1 } });
    expect(pieces.map(item => item.id)).toEqual(['l-1', 'l-v1', 'l-2']);
    expect(pieces[1]).toMatchObject({ shape: 'curve', solid: false, size: [1.3, 0.1, 1.3], position: [-0.35, 0.75, 0.35], mechanism: { curve: { centre: [-1, 1], inner: 0.7 }, legs: 0.7, lead: 'l-1' } });
    expect(pieces[0]!.position[0] + pieces[0]!.size[0] / 2).toBeCloseTo(-1, 3);
    expect(pieces[2]!.position[2] - pieces[2]!.size[2] / 2).toBeCloseTo(1, 3);
  });

  it('le rayon se réduit entre deux côtés courts, et le coin reste carré sans place', () => {
    const s: ConveyorLine = { id: 'l', points: [[0, 0.4, 0], [3, 0.4, 0], [3, 0.4, 1], [6, 0.4, 1]], width: 0.6, curve: { radius: 1 } };
    const radii = curveRadius(s);
    expect(radii[1]).toBeLessThan(0.55);
    expect(radii[1]).toBeGreaterThanOrEqual(0.3);
    expect(tightTurns(s)).toEqual([]);
    expect(tightTurns({ ...s, width: 1.2 })).toEqual([2, 3]);
  });

  it('un tour tracé garde ses deux bouts et suit la courbe', () => {
    const points = linePath({ points: path(1, 1), curve: { radius: 1 } });
    expect(points[0]).toEqual([-3, 0.06, 0]);
    expect(points.at(-1)).toEqual([0, 0.06, 3]);
    for (const [x, , z] of points.slice(1, -1)) expect(Math.hypot(x + 1, z - 1)).toBeCloseTo(1, 2);
  });

  it('les virages changent sans perdre le rayon', () => {
    const line: ConveyorLine = { id: 'l', points: path(1, 1), curve: { radius: 1.4 } };
    expect(turnOf(line)).toBe('curve');
    const banked = withTurns(line, curveFor('banked', line.curve));
    expect(banked.curve).toEqual({ radius: 1.4, bank: 18 });
    expect(turnOf(banked)).toBe('banked');
    expect(withTurns(banked, curveFor('square')).curve).toBeUndefined();
    expect(lineHold(banked)!).toBeGreaterThan(lineHold(line)! * 1.15);
  });

  it('relevé : à plat aux deux bouts, haut dehors au milieu', () => {
    const [, piece] = lineEntities({ id: 'l', points: path(1, 1, 0.8), width: 0.6, curve: { radius: 1, bank: 18 } }) as [Entity, Entity];
    const rise = bankRise(0.7, 1.3, 18);
    const top = (share: number, radius: number) => curveHeight(piece, piece.position, ...curvePoint(piece, piece.position, share, radius), 0.001, 0.001);
    expect(top(0, 1.29)).toBeCloseTo(0.8, 2);
    expect(top(1, 1.29)).toBeCloseTo(0.8, 2);
    expect(top(0.5, 0.71)).toBeCloseTo(0.8, 2);
    expect(top(0.5, 1.29)).toBeCloseTo(0.8 + rise, 2);
    // The empty corner inside the turn is not the belt.
    expect(top(0.5, 0.4)).toBeUndefined();
    expect(holdSpeed(1, 0.6, rise)).toBeGreaterThan(holdSpeed(1, 0.6, 0));
  });

  it('ses pieds sont sous lui et arrêtent R-01', () => {
    const room = laid(shell(), { id: 'l', points: path(1, 1, 0.8), width: 0.6, curve: { radius: 1 } });
    const piece = curves(room)[0]!;
    expect(curveStations(piece.size, { centre: [-1, 1], inner: 0.7 }).angles).toHaveLength(2);
    const bodies = conveyorLegBodies(piece);
    expect(bodies.length).toBeGreaterThanOrEqual(4);
    for (const { position: [x, , z] } of bodies) {
      const radius = curvePlace(piece, piece.position, x, z)[1];
      expect(radius).toBeGreaterThan(0.7);
      expect(radius).toBeLessThan(1.3);
    }
  });

  it('le schéma refuse un virage qui ne tient pas dans sa boîte', () => {
    const room = laid(shell(), { id: 'l', points: path(1, 1), curve: { radius: 1 } });
    const change = (part: object) => ({ ...room, conveyorLines: undefined, entities: room.entities.map(item => (item.shape === 'curve' ? { ...item, ...part } : item)) });
    expect(roomSchema.safeParse(change({})).success).toBe(true);
    expect(roomSchema.safeParse(change({ size: [1.3, 0.06, 2] })).success).toBe(false);
    expect(roomSchema.safeParse(change({ solid: true })).success).toBe(false);
  });

  it('le tracé accepte deux pentes de part et d’autre d’un virage courbe', () => {
    const points: ConveyorLine['points'] = [[0, 0.4, 0], [3, 1, 0], [3, 1.6, 3]];
    expect(lineProblem({ points })).toBeTruthy();
    expect(lineProblem({ points, curve: { radius: 0.6 } })).toBeUndefined();
    expect(nextPoints(points.slice(0, 2), [3, 1.6, 3], { curve: { radius: 0.6 } })).toHaveProperty('added');
  });

  it('un tronçon de la ligne déplacé emmène ses virages', () => {
    const room = laid(shell(), { id: 'l', points: path(1, 1, 0.8), curve: { radius: 1 } });
    const next = { ...room, entities: room.entities.map(item => (item.id === 'l-1' ? { ...item, position: [item.position[0], item.position[1], item.position[2] + 0.5] } : item)) } as Room;
    const moved = followLinePieces(room, next);
    expect(curves(moved)[0]!.position[2] - curves(room)[0]!.position[2]).toBeCloseTo(0.5, 3);
  });
});

describe('tapis courbes : ce qu’ils portent', () => {
  for (const [way, side] of TURNS) for (const speed of [0.6, -0.6]) it(`R-01 fait le tour (${way}, ${side}, ${speed} m/s)`, () => {
    const room = laid(shell(), { id: 'l', points: path(way, side), width: 0.8, speed, curve: { radius: 1 } });
    const world = new World(room);
    if (speed > 0) world.placeRobot(-2.5 * way, 0, 0); else world.placeRobot(0, 2.5 * side, 0);
    let off = 0;
    run(world, 6, () => {
      const [x, , z] = world.player;
      const [u, w] = [(x + way) * way, (z - side) * -side];
      if (u > 0 && w > 0) off = Math.max(off, Math.abs(Math.hypot(u, w) - 1));
    });
    const [x, , z] = world.player;
    if (speed > 0) { expect(z * side).toBeGreaterThan(1.4); expect(Math.abs(x)).toBeLessThan(0.1); }
    else { expect(-x * way).toBeGreaterThan(1.4); expect(Math.abs(z)).toBeLessThan(0.1); }
    expect(off).toBeLessThan(0.08);
  });

  const fast = (bank?: number) => {
    const room = laid(shell(), { id: 'l', points: [[-5, 0.06, 0], [0, 0.06, 0], [0, 0.06, 5]], width: 1, speed: 3, curve: { radius: 1, ...(bank ? { bank } : {}) } });
    const world = new World(room);
    world.placeRobot(-3, 0, 0);
    let out = 0; let high = 0;
    run(world, 2.5, () => {
      const [x, y, z] = world.player;
      if (x > -1 && z < 1) out = Math.max(out, Math.hypot(x + 1, z - 1) - 1);
      high = Math.max(high, y);
    });
    return { out, high };
  };
  it('à 3 m/s, R-01 glisse dehors à plat et tient sur un virage relevé', () => {
    const flat = fast();
    const banked = fast(24);
    expect(flat.out).toBeGreaterThan(0.1);
    expect(banked.out).toBeLessThan(flat.out / 2);
    expect(banked.high).toBeGreaterThan(flat.high + 0.1);
  });

  it('une caisse tourne avec la bande et repart droite', () => {
    let room = laid(shell(), { id: 'l', points: path(1, 1), width: 0.8, curve: { radius: 1 } });
    const crate = { ...createPiece({ entities: [] }, 'push-block', -2, 0), id: 'caisse', size: [0.4, 0.4, 0.4], position: [-2, 0.26, 0] };
    room = roomSchema.parse({ ...room, spawn: [4, 0.06, -4], entities: [...room.entities, crate] });
    const world = new World(room);
    run(world, 6);
    const at = world.position(room.entities.find(item => item.id === 'caisse')!);
    expect(at[2]).toBeGreaterThan(1.2);
    expect(Math.abs(at[0])).toBeLessThan(0.15);
  });

  it('un tabouret aux boîtes dessinées (docs/208) fait le tour sur ses pieds', () => {
    let room = laid(shell(), { id: 'l', points: path(1, 1), width: 0.8, curve: { radius: 1 } });
    const size: [number, number, number] = [0.4, 0.4, 0.4];
    const leg = (x: number, z: number) => ({ min: [x, 0, z] as typeof size, max: [x + 0.05, 0.35, z + 0.05] as typeof size });
    const stool = withDrawnBoxes({ ...createPiece({ entities: [] }, 'push-block', -2, 0), id: 'tabouret', size, position: [-2, 0.26, 0] } as Entity,
      [{ min: [0, 0.35, 0], max: size }, leg(0, 0), leg(0.35, 0), leg(0, 0.35), leg(0.35, 0.35)]);
    room = roomSchema.parse({ ...room, spawn: [4, 0.06, -4], entities: [...room.entities, stool] });
    const world = new World(room);
    expect(world.bodies.filter(body => body.id === 'tabouret')).toHaveLength(5);
    let turned = 0;
    const whole = room.entities.find(item => item.id === 'tabouret')!;
    run(world, 6, () => { turned = Math.max(turned, Math.abs(world.blockAngle(whole))); });
    const at = world.position(whole);
    expect(turned).toBeGreaterThan(1);
    expect(at[1]).toBeCloseTo(0.26, 2);
    expect(at[2]).toBeGreaterThan(1.2);
    expect(Math.abs(at[0])).toBeLessThan(0.15);
  });
});
