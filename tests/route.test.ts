import { beforeAll, describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { createFormPiece, withFormChange } from '../src/content/forms';
import { routeClip, routeLeg, routeLength } from '../src/content/route-clips';
import { familiesOf, registerFamily } from '../src/runtime/families';
import { AnimationEngine } from '../src/runtime/animation/engine';
import { World } from '../src/runtime/world';
import type { Entity } from '../src/content/room';

beforeAll(() => registerFamily('animation', AnimationEngine));

const shell = () => createClosedRoom('p', 'P', { width: 8, depth: 8, height: 2.6 });
const deck = (route: Entity['route'], x = 0, z = 0): Entity => {
  let entity = createFormPiece({ entities: [] }, 'platform', x, z);
  entity = withFormChange(entity, { param: ['h', 0.12] });
  return { ...entity, id: 'mobile', route } as Entity;
};
const room = (entities: Entity[], spawn: [number, number, number] = [0, 0.12, 0]) =>
  roomSchema.parse({ ...shell(), spawn, entities: [...shell().entities, ...entities] });
const run = (world: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * 30); i++) world.step(0, 0, 1 / 30); };
const at = (world: World) => world.position(world.room.entities.find(entity => entity.id === 'mobile')!);

describe('plateforme mobile à plusieurs points (lot P-2)', () => {
  it('le clip passe par les points à la vitesse donnée, attend aux bouts', () => {
    const route = { points: [[1, 0, 0], [1, 0, 1]] as [number, number, number][], mode: 'cycle' as const, speed: 0.5, dwell: 1 };
    expect(routeLength(route)).toBeCloseTo(2);
    const clip = routeClip('mobile', route);
    expect(clip.loop).toBe('ping-pong');
    expect(clip.autoplay).toBe(true);
    expect(clip.duration).toBeCloseTo(5);
    const keys = clip.tracks[0]!.type === 'keys' ? clip.tracks[0]!.keys : [];
    expect(keys.map(key => key.t)).toEqual([0, 0.5, 2.5, 4.5, 5]);
    expect(routeLength({ ...route, closed: true })).toBeCloseTo(2 + Math.SQRT2);
    expect(routeClip('mobile', { ...route, mode: 'signal', on: 'x' }).loop).toBe('none');
  });

  it('le schéma refuse un trajet sur un mécanisme, sans commande, ou en boucle commandée', () => {
    const ok = deck({ points: [[1, 0, 0]], mode: 'cycle', speed: 0.6, dwell: 1.5 });
    expect(() => room([ok])).not.toThrow();
    expect(() => room([deck({ points: [[1, 0, 0]], mode: 'signal', speed: 0.6, dwell: 1.5 })])).toThrow(/commande/);
    expect(() => room([deck({ points: [[1, 0, 0]], mode: 'auto', speed: 0.6, dwell: 1.5, closed: true })])).toThrow(/boucle/);
    expect(() => room([deck({ points: [[0.01, 0, 0]], mode: 'cycle', speed: 0.6, dwell: 1.5 })])).toThrow(/court/);
    expect(familiesOf(room([ok]))).toContain('animation');
  });

  it('va-et-vient seul : passe par chaque point, porte R-01 sur le côté et en hauteur', () => {
    const world = new World(room([deck({ points: [[1.5, 0, 0], [1.5, 0.3, 1.5]], mode: 'cycle', speed: 0.6, dwell: 0.5 })], [0, 0.12, 0]));
    run(world, 0.2);
    expect(world.player[1]).toBeCloseTo(0.12, 2);
    run(world, 2.6);
    expect(at(world)[0]).toBeCloseTo(1.5, 1);
    expect(world.player[0]).toBeGreaterThan(1.3);
    run(world, 2.5);
    const [x, y, z] = at(world);
    expect(x).toBeCloseTo(1.5, 1);
    expect(z).toBeGreaterThan(1.3);
    expect(y).toBeGreaterThan(0.3);
    expect(world.player[2]).toBeGreaterThan(1.2);
    expect(world.player[1]).toBeGreaterThan(0.35);
    // Then back to its place.
    run(world, 5.9);
    expect(Math.abs(at(world)[0])).toBeLessThan(0.1);
  });

  it('sur signal : va au dernier point tant que le levier est en marche, revient sinon', () => {
    const lever = { id: 'levier', label: 'Interrupteur', position: [-2, 0.05, -2], size: [0.2, 0.1, 0.2], color: '#888888', solid: false, mechanism: { type: 'switch', initial: false } } as unknown as Entity;
    const world = new World(room([lever, deck({ points: [[2, 0, 0]], mode: 'signal', on: 'levier', speed: 1, dwell: 1 })], [-2, 0, -1.7]));
    run(world, 2);
    expect(at(world)[0]).toBeCloseTo(0, 3);
    expect(world.interact('levier')).toBe(true);
    run(world, 3);
    expect(at(world)[0]).toBeCloseTo(2, 2);
    world.interact('levier');
    run(world, 3);
    expect(at(world)[0]).toBeCloseTo(0, 2);
  });

  it('quand R-01 monte dessus : part, attend au bout puis revient quand il est descendu', () => {
    const world = new World(room([deck({ points: [[2, 0, 0]], mode: 'auto', speed: 1, dwell: 1 })], [-2.5, 0, 0]));
    run(world, 1);
    expect(at(world)[0]).toBeCloseTo(0, 3);
    const riding = new World(room([deck({ points: [[2, 0, 0]], mode: 'auto', speed: 1, dwell: 3 })], [0, 0.12, 0]));
    run(riding, 3);
    expect(riding.player[0]).toBeCloseTo(2, 1);
    expect(at(riding)[0]).toBeCloseTo(2, 2);
    // Drives off the far end, onto the floor.
    for (let i = 0; i < 40; i++) riding.step(1, 0, 1 / 30);
    expect(riding.player[1]).toBeCloseTo(0, 2);
    run(riding, 0.5);
    expect(at(riding)[0]).toBeCloseTo(2, 2);
    run(riding, 5);
    expect(at(riding)[0]).toBeCloseTo(0, 2);
  });

  it('un instantané pris pendant l’attente reprend à l’identique', () => {
    const riding = new World(room([deck({ points: [[2, 0, 0], [2, 0.2, 1]], mode: 'auto', speed: 1, dwell: 2 })], [0, 0.12, 0]));
    run(riding, 4);
    for (let i = 0; i < 40; i++) riding.step(1, 0, 1 / 30);
    run(riding, 0.5);
    const saved = JSON.parse(JSON.stringify(riding.snapshot()));
    expect(saved.routeWaits?.mobile).toBeGreaterThan(0);
    const resumed = World.restore(riding.room, saved)!;
    expect(resumed).toBeDefined();
    run(riding, 3);
    run(resumed, 3);
    expect(resumed.snapshot()).toEqual(riding.snapshot());
    expect(at(resumed)[0]).toBeLessThan(2);
  });

  it('vitesse vers chaque point et attente à chaque point (P-2b, réponse 210)', () => {
    const route = {
      points: [[1, 0, 0], [3, 0, 0]] as [number, number, number][], mode: 'cycle' as const, speed: 0.5, dwell: 1,
      legs: [{ speed: 1, wait: 2 }, { wait: 4 }],
    };
    const clip = routeClip('mobile', route);
    const keys = clip.tracks[0]!.type === 'keys' ? clip.tracks[0]!.keys : [];
    // Half the dwell at its place, 1 m at 1 m/s, 2 s there, 2 m at 0.5 m/s, half of 4 s at the end.
    expect(keys.map(key => key.t)).toEqual([0, 0.5, 1.5, 3.5, 7.5, 9.5]);
    expect(routeLeg(route, 0)).toEqual({ speed: 1, wait: 2 });
    expect(routeLeg({ ...route, legs: undefined }, 0)).toEqual({ speed: 0.5, wait: 0 });
    expect(routeLeg({ ...route, legs: undefined }, 1)).toEqual({ speed: 0.5, wait: 1 });
    // Commanded: the points on the way hold, not the ends.
    const signal = routeClip('mobile', { ...route, mode: 'signal', on: 'x' });
    const commanded = signal.tracks[0]!.type === 'keys' ? signal.tracks[0]!.keys : [];
    expect(commanded.map(key => key.t)).toEqual([0, 1, 3, 7]);
    expect(() => room([deck({ ...route, legs: [{}, {}, {}] })])).toThrow(/par point/);
    expect(() => room([deck(route)])).not.toThrow();
  });

  it('ce qui est posé dessus voyage avec elle : décor solide, objet à ramasser (P-2b, réponse 211)', () => {
    const route = { points: [[2, 0, 0]] as [number, number, number][], mode: 'cycle' as const, speed: 1, dwell: 0.5 };
    const box = { id: 'carton', label: 'Carton', position: [0, 0.27, 0.2], size: [0.3, 0.3, 0.3], color: '#aa8844', solid: true, parent: 'mobile' } as unknown as Entity;
    const key = { id: 'cle', label: 'Clé', position: [0.2, 0.15, -0.2], size: [0.1, 0.05, 0.1], color: '#ffcc00', solid: false, parent: 'mobile', mechanism: { type: 'item' } } as unknown as Entity;
    const world = new World(room([deck(route), box, key], [-3, 0, -3]));
    const of = (id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);
    run(world, 0.25 + 2);
    expect(at(world)[0]).toBeCloseTo(2, 2);
    expect(of('carton')[0]).toBeCloseTo(2, 2);
    expect(of('cle')[0]).toBeCloseTo(2.2, 2);
    expect(of('cle')[1]).toBeCloseTo(0.15, 3);
  });
});

