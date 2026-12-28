// docs/208, lot BOITES-2 : les boîtes dessinées d'un objet que R-01 pousse, traîne ou porte à deux bras.
import { describe, expect, it } from 'vitest';
import { drawRefusal, withDrawnBoxes, type V3 } from '../src/content/drawn-boxes';
import { withHandling } from '../src/content/handling';
import { createClosedRoom } from '../src/content/room-builder';
import type { Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import type { RobotModeId } from '../src/content/robot-modes';
import { ROBOT_MODES } from '../src/runtime/robot-body';
import { World } from '../src/runtime/world';
import type { WorldSnapshot } from '../src/runtime/world-snapshot';

const TICK = 1 / 30;
const LEG = 0.06, WIDE = 1.2, DEEP = 0.8, HIGH = 0.75, TOP = 0.7;
const corner = (x: number, z: number) => ({ min: [x, 0, z] as V3, max: [x + LEG, TOP, z + LEG] as V3 });
/** A table on four legs: a top 5 cm thick, 70 cm above the floor. */
const boxes = [
  { min: [0, TOP, 0] as V3, max: [WIDE, HIGH, DEEP] as V3 },
  corner(0, 0), corner(WIDE - LEG, 0), corner(0, DEEP - LEG), corner(WIDE - LEG, DEEP - LEG),
];
const block = { type: 'push-block', weight: 5 } as Entity['mechanism'];
const plain = (at: V3 = [0, HIGH / 2, -1], extra: Partial<Entity> = {}): Entity => ({
  id: 'table', label: 'Table', position: at, size: [WIDE, HIGH, DEEP], color: '#996633', solid: true, model: 'block', mechanism: block, ...extra });
const table = (at?: V3, extra?: Partial<Entity>) => withDrawnBoxes(plain(at, extra), boxes);
const crate = (id: string, position: V3, size: V3 = [0.3, 0.3, 0.3], extra: Partial<Entity> = {}): Entity =>
  ({ id, label: id, position, size, color: '#996633', solid: true, mechanism: block, ...extra }) as Entity;

function start(entities: readonly Entity[], mode: RobotModeId = 'compact', extra: object = {}) {
  const shell = createClosedRoom('tables', 'Tables', { width: 8, depth: 8, height: 3 });
  const world = new World(roomSchema.parse({ ...shell, spawn: [0, 0, 0.5], entities: [...shell.entities, ...entities], ...extra }));
  world.body.mode = mode;
  world.body.head = ROBOT_MODES[mode].neck.rest;
  return world;
}
const of = (world: World, id = 'table') => world.room.entities.find(entity => entity.id === id)!;
const at = (world: World, id = 'table') => world.position(of(world, id));
const drive = (world: World, seconds: number, throttle = 1, steering = 0) => {
  for (let tick = 0; tick < Math.round(seconds / TICK); tick++) world.drive(throttle, steering, TICK, false);
};

describe('BOITES-2 : boîtes dessinées d’un objet que R-01 bouge', () => {
  it('le niveau l’accepte, le dessin est offert ; un petit objet porté le refuse', () => {
    expect(drawRefusal(plain())).toBeUndefined();
    expect(drawRefusal({ ...plain(), grippable: true })).toBeUndefined();
    expect(drawRefusal({ ...plain(), solid: false, mechanism: undefined, grippable: true })).toMatch(/petit objet porté/);
    expect(drawRefusal({ ...plain(), mechanism: { type: 'button' } as unknown as Entity['mechanism'] })).toBeDefined();
    const parts = start([table()]).bodies.filter(body => body.id === 'table');
    expect(parts).toHaveLength(5);
  });

  it('compact, R-01 passe sous la table sans la bouger ; en boîte entière, il la pousse', () => {
    const under = start([table()]);
    drive(under, 2.5);
    expect(under.player[2]).toBeLessThan(-1.6);
    expect(at(under)).toEqual([0, HIGH / 2, -1]);
    const whole = start([plain()]);
    drive(whole, 2.5);
    expect(at(whole)[2]).toBeLessThan(-1.2);
  });

  it('tête levée, il heurte le plateau et pousse la table', () => {
    const world = start([table()], 'humanoid');
    drive(world, 2);
    expect(at(world)[2]).toBeLessThan(-1.1);
    expect(world.player[2] - 0.2).toBeGreaterThan(at(world)[2] + DEEP / 2 - 0.02);
  });

  it('contre un pied, il pousse : la table avance et tourne, sans être traversée', () => {
    const world = start([table()]);
    world.player.splice(0, 3, WIDE / 2 - 0.1, 0, 0);
    drive(world, 1.5);
    expect(at(world)[2]).toBeLessThan(-1.02);
    expect(Math.abs(world.blockAngle(of(world)))).toBeGreaterThan(0.02);
    // Kept with its turn: saved, then read again, its legs are at the same places.
    const legs = (from: World) => from.bodies.filter(body => body.id === 'table').map(body => from.position(body));
    const before = legs(world), copy = World.restore(world.room, JSON.parse(JSON.stringify(world.snapshot())) as WorldSnapshot)!;
    legs(copy).forEach((leg, index) => leg.forEach((value, axis) => expect(value).toBeCloseTo(before[index]![axis]!, 6)));
  });

  it('la table passe par-dessus une caisse basse, et un pied s’y arrête', () => {
    const low = (x: number) => ({ ...crate('bas', [x, 0.2, -1.7], [0.3, 0.4, 0.2]), mechanism: undefined }) as Entity;
    const over = start([table(), low(0)], 'humanoid');
    drive(over, 3);
    expect(at(over)[2]).toBeLessThan(-1.6);
    const caught = start([table(), low(WIDE / 2 - 0.1), { ...low(-WIDE / 2 + 0.1), id: 'bas-2' }], 'humanoid');
    drive(caught, 3);
    expect(at(caught)[2]).toBeGreaterThan(-1.6 + DEEP / 2 - 0.05);
  });

  it('une caisse posée dessus reste sur le plateau et part avec ; dessous, elle reste au sol', () => {
    const world = start([table(), crate('dessus', [0.2, HIGH + 0.15, -1]), crate('dessous', [0.1, 0.15, -1])], 'humanoid');
    drive(world, 1);
    const moved = at(world)[2] + 1;
    expect(moved).toBeLessThan(-0.02);
    expect(at(world, 'dessus')[1]).toBeCloseTo(HIGH + 0.15, 4);
    expect(at(world, 'dessus')[2] + 1).toBeCloseTo(moved, 4);
    expect(at(world, 'dessous')).toEqual([0.1, 0.15, -1]);
  });

  it('une caisse se pousse sous la table', () => {
    const world = start([table([0, HIGH / 2, -1.5]), crate('caisse', [0, 0.15, -0.3])]);
    drive(world, 3);
    expect(at(world, 'caisse')[2]).toBeLessThan(-1.2);
    expect(at(world)).toEqual([0, HIGH / 2, -1.5]);
  });

  it('la lumière et la vue passent entre les pieds', () => {
    const between = (entity: Entity) => {
      const world = start([entity]);
      return world.bodies.filter(body => body.id === 'table').some(body => {
        const [x, y] = world.position(body);
        return Math.abs(x) < body.size[0] / 2 && Math.abs(y - 0.3) < body.size[1] / 2;
      });
    };
    expect(between(plain())).toBe(true);
    expect(between(table())).toBe(false);
  });

  it('le dessin reste quand on rend l’objet fixe, puis poussé de nouveau', () => {
    const drawn = table(undefined, { grippable: undefined });
    const fixed = withHandling(drawn, 'fixed');
    expect(fixed.colliders).toEqual(drawn.colliders);
    expect(fixed.mesh?.lod).toBe('drawn');
    const again = withHandling(fixed, 'push');
    expect(again.colliders).toEqual(drawn.colliders);
    expect(again.mechanism?.type).toBe('push-block');
  });

  it('prise à deux bras puis reposée, la table garde ses boîtes et R-01 repasse dessous', () => {
    const size: V3 = [0.56, 0.6, 0.5];
    const small = withDrawnBoxes({ ...plain([0, 0.3, -0.55]), size, mechanism: undefined }, [{ min: [0, 0.5, 0], max: size }, { min: [0, 0, 0], max: [0.04, 0.5, 0.5] }, { min: [0.52, 0, 0], max: [0.56, 0.5, 0.5] }]);
    const world = start([withHandling(small, 'carry')], 'humanoid');
    world.player.splice(0, 3, 0, 0, 0);
    world.apply({ type: 'arms' });
    drive(world, 1, 0);
    expect(world.apply({ type: 'grip' })).toBe('picked');
    drive(world, 1.5, 0);
    expect(at(world)[1]).toBeGreaterThan(0.32);
    drive(world, 1, -1);
    expect(world.apply({ type: 'grip' })).toBe('placed');
    drive(world, 2, 0);
    const [x, y, z] = at(world);
    expect(y).toBeCloseTo(0.3, 2);
    // Its legs stop R-01, not the space between them.
    const legs = world.bodies.filter(body => body.id === 'table' && body.size[1] > 0.4).map(body => world.position(body));
    expect(legs).toHaveLength(2);
    expect(Math.hypot(legs[0]![0] - legs[1]![0], legs[0]![2] - legs[1]![2])).toBeCloseTo(0.52, 3);
    legs.forEach(leg => expect(Math.hypot(leg[0] - x, leg[2] - z)).toBeCloseTo(0.26, 3));
  });

  it('sous la table, R-01 ne se relève pas dans le plateau', () => {
    const world = start([table()]);
    world.player.splice(0, 3, 0, 0, -1);
    world.apply({ type: 'mode', mode: 'humanoid' });
    drive(world, 1, 0);
    expect(world.body.mode).not.toBe('humanoid');
    expect(at(world)).toEqual([0, HIGH / 2, -1]);
  });
});
