import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { usineRoom } from '../src/content/maps/usine';
import { lengthened } from '../src/content/belt-length';
import { withConveyorLine, type ConveyorLine } from '../src/content/conveyor-line';
import { createPiece } from '../src/content/pieces';
import { productionLines } from '../src/content/production-line';
import type { Entity, Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { astride } from '../src/runtime/on-belt';
import { surfaceHit } from '../src/runtime/placement';
import { World } from '../src/runtime/world';

/** USINE-3 (docs/172): a machine aimed at a belt stands astride it; aimed at a machine, it comes next. */
const version = usineRoom().schemaVersion;
const belt = (more: object = {}) => ({ id: 'tapis', label: 'Tapis', position: [0, 0.4, 0], size: [8, 0.2, 0.6], color: '#444444', solid: true, model: 'conveyor', mechanism: { type: 'conveyor', axis: 'x', speed: 0.6 }, ...more });
const room = (...entities: object[]): Room => roomSchema.parse({
  schemaVersion: version, id: 'essai', title: 'Essai', spawn: [0, 0, 6], links: [],
  entities: [{ id: 'sol', label: 'Sol', position: [0, -0.05, 0], size: [20, 0.1, 20], color: '#888888', solid: true, structure: 'floor' }, ...entities],
});
const aim = (now: Room, choice: string, x: number, z = 0) => astride(now, createPiece(now, choice), surfaceHit(now, [x, 5, z], [0, -1, 0])!, 0.1);
const add = (now: Room, entity: Entity): Room => roomSchema.parse({ ...now, entities: [...now.entities, entity] });
const foot = (entity: Entity) => entity.position[1] - entity.size[1] / 2;

describe('a machine aimed at a belt', () => {
  it('stands on the ground, in the middle of the belt, along it', () => {
    const { entity, valid } = aim(room(belt()), 'kit:part-drill', 1.23, 0.2)!;
    expect(valid).toBe(true);
    expect(entity.position[0]).toBeCloseTo(1.2, 3);
    expect(entity.position[2]).toBe(0);
    expect(foot(entity)).toBeCloseTo(0, 3);
    const along = aim(room(belt({ size: [0.6, 0.2, 8], mechanism: { type: 'conveyor', axis: 'z', speed: 0.6 } })), 'kit:part-drill', 0, -2)!.entity;
    expect([along.yaw, along.size]).toEqual([3, [1.1, 1.8, 0.9]]);
  });

  it('fits a belt that is higher or wider, and never goes past its end', () => {
    const high = aim(room(belt({ position: [0, 0.6, 0], size: [8, 0.2, 0.9] })), 'kit:laser-marker', 3.9)!.entity;
    expect(foot(high)).toBeCloseTo(0, 3);
    expect(high.size[1]).toBeCloseTo(1.6 * 1.4, 3);
    expect(high.size[2]).toBeCloseTo(1.5, 3);
    expect(high.position[0] + high.size[0] / 2).toBeCloseTo(4, 3);
    // Far over the ground, it keeps its height: its feet are at the level of the belt.
    const far = aim(room(belt({ position: [0, 2.4, 0] })), 'kit:laser-marker', 0)!.entity;
    expect(far.size[1]).toBeCloseTo(1.6, 3);
    expect(foot(far)).toBeCloseTo(2, 3);
  });

  it('aimed at a machine, takes the next free place where the belt goes, and says when there is none', () => {
    let now = room(belt({ size: [4, 0.2, 0.6] }));
    now = add(now, aim(now, 'kit:part-drill', -1.5)!.entity);
    const second = aim(now, 'kit:laser-marker', -1.5)!;
    expect(second.valid).toBe(true);
    expect(second.entity.position[0]).toBeGreaterThan(-0.6);
    now = add(now, second.entity);
    now = add(now, aim(now, 'kit:part-scale', -1.5)!.entity);
    // Something stands after the end of the belt: it cannot go on by itself.
    const full = aim(add(now, { id: 'mur', label: 'Mur', position: [2.6, 1, 0], size: [0.2, 2, 4], color: '#ffffff', solid: true, shape: 'box' } as Entity), 'kit:carton-packer', -1.5)!;
    expect(full.valid).toBe(false);
    expect(full.reason).toMatch(/allongez-le/);
    // Two ways of a belt: the next one comes on the other side.
    let back = room(belt({ mechanism: { type: 'conveyor', axis: 'x', speed: -0.6 } }));
    back = add(back, aim(back, 'kit:part-drill', 1)!.entity);
    expect(aim(back, 'kit:laser-marker', 1)!.entity.position[0]).toBeLessThan(0.2);
  });

  it('makes the belt longer when it has no place left, and moves the way out with its end', () => {
    for (const speed of [0.6, -0.6]) {
      let now = room(belt({ size: [3, 0.2, 0.6], mechanism: { type: 'conveyor', axis: 'x', speed } }));
      let chosen = 'tapis';
      const lay = (choice: string) => {
        const made = astride(now, createPiece(now, choice), { entity: now.entities.find(entity => entity.id === chosen)! }, 0.1)!;
        expect(made.valid, choice).toBe(true);
        const base = made.longer ? lengthened(now, made.on, made.longer) : now;
        if (typeof base === 'string') throw new Error(base);
        now = add(base, made.entity);
        return made;
      };
      chosen = lay('kit:part-chute').entity.id;
      lay('part-exit');
      for (const choice of ['kit:part-drill', 'kit:laser-marker', 'kit:part-labeller']) chosen = lay(choice).entity.id;
      const long = now.entities.find(entity => entity.id === 'tapis')!;
      expect(long.size[0]).toBeGreaterThan(4);
      // The other end has not moved.
      expect(long.position[0] - Math.sign(speed) * long.size[0] / 2).toBeCloseTo(-1.5 * Math.sign(speed), 2);
      expect(productionLines(now).flatMap(line => line.warnings)).toEqual([]);
      const world = new World(now);
      for (let k = 0; k < 60 * 60; k++) { world.step(0, 0, 1 / 60); expect(world.parts!.parts.some(part => part.state === 'floor')).toBe(false); }
    }
  });

  it('goes on with the last point of a belt laid by points', () => {
    const laid = withConveyorLine(room(), { id: 'convoyeur-1', points: [[0, 0.5, 0], [0, 0.5, 3], [2.4, 0.5, 3]], width: 0.6, speed: 0.6 } as ConveyorLine);
    if ('reason' in laid) throw new Error(laid.reason);
    const more = lengthened(laid.room, 'convoyeur-1-2', 1.5);
    if (typeof more === 'string') throw new Error(more);
    expect(more.conveyorLines![0]!.points.at(-1)).toEqual([3.9, 0.5, 3]);
    expect(lengthened(laid.room, 'convoyeur-1-1', 1.5)).toMatch(/outil Convoyeurs/);
  });

  it('turns a lift the way the belt goes', () => {
    const yaws = [['x', 0.6], ['x', -0.6], ['z', 0.6], ['z', -0.6]].map(([axis, speed]) =>
      aim(room(belt({ size: axis === 'x' ? [8, 0.2, 0.6] : [0.6, 0.2, 8], mechanism: { type: 'conveyor', axis, speed } })), 'kit:part-lift', 0)!.entity.yaw ?? 0);
    expect(yaws).toEqual([0, 2, 3, 1]);
  });

  it('leaves what is not of a line, and a machine aimed at the floor, to the usual rules', () => {
    expect(aim(room(belt()), 'block', 0)).toBeUndefined();
    expect(aim(room(belt()), 'kit:part-drill', 0, 3)).toBeUndefined();
  });

  it('with a belt or a machine chosen, needs no aim: from the start of the belt to its end', () => {
    let now = room(belt()), chosen = 'tapis';
    const at: number[] = [];
    for (const choice of ['kit:part-chute', 'kit:part-gate', 'kit:part-drill', 'kit:part-pusher', 'part-exit']) {
      const made = astride(now, createPiece(now, choice), { entity: now.entities.find(entity => entity.id === chosen)! }, 0.1)!;
      expect(made.valid, choice).toBe(true);
      now = add(now, made.entity);
      chosen = made.entity.id;
      at.push(made.entity.position[0]);
    }
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect([at[0], at.at(-1)]).toEqual([-3.65, 3.8]);
  });

  it('makes a line that works, one click after another', () => {
    let now = room(belt());
    for (const [choice, x] of [['kit:part-chute', -3.5], ['kit:part-drill', -2], ['kit:laser-marker', -2], ['kit:part-labeller', -2], ['kit:part-sensor', 2.5], ['part-exit', 3.8]] as const) {
      const made = aim(now, choice, x)!;
      expect(made.valid, `${choice} : ${made.reason ?? ''}`).toBe(true);
      now = add(now, made.entity);
    }
    const [line] = productionLines(now);
    expect(line!.warnings).toEqual([]);
    const world = new World(now);
    const sensor = now.entities.find(entity => entity.model === 'part-sensor')!.id;
    let seen = 0;
    for (let k = 0; k < 60 * 40; k++) { world.step(0, 0, 1 / 60); if (world.active(sensor)) seen++; }
    expect(seen).toBeGreaterThan(10);
  });
});
