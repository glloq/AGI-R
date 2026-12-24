import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { CABINET_SLOTS, hasInside, insideOf, withCabinet, withInside, withoutInside, withoutSlot, withSlot } from '../src/content/cabinet-inside';
import { behindDoors } from '../src/content/cabinet-doors';
import { swingGeometry } from '../src/content/door-swing';
import { supplied } from '../src/content/fitting-supply';
import { withFault } from '../src/content/line-fault';
import { usineRoom } from '../src/content/maps/usine';
import type { Entity, Room } from '../src/content/room';
import { rotateEntity } from '../src/content/room-edit';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { act, beside } from './hands-kit';

const version = usineRoom().schemaVersion;
const FRONT: Record<number, [number, number]> = { 0: [0, 1], 1: [1, 0], 2: [0, -1], 3: [-1, 0] };
const room = (yaw = 0): Room => roomSchema.parse({
  schemaVersion: version, id: 'essai', title: 'Essai', spawn: [0, 0, 6],
  entities: [
    { id: 'sol', label: 'Sol', position: [0, -0.05, 0], size: [20, 0.1, 20], color: '#888888', solid: true },
    { id: 'tapis', label: 'Tapis', position: [0, 0.45, 0], size: yaw % 2 ? [0.6, 0.1, 8] : [8, 0.1, 0.6], color: '#444444', solid: true, mechanism: { type: 'conveyor', axis: yaw % 2 ? 'z' : 'x', speed: 0.6 } },
    { id: 'four', label: 'Four', model: 'heat-tunnel', position: [0, 0.8, 0], size: yaw % 2 ? [1, 1.6, 2] : [2, 1.6, 1], ...(yaw ? { yaw } : {}), color: '#d0702f', solid: true, mechanism: { type: 'part-station', seconds: 2, passage: 'through' } },
  ], links: [],
});
const ok = (made: Room | string): Room => { if (typeof made === 'string') throw new Error(made); expect(roomSchema.safeParse(made).success).toBe(true); return made; };
const get = (from: Room, id: string) => from.entities.find(entity => entity.id === id)!;
const opened = (yaw = 0, side: 'front' | 'back' = 'front') => ok(withInside(ok(withCabinet(room(yaw), 'four', true, side)), 'four'));
const held = (from: Room) => insideOf(from, get(from, 'four'));
/** R-01 in front of an object, `out` metres away: before the latch, it has the whole cabinet in reach, clear of the open leaf. */
function stand(world: World, id: string, [x, z]: [number, number], out: number) {
  const { position } = world.room.entities.find(entity => entity.id === id)!;
  world.player.splice(0, 3, position[0] + x * out, 0, position[2] + z * out);
  for (let frame = 0; frame < 30; frame++) world.drive(0, 0, 1 / 30);
}

describe('the inside of a machine’s cabinet (USINE-3)', () => {
  it.each([[0, 'front'], [1, 'front'], [2, 'front'], [3, 'front'], [0, 'back'], [1, 'back']] as const)('opens for R-01, which cuts the machine and starts it again: turned %i, %s', (yaw, side) => {
    const laid = opened(yaw, side);
    const { door, latch, main } = held(laid);
    const way = FRONT[(yaw + (side === 'back' ? 2 : 0)) % 4]!;
    const world = new World(laid);
    // A cabinet is at a man's height: standing.
    world.body.mode = 'humanoid';
    stand(world, latch!, way, 0.3);
    const reach = () => world.interactables().map(entity => entity.id);
    expect(reach()).toContain(latch);
    expect(reach()).not.toContain(main);
    expect(act(world, { type: 'interact', entity: latch! })).toBe(true);
    expect(world.active(door!)).toBe(true);
    expect(beside(world, main!, reach)).toContain(main);
    expect(world.active(main!)).toBe(true);
    const command = laid.links.find(link => link.to === 'four' && link.input === 'in')!.from;
    expect(command).toBe(main);
    expect(act(world, { type: 'interact', entity: main! })).toBe(true);
    expect(world.active(main!)).toBe(false);
    // The leaf stands clear of the machine, on the left of who looks at it.
    const leaf = get(laid, door!);
    const { open } = swingGeometry(leaf.position, leaf.size, (leaf.mechanism as { swing: Parameters<typeof swingGeometry>[2] }).swing);
    const [dx, dz] = [open[0] - leaf.position[0], open[2] - leaf.position[2]];
    expect(dx * way[0] + dz * way[1]).toBeGreaterThan(0.1);
    expect(dx * way[1] - dz * way[0]).toBeLessThan(-0.1);
  });

  it('holds the machine until its fuse is back, and gives it back', () => {
    const laid = ok(withSlot(opened(), 'four', 'fuse'));
    const { latch, fuse, main } = held(laid);
    const item = (get(laid, fuse!).mechanism as { item: string }).item;
    expect([supplied(laid, 'four', main!), supplied(laid, 'four', fuse!)]).toEqual([true, true]);
    const world = new World(laid);
    stand(world, item, FRONT[0]!, 0.3);
    expect(act(world, { type: 'interact', entity: item })).toBe(true);
    stand(world, latch!, FRONT[0]!, 0.3);
    act(world, { type: 'interact', entity: latch! });
    for (let frame = 0; frame < 30; frame++) world.drive(0, 0, 1 / 30);
    expect(world.active(fuse!)).toBe(false);
    expect(act(world, { type: 'interact', entity: fuse! })).toBe(true);
    expect(world.active(fuse!)).toBe(true);
    const without = ok(withoutSlot(laid, 'four', 'fuse'));
    expect(without.entities.some(entity => entity.id === item)).toBe(false);
    expect(supplied(without, 'four', main!)).toBe(true);
  });

  it('takes the button of the breakdown in, and puts it back on the front', () => {
    expect(withSlot(opened(), 'four', 'reset')).toContain('Panne à réparer');
    const plain = room();
    const made = withFault(plain, 'four');
    if (typeof made === 'string') throw new Error(made);
    const before = get(made.room, made.button);
    const laid = ok(withSlot(ok(withInside(ok(withCabinet(made.room, 'four', true, 'front')), 'four')), 'four', 'reset'));
    expect(held(laid).reset).toBe(made.button);
    expect(behindDoors(laid.entities).get(made.button)).toBe(held(laid).door);
    const closed = ok(withoutInside(laid, 'four'));
    expect(get(closed, made.button).position).toEqual(before.position);
    expect(get(closed, made.button).size).toEqual(before.size);
  });

  it('goes behind the machine with all it holds, and leaves nothing once taken off', () => {
    let full = opened();
    for (const slot of ['fuse', 'spare'] as const) full = ok(withSlot(full, 'four', slot));
    expect(Object.keys(held(full)).sort()).toEqual(['door', 'fuse', 'latch', 'main', 'spare']);
    const moved = ok(withCabinet(full, 'four', true, 'back'));
    expect(held(moved)).toEqual(held(full));
    for (const id of Object.values(held(moved))) expect(get(moved, id).position[2]).toBeLessThan(-0.45);
    expect([...behindDoors(moved.entities).keys()].sort()).toEqual([held(moved).main, held(moved).fuse, held(moved).spare].sort());
    const off = ok(withCabinet(moved, 'four', false));
    expect(off.entities.map(entity => entity.id).sort()).toEqual(room().entities.map(entity => entity.id).sort());
    expect(off.links).toEqual([]);
    expect(get(off, 'four').fittings).toBeUndefined();
  });

  it('turns with its machine: each thing is where a cabinet laid on the turned machine has it', () => {
    const laid = opened();
    const turned = laid.entities.map(entity => {
      const next = rotateEntity(entity, 1);
      const [x, y, z] = entity.position;
      return { ...next, position: [z, y, -x] } as Entity;
    });
    const wanted = opened(1);
    const { door } = held(wanted);
    const leaf = turned.find(entity => entity.id === door)!;
    expect((leaf.mechanism as { swing: object }).swing).toEqual((get(wanted, door!).mechanism as { swing: object }).swing);
    leaf.position.forEach((value, axis) => expect(value).toBeCloseTo(get(wanted, door!).position[axis]!, 3));
  });

  it('is refused where a door has no place', () => {
    expect(withInside(room(), 'four')).toContain('Armoire électrique');
    const small = withCabinet({ ...room(), entities: room().entities.map(entity => (entity.id === 'four' ? { ...entity, size: [0.6, 0.6, 0.6] as [number, number, number] } : entity)) }, 'four', true);
    expect(withInside(small as Room, 'four')).toContain('trop petite');
    expect(hasInside(get(room(), 'four'))).toBe(false);
    expect(CABINET_SLOTS).toHaveLength(4);
  });
});
