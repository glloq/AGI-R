import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { createPiece } from '../src/content/pieces';
import { lineEntities, nextPoints, lineProblem, squaredPoints, withConveyorLine, withoutConveyorLine, type ConveyorLine } from '../src/content/conveyor-line';
import type { Room } from '../src/content/room';
import { World } from '../src/runtime/world';

const shell = () => roomSchema.parse(createClosedRoom('p', 'P', { width: 12, depth: 12, height: 3 }));
const laid = (room: Room, line: ConveyorLine) => {
  const made = withConveyorLine(room, line);
  if ('reason' in made) throw new Error(made.reason);
  return roomSchema.parse(made.room);
};

describe('nextPoints : un clic de plus (TAPIS-3)', () => {
  it('ajoute un coin, du côté qui évite le demi-tour', () => {
    expect(nextPoints([], [0, 0.4, 0])).toEqual({ added: [[0, 0.4, 0]] });
    expect(nextPoints([[0, 0.4, 0]], [2, 0.4, 1])).toEqual({ added: [[2, 0.4, 0], [2, 0.4, 1]] });
    // Arrived towards +x: going back along x first would be a half-turn.
    expect(nextPoints([[0, 0.4, 0], [3, 0.4, 0]], [0, 0.4, 2])).toEqual({ added: [[3, 0.4, 2], [0, 0.4, 2]] });
  });
  it('un clic presque dans l’axe reste droit (FINITION-3)', () => {
    expect(nextPoints([[0, 0.4, 0]], [3, 0.4, 0.15])).toEqual({ added: [[3, 0.4, 0]] });
  });
  it('refuse en le disant, le tracé reste', () => {
    expect(nextPoints([[0, 0.4, 0], [3, 0.4, 0]], [1, 0.4, 0])).toHaveProperty('reason');
  });
});

describe('convoyeurs tracés par points 3D (lot CONVOYEURS-1, docs/132)', () => {
  it('un clic hors des axes ajoute un coin à angle droit', () => {
    expect(squaredPoints([[0, 0.4, 0], [2, 0.4, 1]])).toEqual([[0, 0.4, 0], [2, 0.4, 0], [2, 0.4, 1]]);
  });

  it('un tronçon par côté, sur pieds, la pente en rampe, les problèmes dits', () => {
    const line: ConveyorLine = { id: 'l', points: [[-3, 0.8, 0], [0, 0.8, 0], [0, 0.8, 2], [0, 1.4, 4]], sides: 'grid' };
    const pieces = lineEntities(line);
    expect(pieces.map(item => item.id)).toEqual(['l-1', 'l-2', 'l-3']);
    expect(pieces[0]).toMatchObject({ size: [3, 0.1, 0.6], position: [-1.5, 0.75, 0], mechanism: { axis: 'x', speed: 0.6, legs: 0.7, sides: 'grid' } });
    // After the corner, the piece covers the corner square.
    expect(pieces[1]!.size[2]).toBeCloseTo(2.3, 3);
    expect(pieces[2]).toMatchObject({ shape: 'ramp', slope: '+z', solid: false, mechanism: { axis: 'z', legs: 0.8 } });
    expect(lineProblem({ points: [[0, 0.4, 0], [1, 1.4, 0]] })).toMatch(/raide/);
    expect(lineProblem({ points: [[0, 0.4, 0], [2, 0.4, 0], [1, 0.4, 0]] })).toMatch(/Demi-tour/);
  });

  it('posée, refaite et retirée : les liens vers ses tronçons suivent', () => {
    const line: ConveyorLine = { id: 'l', points: [[-3, 0.4, 0], [0, 0.4, 0], [0, 0.4, 2]] };
    let room = laid(shell(), line);
    expect(room.entities.filter(item => item.id.startsWith('l-'))).toHaveLength(2);
    room = { ...room, links: [{ from: 'l-1', to: 'l-2' }] } as Room;
    room = laid(room, { ...line, points: line.points.slice(0, 2) });
    expect(room.entities.some(item => item.id === 'l-2')).toBe(false);
    expect(room.links).toEqual([]);
    room = withoutConveyorLine(room, 'l');
    expect(room.conveyorLines).toBeUndefined();
    expect(room.entities.some(item => item.id.startsWith('l-'))).toBe(false);
  });

  it('R-01 porté au sol jusqu’au bout, virage compris', () => {
    const room = laid({ ...shell(), spawn: [-3.8, 0.06, 0] } as Room, { id: 'l', points: [[-4, 0.06, 0], [0, 0.06, 0], [0, 0.06, -3]], speed: 0.8 });
    const world = new World(room);
    world.placeRobot(-3.8, 0, Math.PI / 2);
    for (let i = 0; i < 30 * 10; i++) world.step(0, 0, 1 / 30);
    expect(world.player[0]).toBeCloseTo(0, 0);
    expect(world.player[2]).toBeLessThan(-2);
  });

  it('une caisse posée sur la ligne en hauteur suit le virage et reste centrée', () => {
    const base = laid(shell(), { id: 'l', points: [[-4, 0.6, 0], [0, 0.6, 0], [0, 0.6, 3]], speed: 0.8 });
    const crate = { ...createPiece({ entities: [] }, 'push-block', -3.5, 0), id: 'caisse', size: [0.3, 0.3, 0.3], position: [-3.5, 0.75, 0] };
    const room = roomSchema.parse({ ...base, spawn: [4, 0.06, -4], entities: [...base.entities, crate] });
    const world = new World(room);
    for (let i = 0; i < 30 * 6; i++) world.step(0, 0, 1 / 30);
    const at = world.position(room.entities.find(item => item.id === 'caisse')!);
    expect(at[0]).toBeCloseTo(0, 1);
    expect(at[2]).toBeGreaterThan(1);
  });

  it('R-01 monté par la pente jusqu’au tronçon en hauteur', () => {
    const room = laid({ ...shell(), spawn: [-4.8, 0.06, 0] } as Room, { id: 'l', points: [[-5, 0.06, 0], [-3, 0.06, 0], [-1, 0.86, 0], [3, 0.86, 0]], speed: 0.8 });
    const world = new World(room);
    world.placeRobot(-4.8, 0, Math.PI / 2);
    for (let i = 0; i < 30 * 9; i++) world.step(0, 0, 1 / 30);
    expect(world.player[1]).toBeCloseTo(0.86, 1);
    expect(world.player[0]).toBeGreaterThan(0.5);
  });

  it('une caisse montée par la pente puis posée en haut (lot CONVOYEURS-2)', () => {
    const base = laid(shell(), { id: 'l', points: [[-5, 0.06, 0], [-3, 0.06, 0], [-1, 0.86, 0], [3, 0.86, 0]], speed: 0.8 });
    const crate = { ...createPiece({ entities: [] }, 'push-block', -4.5, 0), id: 'caisse', size: [0.3, 0.3, 0.3], position: [-4.5, 0.21, 0] };
    const room = roomSchema.parse({ ...base, spawn: [4, 0.06, -4], entities: [...base.entities, crate] });
    const world = new World(room);
    for (let i = 0; i < 30 * 8; i++) world.step(0, 0, 1 / 30);
    const at = world.position(room.entities.find(item => item.id === 'caisse')!);
    expect(at[1]).toBeCloseTo(0.86 + 0.15, 1);
    expect(at[0]).toBeGreaterThan(0.5);
  });

  it('dans l’autre sens, la caisse redescend la pente jusqu’au sol', () => {
    const base = laid(shell(), { id: 'l', points: [[-5, 0.06, 0], [-3, 0.06, 0], [-1, 0.86, 0], [3, 0.86, 0]], speed: -0.8 });
    const crate = { ...createPiece({ entities: [] }, 'push-block', 1, 0), id: 'caisse', size: [0.3, 0.3, 0.3], position: [1, 1.01, 0] };
    const room = roomSchema.parse({ ...base, spawn: [4, 0.06, -4], entities: [...base.entities, crate] });
    const world = new World(room);
    for (let i = 0; i < 30 * 8; i++) world.step(0, 0, 1 / 30);
    const at = world.position(room.entities.find(item => item.id === 'caisse')!);
    expect(at[0]).toBeLessThan(-3.5);
    expect(at[1]).toBeLessThan(0.4);
  });
});

describe('noms d’un tapis (FINITION-3, docs/190)', () => {
  const line: ConveyorLine = { id: 'convoyeur-1', points: [[0, 0.4, 0], [2, 0.4, 0], [2, 0.4, 2]] };
  it('« Tapis 1 », et le nom donné par l’auteur reste quand ses points changent', () => {
    const room = laid(shell(), line);
    expect(room.entities.find(item => item.id === 'convoyeur-1-1')!.label).toBe('Tapis 1 · toute la ligne');
    const named = { ...room, entities: room.entities.map(item => item.id === 'convoyeur-1-2' ? { ...item, label: 'Vers le four' } : item.id === 'convoyeur-1-1' ? { ...item, label: 'Convoyeur convoyeur-1 · toute la ligne' } : item) };
    const moved = laid(named, { ...line, points: [[0, 0.4, 0], [2.5, 0.4, 0], [2.5, 0.4, 2]] });
    expect(moved.entities.filter(item => item.id.startsWith('convoyeur-1-')).map(item => item.label)).toEqual(['Tapis 1 · toute la ligne', 'Vers le four']);
  });
});
