import { describe, expect, it, vi } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity } from '../src/content/room';
import { firesLaser, laserTargets, objectTriggers, triggerChoice, triggerText } from '../src/content/reaction-words';
import { statText } from '../src/content/play-stats';
import { familiesOf, givesLaser } from '../src/runtime/families';
import { headShot, LASER } from '../src/runtime/laser';
import { World } from '../src/runtime/world';
import { LASER_HATCH, laserTrigger } from '../src/apps/laser-control';
import { slime } from './essai-slime';

// Docs/165: the laser of R-01, and the ray it shares with whatever fires in a level.
const box = (id: string, position: number[], size: number[], more: object = {}) => ({ id, label: id, position, size, color: '#888888', solid: true, ...more }) as unknown as Entity;
const receiver = (id: string, position: number[], more: object = {}) => box(id, position, [0.2, 0.2, 0.2], { solid: false, mechanism: { type: 'receiver', ...more } });
/** R-01 at the middle of an 8 m room, facing −Z. */
const level = (entities: Entity[], more: object = {}) => {
  const base = createClosedRoom('tir', 'Tir', { width: 8, depth: 8, height: 2.6 });
  return roomSchema.parse({ ...base, spawn: [0, 0, 0], settings: { capabilities: { laser: 'start' } }, ...more, entities: [...base.entities, ...entities] });
};
const make = (entities: Entity[], more: object = {}) => {
  const world = new World(level(entities, more));
  world.heading = 0;
  return world;
};
const step = (world: World, ticks = 1) => { for (let i = 0; i < ticks; i++) world.step(0, 0, 1 / 30); };
const fire = (world: World, at: readonly [number, number, number]) => world.apply({ type: 'laser', at });
const met = (world: World) => world.lasers!.shots.at(-1)!.ends.map(end => end.entity ?? (end.robot ? 'R-01' : undefined));

describe('le tir de R-01', () => {
  it('part du côté droit de la tête et passe par le point visé', () => {
    const world = make([box('caisse', [0, 0.5, -3], [0.4, 1, 0.4])]);
    const target = [0.1, 0.6, -2.8] as const;
    expect(fire(world, target)).toBe(true);
    const [segment] = world.lasers!.shots[0]!.segments;
    expect(segment!.start[0]).toBeGreaterThan(0.05);
    for (const axis of [0, 1, 2]) expect(segment!.end[axis]).toBeCloseTo(target[axis]!, 2);
    expect(met(world)).toEqual(['caisse']);
    expect(world.stats.value('laser-shots')).toBe(1);
    expect(statText('laser-shots', 1)).toBe('1');
  });

  it('attend entre deux tirs, et rien ne tourne une fois le rayon éteint', () => {
    const world = make([]);
    expect(fire(world, [0, 0.4, -3])).toBe(true);
    expect(fire(world, [0, 0.4, -3])).toBe(false);
    step(world, LASER.cooldown);
    expect(world.lasers!.shots).toHaveLength(0);
    const { revision } = world;
    step(world);
    expect(world.revision).toBe(revision);
    expect(fire(world, [0, 0.4, -3])).toBe(true);
  });


  it('laisse allumé pour de bon le récepteur qui le demande, même après une reprise (LIENS-36)', () => {
    const pieces = [receiver('bref', [0, 0.5, -3]), receiver('garde', [1.5, 0.5, -3], { keep: true })];
    const world = make(pieces);
    fire(world, [0, 0.5, -2.9]);
    step(world, LASER.cooldown);
    fire(world, [1.5, 0.5, -2.9]);
    step(world, LASER.lit * 4);
    expect(world.active('bref')).toBe(false);
    expect(world.active('garde')).toBe(true);
    const back = World.restore(level(pieces), structuredClone(world.snapshot()))!;
    step(back, LASER.lit * 4);
    expect(back.active('garde')).toBe(true);
  });

  it('refuse une cible dans son dos', () => {
    const world = make([]);
    expect(fire(world, [0, 0.4, 3])).toBe('behind');
    expect(world.lasers!.wait).toBe(0);
    expect(fire(world, [Number.NaN, 0, 0])).toBe(false);
  });

  it('part de l’œil quand le côté de la tête est dans un mur, droit devant sur une cible trop proche', () => {
    const sight = { eye: [0, 0.34, 0], direction: [0, 0, -1], up: [0, 1, 0] } as Parameters<typeof headShot>[0];
    expect(headShot(sight, [0, 0.34, -2], 1, () => false)).toMatchObject({ from: [0, 0.34, 0] });
    expect(headShot(sight, [0.066, 0.34, 0], 1, () => true)).toMatchObject({ direction: [0, 0, -1] });
    const small = headShot(sight, [0, 0.34, -2], 0.5, () => true);
    expect(small !== 'behind' && small.from[0]).toBeCloseTo(0.033);
  });

  it('demande la capacité : absente d’un niveau qui ne la donne pas, installée par sa disquette ailleurs', () => {
    expect(fire(make([], { settings: {} }), [0, 0.4, -3])).toBe(false);
    const world = make([], { settings: { capabilities: { laser: 'disk' } } });
    expect(world.capabilities.status('laser')).toBe('locked');
    expect(fire(world, [0, 0.4, -3])).toBe(false);
    world.capabilities.apply('grant', 'laser');
    expect(fire(world, [0, 0.4, -3])).toBe(true);
  });

  it('se rejoue : l’attente et les détecteurs allumés sont sauvegardés', () => {
    const cell = receiver('cellule', [0, 0.4, -3]);
    const world = make([cell]);
    fire(world, [0, 0.4, -3]);
    step(world, 3);
    const saved = structuredClone(world.snapshot());
    const again = World.restore(level([cell]), saved)!;
    expect(again.active('cellule')).toBe(true);
    expect(fire(again, [0, 0.4, -3])).toBe(false);
    for (const item of [world, again]) step(item, LASER.lit);
    expect(again.active('cellule')).toBe(false);
    expect(again.snapshot()).toEqual(world.snapshot());
    expect(world.snapshot().laser).toBeUndefined();
    expect(World.restore(level([cell]), { ...saved, laser: { wait: 0, lit: { inconnu: 3 } } })).toBeUndefined();
  });
});

describe('ce que le rayon rencontre', () => {
  it('un détecteur s’allume un instant, un détecteur d’une autre couleur non', () => {
    const world = make([receiver('cellule', [0, 0.4, -3]), receiver('rouge', [2, 0.4, -3], { spectrum: 'red' })]);
    fire(world, [0, 0.4, -3]);
    expect(world.active('cellule')).toBe(true);
    step(world, LASER.lit);
    expect(world.active('cellule')).toBe(false);
    fire(world, [2, 0.4, -3]);
    expect(met(world)).toEqual(['rouge']);
    expect(world.active('rouge')).toBe(false);
  });

  it('un miroir le renvoie, un filtre le colore', () => {
    const mirror = box('miroir', [0, 0.4, -2], [0.6, 0.6, 0.02], { solid: false, mechanism: { type: 'mirror', axis: 'y' } });
    const world = make([mirror]);
    fire(world, [0, 0.4, -2]);
    const { segments } = world.lasers!.shots[0]!;
    expect(segments).toHaveLength(2);
    // Facing R-01, it sends the shot back past it.
    expect(segments[1]!.end[2]).toBeGreaterThan(3);
    const filter = box('filtre', [0, 0.4, -2], [0.6, 0.6, 0.02], { solid: false, mechanism: { type: 'optical-filter', spectrum: 'red' } });
    const coloured = make([filter, receiver('rouge', [0, 0.4, -3], { spectrum: 'red' })]);
    fire(coloured, [0, 0.4, -3]);
    expect(coloured.active('rouge')).toBe(true);
  });

  it('une porte fermée l’arrête, ouverte elle le laisse passer', () => {
    const door = box('porte', [0, 1, -2], [1, 2, 0.1], { mechanism: { type: 'door', travel: [0, 2.2, 0] } });
    const lever = box('bouton', [3, 0.4, 0], [0.1, 0.1, 0.1], { solid: false, mechanism: { type: 'switch', initial: false } });
    const world = make([door, lever, receiver('cellule', [0, 0.4, -3])], { links: [{ from: 'bouton', to: 'porte', input: 'in' }] });
    fire(world, [0, 0.4, -3]);
    expect(met(world)).toEqual(['porte']);
    world.force('bouton', true);
    step(world, LASER.cooldown);
    fire(world, [0, 0.4, -3]);
    expect(met(world)).toEqual(['cellule']);
  });

  it('le tir d’un objet ignore son propre corps et touche R-01', () => {
    const world = make([box('canon', [0, 0.3, -3], [0.5, 0.6, 0.5])], { settings: {} });
    const shot = world.shootLaser({ shooter: 'canon', from: [0, 0.2, -3], direction: [0, 0, 5] })!;
    expect(shot.ends).toMatchObject([{ robot: true }]);
    expect(shot.ends[0]!.at[2]).toBeCloseTo(-world.size.radius, 2);
    expect(world.stats.value('laser-shots')).toBe(0);
  });
});

describe('dans Orchestrer', () => {
  const reaction = { id: 'r', label: 'R', when: [{ on: 'shot', entity: 'caisse' }], do: [{ do: 'say', text: 'Touché', seconds: 2 }], rerun: 'ignore' };
  const crate = box('caisse', [0, 0.5, -3], [0.6, 1, 0.4]);

  it('« reçoit un tir laser » part d’un objet solide, même sans mécanisme', () => {
    const world = make([crate], { reactions: [reaction] });
    step(world, 2);
    expect(world.announcements()).toEqual([]);
    fire(world, [0, 0.4, -3]);
    step(world, 2);
    expect(world.announcements().map(item => item.message)).toEqual(['Touché']);
  });

  it('n’est proposé que là où un laser peut tirer, ou là où une réaction s’en sert déjà', () => {
    const given = level([crate, slime('s', 'Slime', [2, 2], 'curious')]);
    const target = given.entities.find(entity => entity.id === 'caisse')!;
    expect(firesLaser(given)).toBe(true);
    expect(laserTargets(given)).toContain(target);
    expect(laserTargets(given).some(entity => entity.id === 's')).toBe(false);
    const choice = objectTriggers(target, given)[0]!;
    expect(choice.label).toBe('reçoit un tir laser');
    expect(triggerChoice(choice.make())).toBe(choice.value);
    expect(triggerText(given, choice.make())).toBe('« caisse » reçoit un tir laser');
    expect(objectTriggers(given.entities.find(entity => entity.id === 's')!, given).at(-1)!.value).toBe('shot');
    const without = level([crate], { settings: {} });
    expect(laserTargets(without)).toEqual([]);
    expect(objectTriggers(target, without)).toEqual([]);
    expect(objectTriggers(target, level([crate], { settings: {}, reactions: [reaction] }))).toHaveLength(1);
  });

  it('refuse un objet absent de la salle', () => {
    expect(() => level([], { reactions: [reaction] })).toThrow(/objet absent/);
  });
});

describe('chargé à la demande', () => {
  it('le jeu ne prend le code du laser que si le niveau ou la campagne le donne', () => {
    // Without the camera and the projector, whose family comes unless the level turns them off (docs/153).
    const photo = { camera: 'off', projector: 'off' };
    expect(familiesOf({ settings: { capabilities: { ...photo, laser: 'start' } } })).toEqual(['laser']);
    expect(familiesOf({ settings: { capabilities: { ...photo, laser: 'disk' } } })).toEqual(['laser']);
    expect(familiesOf({ settings: { capabilities: { ...photo, laser: 'off', lamp: 'start' } } })).toEqual([]);
    expect([undefined, null, 'x', {}].some(givesLaser)).toBe(false);
  });

  it('sans son code, un monde qui donne le laser refuse de démarrer, les autres non', async () => {
    vi.resetModules();
    const { World: Fresh } = await import('../src/runtime/world');
    const photo = { camera: 'off', projector: 'off' };
    expect(() => new Fresh(level([], { settings: { capabilities: { ...photo, laser: 'start' } } }))).toThrow(/tir laser/);
    expect(new Fresh(level([], { settings: { capabilities: photo } })).lasers).toBeUndefined();
  });
});

describe('la gâchette', () => {
  const run = (trigger: ReturnType<typeof laserTrigger>, ticks: number) => { for (let i = 0; i < ticks; i++) trigger.tick(); };

  it('un appui bref tire dès que le laser est sorti, puis il rentre', () => {
    const fired = vi.fn();
    const trigger = laserTrigger(fired);
    run(trigger, 5);
    expect(trigger.open).toBe(0);
    trigger.press();
    trigger.release();
    run(trigger, LASER_HATCH.open - 1);
    expect(fired).not.toHaveBeenCalled();
    run(trigger, 1);
    expect(fired).toHaveBeenCalledTimes(1);
    trigger.press();
    trigger.release();
    run(trigger, 1);
    expect(fired).toHaveBeenCalledTimes(2);
    run(trigger, LASER_HATCH.wait + LASER_HATCH.open);
    expect(trigger.open).toBe(0);
    expect(fired).toHaveBeenCalledTimes(2);
  });

  it('maintenu, il vise sans tirer ; annulé, rien ne part', () => {
    const fired = vi.fn();
    const trigger = laserTrigger(fired);
    trigger.press();
    run(trigger, LASER_HATCH.wait * 3);
    expect([trigger.open, fired.mock.calls.length]).toEqual([1, 0]);
    trigger.cancel();
    trigger.release();
    run(trigger, LASER_HATCH.open);
    expect([trigger.open, fired.mock.calls.length]).toEqual([0, 0]);
  });
});
