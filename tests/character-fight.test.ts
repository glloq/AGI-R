import { describe, expect, it } from 'vitest';
import { slime, slimeRoom } from './essai-slime';
import { lanes } from '../src/apps/character-editor/mood-map';
import { Stage, trialsOf } from '../src/apps/character-editor/stage';
import { ENDS, layMoods, setEnd, type End } from '../src/content/character-ends';
import { addMode, modePassages, modesOf } from '../src/content/character-modes';
import { momentChoice, setMoment, type MomentActor } from '../src/content/clerk-moments';
import { CAST, personnagesRoom } from '../src/content/maps/personnages';
import { objectTriggers, triggerText } from '../src/content/reaction-words';
import type { Entity, Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { sideOf } from '../src/runtime/laser';
import { World } from '../src/runtime/world';

const only = (...entities: Entity[]): Room => {
  const base = slimeRoom();
  return roomSchema.parse({ ...base, reactions: [], settings: { ...base.settings, capabilities: { ...base.settings?.capabilities, laser: 'start' } }, entities: [...base.entities.filter(entity => !entity.slime), ...entities] });
};
const run = (w: World, seconds: number, each?: () => void) => { for (let k = 0; k < seconds * 30; k++) { w.step(0, 0, 1 / 30); each?.(); } };
const entityOf = (room: Room, id: string) => room.entities.find(entity => entity.id === id)!;
/** Counts each of the three things a shot may tell. */
const counted = (room: Room, id: string): Room => roomSchema.parse({
  ...room, memories: [...room.memories ?? [], ...['shot', 'hit', 'parried'].map(name => ({ id: `n-${name}`, label: name, kind: 'counter', initial: 0 }))],
  reactions: [...room.reactions ?? [], ...['shot', 'hit', 'parried'].map(name => ({ id: `r-${name}`, label: name, when: [{ on: 'shot', entity: id, ...(name === 'shot' ? {} : { how: name }) }], do: [{ do: 'add-memory', memory: `n-${name}`, value: 1 }] }))],
});
const counts = (w: World) => ['shot', 'hit', 'parried'].map(name => w.reactions!.memory(`n-${name}`));

describe('Combat et fin d’un personnage (docs/238 § 7)', () => {
  it('un slime prévient aussi longtemps que son auteur le veut', () => {
    const wait = (more: object) => {
      const w = new World(only(slime('s', 's', [6.5, 5.5], 'curious', { laser: 'stun', ...more })));
      w.player[0] = 3.5; w.player[2] = 5.5;
      let aims = 0, fired = false;
      run(w, 12, () => { for (const { event } of w.slimeCues.splice(0)) fired ||= event === 'fires'; if (!fired && w.slimes!.actor('s')!.gun!.charge) aims++; });
      expect(fired).toBe(true);
      return aims / 30;
    };
    expect(wait({})).toBeCloseTo(1.2, 0);
    expect(wait({ aim: 3 })).toBeGreaterThan(2.7);
    expect(wait({ aim: 0.5 })).toBeLessThan(0.9);
  });

  it('reconnaît le côté touché, vu de son avant', () => {
    const side = (yaw: number, at: [number, number, number]) => sideOf([0, 0.5, 0], [1, 1, 1], yaw, at);
    expect(side(0, [0, 0.5, 0.5])).toBe('front');
    expect(side(0, [0.1, 0.5, -0.5])).toBe('back');
    expect(side(0, [0.5, 0.5, 0])).toBe('left');
    expect(side(0, [0, 1, 0.1])).toBe('top');
    expect(side(Math.PI / 2, [0.5, 0.5, 0])).toBe('front');
    expect(side(Math.PI, [0, 0.5, 0.5])).toBe('back');
  });

  it('pare un tir hors de ses points faibles, et n’en dit « reçoit un tir » qu’au dernier', () => {
    const room = counted(only({ ...slime('s', 's', [6.5, 5.5], 'curious', { asleep: true }), armor: { sides: ['back'], hits: 3 } }), 's'), w = new World(room);
    const shoot = (z: number) => { w.shootLaser({ from: [6.5, 0.35, z], direction: [0, 0, 5.5 - z] }); run(w, 0.2); };
    // A slime faces +z as it starts.
    shoot(6.8);
    expect(counts(w)).toEqual([0, 0, 1]);
    shoot(4.2); shoot(4.2);
    expect(counts(w)).toEqual([0, 2, 1]);
    // The shots taken are kept in a save.
    const later = World.restore(room, structuredClone(w.snapshot()))!;
    for (const each of [w, later]) { each.shootLaser({ from: [6.5, 0.35, 4.2], direction: [0, 0, 1] }); run(each, 0.2); expect(counts(each)).toEqual([1, 3, 1]); }
    // Without an armour every shot is told as before.
    const plain = new World(counted(only(slime('s', 's', [6.5, 5.5], 'curious', { asleep: true })), 's'));
    plain.shootLaser({ from: [6.5, 0.35, 6.8], direction: [0, 0, -1] });
    run(plain, 0.2);
    expect(counts(plain)).toEqual([1, 0, 0]);
  });

  it('ses déclencheurs et ses réactions aux tirs s’écrivent et se relisent', () => {
    const plain = only(slime('s', 's', [6.5, 5.5], 'curious')), armed = { ...plain, entities: plain.entities.map(entity => (entity.id === 's' ? { ...entity, armor: { hits: 2 } } : entity)) };
    const shots = (room: Room) => objectTriggers(entityOf(room, 's'), room).filter(({ value }) => value.startsWith('shot'));
    expect(shots(plain).map(({ value }) => value)).toEqual(['shot']);
    expect(shots(armed).map(choice => triggerText(armed, choice.make()))).toEqual(['« s » reçoit un tir laser', '« s » encaisse un tir', '« s » pare un tir']);
    const actor: MomentActor = { id: 'slime', name: 's', gestures: {}, moments: [], voiced: false };
    const set = setMoment(setMoment(armed, 's', 'shot-hit', 'c:aie', actor), 's', 'shot', 'c:ko', actor);
    expect([momentChoice(set, 's', 'shot-hit', actor), momentChoice(set, 's', 'shot', actor), momentChoice(set, 's', 'shot-parried', actor), momentChoice(set, 's', 'touches', actor)]).toEqual(['c:aie', 'c:ko', undefined, undefined]);
    expect(trialsOf({ ...entityOf(armed, 's'), armor: { sides: ['back'] } }).map(({ id }) => id)).toContain('parry');
    expect(trialsOf(entityOf(armed, 's')).map(({ id }) => id)).not.toContain('parry');
  });

  it('hors d’action, chaque personnage ne voit plus R-01 et prend sa pose ; remis en action, il la quitte', () => {
    const base = personnagesRoom();
    for (const id of [CAST.dog, CAST.clerk, CAST.pet, CAST.slime]) for (const end of Object.keys(ENDS) as End[]) {
      const made = modesOf(base, entityOf(base, id)) ? { room: base, mode: 'Calme' } : addMode(base, id, 'Hors service')!;
      const room = roomSchema.parse(setEnd(made.room, id, made.mode, end)), traits = entityOf(room, id).modeTraits![made.mode]!;
      expect(traits.out).toBe(end);
      const clip = Object.values(traits.moves!)[0]!;
      const stage = new Stage({ room, entity: entityOf(room, id), mode: made.mode, trial: 'near' });
      // The slime of this level gets angry when it sees R-01: it does not any more.
      while (stage.world.seconds < 8) stage.tick();
      expect(stage.watch.now.mode, `${id} ${end}`).toBe(made.mode);
      expect(stage.watch.sees(), `${id} ${end}`).not.toMatch(/^Il voit R-01, /);
      expect(stage.world.animation!.status(clip), `${id} ${end}`).toBe('playing');
      const back = setEnd(room, id, made.mode, undefined);
      expect(entityOf(back, id).modeTraits?.[made.mode]?.out).toBeUndefined();
      expect(back.animations?.clips.some(item => item.id === clip) ?? false).toBe(false);
      expect(setEnd(room, id, made.mode, end === 'asleep' ? 'beaten' : 'asleep').animations!.clips).toHaveLength(room.animations!.clips.length);
    }
  });

  it('un tir met l’aspirateur en panne : il s’arrête, puis se répare et repart', () => {
    const room = personnagesRoom(), w = new World(room), { vacuum } = CAST, entity = entityOf(room, vacuum);
    const moves = (seconds: number) => { const [x] = w.position(entity); let far = 0; run(w, seconds, () => { far = Math.max(far, Math.abs(w.position(entity)[0] - x)); }); return far; };
    expect(moves(4)).toBeGreaterThan(0.2);
    w.takeShot(vacuum);
    run(w, 0.3);
    expect(moves(5)).toBeLessThan(0.02);
    run(w, 6);
    expect(moves(5)).toBeGreaterThan(0.2);
  });

  it('CLERK en panne ne répond pas, mais se répare avec E', () => {
    const room = roomSchema.parse(layMoods(personnagesRoom(), CAST.clerk, 'broken')), clerk = entityOf(room, CAST.clerk);
    const stage = new Stage({ room, entity: clerk, mode: 'En panne', trial: 'press' });
    while (stage.world.seconds < 2) stage.tick();
    expect(stage.world.clerk(CAST.clerk)!.phase).toBe('work');
    while (stage.world.seconds < 6) stage.tick();
    expect(stage.watch.now.mode).toBe('En marche');
    expect(stage.world.clerk(CAST.clerk)!.phase).not.toBe('work');
  });

  it('le schéma donne une voie à chaque passage, sans que deux flèches se confondent', () => {
    const names = ['A', 'B', 'C', 'D'], found = lanes(names, [{ from: 'A', to: 'B' }, { from: 'B', to: 'C' }, { from: 'A', to: 'D' }, { from: 'C', to: 'A' }, { from: 'B', to: 'A' }, { to: 'D' }]);
    expect(found).toHaveLength(6);
    const at = (index: number) => found.find(item => item.index === index)!;
    expect([at(0).side, at(3).side]).toEqual(['right', 'left']);
    expect(at(0).lane).toBe(at(1).lane);
    expect(at(2).lane).not.toBe(at(0).lane);
    expect(at(3).lane).not.toBe(at(4).lane);
    const room = personnagesRoom(), boss = entityOf(room, CAST.boss), { passages } = modePassages(room, modesOf(room, boss)!.memory);
    expect(lanes(modesOf(room, boss)!.names, passages)).toHaveLength(3);
  });
});
