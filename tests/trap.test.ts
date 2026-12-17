import { beforeAll, describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { createFormPiece, withFormChange } from '../src/content/forms';
import { TRAP_AWAY, TRAP_DEPTH, TRAP_DROP, TRAP_SHAKE, trapClip } from '../src/content/route-clips';
import { familiesOf, registerFamily } from '../src/runtime/families';
import { AnimationEngine } from '../src/runtime/animation/engine';
import { World } from '../src/runtime/world';
import { ROBOT_MODES } from '../src/runtime/robot-body';
import type { Entity, Room } from '../src/content/room';

beforeAll(() => registerFamily('animation', AnimationEngine));

const shell = () => createClosedRoom('t', 'T', { width: 8, depth: 8, height: 2.6 });
const deck = (trap: Entity['trap'], x = 0, z = 0): Entity => {
  let entity = createFormPiece({ entities: [] }, 'platform', x, z);
  entity = withFormChange(entity, { param: ['h', 0.12] });
  return { ...entity, id: 'piege', trap } as Entity;
};
/** A hole into the dark on the floor, from x −0.6 to 2.4, z −1.5 to 1.5. */
const pit = { id: 'trou', label: 'Trou noir', position: [0.9, 0.05, 0], size: [3, 0.1, 3], color: '#000000', solid: false, mechanism: { type: 'zone', pit: true } } as unknown as Entity;
const room = (entities: Entity[], spawn: [number, number, number] = [-1.5, 0, 0], settings?: Room['settings']) =>
  roomSchema.parse({ ...shell(), spawn, ...(settings ? { settings } : {}), entities: [...shell().entities, ...entities] });
const run = (world: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * 30); i++) world.step(0, 0, 1 / 30); };
const at = (world: World) => world.position(world.room.entities.find(entity => entity.id === 'piege')!);
const put = (world: World, x: number, y: number, z: number) => { world.player[0] = x; world.player[1] = y; world.player[2] = z; };

describe('pièges (lot P-3)', () => {
  it('le clip tremble puis tombe et se cache', () => {
    const clip = trapClip('piege');
    expect(clip.duration).toBeCloseTo(TRAP_SHAKE + TRAP_DROP);
    expect(clip.autoplay).toBe(false);
    const keys = clip.tracks[0]!.type === 'keys' ? clip.tracks[0]!.keys : [];
    expect(keys.at(-1)!.v).toEqual([0, -TRAP_AWAY, 0]);
    expect(keys.at(-2)!.v).toEqual([0, -TRAP_DEPTH, 0]);
    expect((clip.tracks[1] as { property?: string }).property).toBe('visible');
  });

  it('le schéma refuse un piège mobile, ou sur signal sans commande', () => {
    const ok = deck({ kind: 'collapse', after: 1, back: 4 });
    expect(() => room([ok, pit])).not.toThrow();
    expect(familiesOf(room([ok]))).toContain('animation');
    expect(() => room([deck({ kind: 'signal', after: 1, back: 4 })])).toThrow(/commande/);
    expect(() => room([{ ...ok, route: { points: [[1, 0, 0]], mode: 'cycle', speed: 0.6, dwell: 1 } } as Entity])).toThrow(/mobile/);
    expect(() => room([{ ...pit, solid: true } as Entity])).toThrow();
    expect(room([ok], [-1.5, 0, 0], { fall: 'disconnect' }).settings?.fall).toBe('disconnect');
  });

  it('s’effondre sous R-01, qui tombe dans le trou et repart du dernier endroit sûr ; le plancher revient seul', () => {
    const world = new World(room([deck({ kind: 'collapse', after: 1, back: 2 }), pit]));
    run(world, 1.2);
    put(world, 0, 0.12, 0);
    run(world, 0.9);
    expect(at(world)[1]).toBeCloseTo(0.06, 2);
    expect(world.falls).toBe(0);
    // 1 s on it, then it shakes 0,4 s and falls 0,45 s: R-01 falls into the pit (0,8 s seen
    // falling, lot PF-2), back where it stood.
    run(world, 2);
    expect(world.falls).toBe(1);
    expect(world.player[0]).toBeCloseTo(-1.5, 1);
    expect(world.player[1]).toBeCloseTo(0, 3);
    expect(at(world)[1]).toBeLessThan(-2);
    // Back by itself 2 s after it fell.
    run(world, 3);
    expect(at(world)[1]).toBeCloseTo(0.06, 2);
    // Driving off before it falls: it still falls, R-01 is safe on the floor.
    put(world, 0, 0.12, 0);
    run(world, 0.5);
    put(world, -1.5, 0, 0);
    run(world, 2);
    expect(at(world)[1]).toBeCloseTo(0.06, 2);
  });

  it('point de reprise posé : la chute y ramène R-01 une fois qu’il l’a traversé, et la sauvegarde le garde (P-3b)', () => {
    const point = { id: 'reprise', label: 'Point de reprise', position: [-2.5, 0.25, 2], size: [0.8, 0.5, 0.8], color: '#35c9b0', solid: false, mechanism: { type: 'zone', checkpoint: true } } as unknown as Entity;
    const world = new World(room([pit, point]));
    run(world, 1.2);
    // Not yet through it: the last safe place.
    put(world, 1, 0, 1);
    run(world, 0.9);
    expect(world.falls).toBe(1);
    expect(world.player[0]).toBeCloseTo(-1.5, 1);
    put(world, -2.4, 0, 2.1);
    run(world, 0.2);
    put(world, -1.5, 0, 0);
    run(world, 1.2);
    const saved = JSON.parse(JSON.stringify(world.snapshot()));
    expect(saved.checkpoint.position).toEqual([-2.5, 0, 2]);
    expect(World.restore(world.room, saved)!.snapshot()).toEqual(world.snapshot());
    put(world, 1, 0, 1);
    run(world, 0.9);
    expect(world.falls).toBe(2);
    expect(world.player[0]).toBeCloseTo(-2.5, 3);
    expect(world.player[2]).toBeCloseTo(2, 3);
  });

  it('apparaît sur signal : cachée sous le sol au départ, monte quand l’interrupteur est en marche (P-3b)', () => {
    const lever = { id: 'levier', label: 'Interrupteur', position: [-2, 0.05, -2], size: [0.2, 0.1, 0.2], color: '#888888', solid: false, mechanism: { type: 'switch', initial: false } } as unknown as Entity;
    const world = new World(room([lever, deck({ kind: 'appear', after: 1, back: 4, on: 'levier' }, 2, 2)], [-2, 0, -1.7]));
    run(world, 1);
    expect(at(world)[1]).toBeLessThan(-2);
    expect(world.interact('levier')).toBe(true);
    run(world, 1);
    expect(at(world)[1]).toBeCloseTo(0.06, 2);
    world.interact('levier');
    run(world, 1);
    expect(at(world)[1]).toBeLessThan(-2);
    const first = trapClip('x', 'appear').tracks[0]!;
    expect(first.type === 'keys' ? first.keys[0]!.v : undefined).toEqual([0, -TRAP_AWAY, 0]);
  });

  it('vraie chute (lot PF-2) : R-01 s’enfonce sous le plan noir, caméra fixe, puis repart ; réglable', () => {
    const world = new World(room([pit]));
    run(world, 1.2);
    put(world, 1, 0, 1);
    run(world, 0.1);
    // Falling: under the floor, no reprise yet, the hole kept where it went in; it answers nothing.
    expect(world.sinking?.at).toEqual([1, 0, 1]);
    expect(world.falls).toBe(0);
    run(world, 0.4);
    expect(world.player[1]).toBeLessThan(-0.38);
    expect(world.player[1]).toBeGreaterThan(-0.5);
    world.step(1, 0, 1 / 30);
    expect(world.player[0]).toBeCloseTo(1, 6);
    run(world, 0.35);
    expect(world.sinking).toBeUndefined();
    expect(world.falls).toBe(1);
    expect(world.player[1]).toBeCloseTo(0, 3);
    // 0 s: back at once, as before; 2 s: still falling after 1,5 s.
    const quick = new World(room([pit], [-1.5, 0, 0], { fallHold: 0 }));
    run(quick, 1.2);
    put(quick, 1, 0, 1);
    run(quick, 0.1);
    expect(quick.falls).toBe(1);
    const slow = new World(room([pit], [-1.5, 0, 0], { fallHold: 2 }));
    run(slow, 1.2);
    put(slow, 1, 0, 1);
    run(slow, 1.5);
    expect(slow.falls).toBe(0);
    run(slow, 0.6);
    expect(slow.falls).toBe(1);
    // A pit with its own time (answer 728) wins over the level's.
    const ownPit = { ...pit, mechanism: { ...(pit.mechanism as object), hold: 0 } } as Entity;
    const own = new World(room([ownPit], [-1.5, 0, 0], { fallHold: 2 }));
    run(own, 1.2);
    put(own, 1, 0, 1);
    run(own, 0.1);
    expect(own.falls).toBe(1);
  });

  it('chute en mode « déconnexion » : R-01 repart du départ du niveau', () => {
    const world = new World(room([pit], [-1.5, 0, 0], { fall: 'disconnect' }));
    run(world, 1.2);
    put(world, 1, 0, 1);
    run(world, 0.9);
    expect(world.disconnections).toBe(1);
    expect(world.falls).toBe(0);
    expect(world.player[0]).toBeCloseTo(-1.5, 3);
  });

  it('déconnexion au contact de la chenille ; la tête se replie en tombant (PLATEFORMES-1)', () => {
    const world = new World(room([pit], [-1.5, 0, 0], { fall: 'disconnect' }));
    run(world, 1.2);
    // The middle 12 cm out of the hole, a track over its edge (x −0.6).
    put(world, -0.72, 0, 0);
    run(world, 0.1);
    expect(world.body.head).toBe(ROBOT_MODES[world.body.mode].neck.min);
    run(world, 0.9);
    expect(world.disconnections).toBe(1);
    // Without the rule « déconnexion », the same place is safe.
    const plain = new World(room([pit]));
    run(plain, 1.2);
    put(plain, -0.72, 0, 0);
    run(plain, 1);
    expect(plain.falls).toBe(0);
  });

  it('sur signal : disparaît tant que l’interrupteur est en marche, revient sinon ; la sauvegarde garde l’état', () => {
    const lever = { id: 'levier', label: 'Interrupteur', position: [-2, 0.05, -2], size: [0.2, 0.1, 0.2], color: '#888888', solid: false, mechanism: { type: 'switch', initial: false } } as unknown as Entity;
    const world = new World(room([lever, deck({ kind: 'signal', after: 1, back: 4, on: 'levier' }, 2, 2)], [-2, 0, -1.7]));
    run(world, 1);
    expect(at(world)[1]).toBeCloseTo(0.06, 2);
    expect(world.interact('levier')).toBe(true);
    run(world, 1.5);
    expect(at(world)[1]).toBeLessThan(-2);
    const saved = JSON.parse(JSON.stringify(world.snapshot()));
    expect(saved.traps.piege.down).toBe(true);
    const resumed = World.restore(world.room, saved)!;
    expect(resumed.snapshot()).toEqual(world.snapshot());
    world.interact('levier');
    run(world, 1.5);
    expect(at(world)[1]).toBeCloseTo(0.06, 2);
  });
});
