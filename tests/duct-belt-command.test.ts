// Un seul ordre pour tout le tapis d'un conduit (docs/223).
import { describe, expect, it } from 'vitest';
import { applyFloorPlan, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { createPiece } from '../src/content/pieces';
import { leadOfBelt } from '../src/content/belt-lead';
import { objectActions } from '../src/content/reaction-words';
import { linkTargets } from '../src/content/state-links';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity, Room } from '../src/content/room';
import { World } from '../src/runtime/world';
import { use } from './hands-kit';

type Belt = Extract<NonNullable<Entity['mechanism']>, { type: 'conveyor' }>;
const HEAD = 'plan-duct-t-belt-1';
/** Un conduit qui part au sol, monte, tourne en courbe et finit fermé ; un côté plus rapide que l'autre. */
const plan = (duct: object = {}) => floorPlanSchema.parse({
  ...singleRoomPlan(12, 10),
  ducts: [{ id: 't', points: [[-4, -2], [1, -2], [1, 3]], levels: [0, 0.5, 0.5], incline: true, capped: [false, true], belt: 0.8, beltSides: [0.8, 1.4], beltCurve: {}, ...duct }],
});
const lever = (x: number) => ({ ...createPiece({ entities: [] }, 'switch', x, -4), id: 'levier' }) as Entity;
const room = (more: Partial<Room> = {}, duct?: object): Room => {
  const base = floorPlanRoom(plan(duct), 'p', 'P');
  return roomSchema.parse({ ...base, spawn: [4, 0, -3.4], ...more, entities: [...base.entities, lever(4)] });
};
const belts = (of: Room) => of.entities.filter(item => item.mechanism?.type === 'conveyor');
const of = (from: Room, id: string) => from.entities.find(item => item.id === id)!.mechanism as Belt;
const edit = (from: Room, id: string, change: Partial<Belt>, drop: (keyof Belt)[] = []): Room => ({
  ...from, entities: from.entities.map(item => (item.id !== id ? item : { ...item, mechanism: Object.fromEntries(Object.entries({ ...item.mechanism, ...change }).filter(([key]) => !drop.includes(key as keyof Belt))) } as Entity)),
});
const run = (world: World, seconds: number) => { for (let i = 0; i < seconds * 30; i++) world.step(0, 0, 1 / 30); };
const speeds = (world: World, from: Room) => belts(from).map(item => Number(world.beltSpeed(item.id).toFixed(3)));

describe('un seul ordre pour tout le tapis d’un conduit', () => {
  it('plats, pente et virage suivent le premier plat, proposé une seule fois', () => {
    const level = room();
    const ids = belts(level).map(item => item.id);
    expect(ids).toEqual(expect.arrayContaining([HEAD, 'plan-duct-t-climb-1', 'plan-duct-t-curve-1']));
    for (const id of ids) expect(of(level, id).lead).toBe(id === HEAD ? undefined : HEAD);
    expect(level.entities.find(item => item.id === HEAD)!.label).toMatch(/^Tapis roulant · conduit .* · tout le tapis$/);
    expect(linkTargets(level).filter(item => item.input === 'in' && item.entity.startsWith('plan-duct-')).map(item => item.entity)).toEqual([HEAD]);
    expect(objectActions(level, level.entities.find(item => item.id === 'plan-duct-t-climb-1')!)).toEqual([]);
  });

  it('un fil met en marche et arrête tout, chaque côté à sa vitesse', () => {
    const level = room({ links: [{ from: 'levier', to: HEAD, input: 'in' }] });
    const world = new World(level);
    run(world, 2);
    expect(new Set(speeds(world, level))).toEqual(new Set([0]));
    use(world, 'levier');
    run(world, 2);
    expect(speeds(world, level)).toEqual(belts(level).map(item => (item.mechanism as Belt).speed));
    expect(new Set(speeds(world, level).map(Math.abs))).toEqual(new Set([0.8, 1.4]));
  });

  it('une réaction l’inverse en entier', () => {
    const reaction = { id: 'r', label: 'R', when: [{ on: 'level-starts' }], do: [{ do: 'set', entity: HEAD, input: 'reverse', value: true }], rerun: 'ignore' };
    const level = room({ reactions: [reaction] as unknown as Room['reactions'] });
    const world = new World(level);
    run(world, 3);
    expect(speeds(world, level)).toEqual(belts(level).map(item => -(item.mechanism as Belt).speed));
  });

  it('un tapis d’un seul morceau reste comme avant', () => {
    const level = room({}, { points: [[-4, -2], [1, -2]], levels: [0, 0], capped: undefined, beltSides: undefined, beltCurve: undefined });
    expect(belts(level).map(item => [item.id, item.label.endsWith('tout le tapis'), (item.mechanism as Belt).lead])).toEqual([[HEAD, false, undefined]]);
  });

  it('un ancien niveau prend l’ordre unique quand son plan est modifié ; un morceau câblé ou réglé à part le reste', () => {
    let old = room({ links: [{ from: 'levier', to: 'plan-duct-t-belt-2', input: 'in' }] });
    for (const item of belts(old)) old = edit(old, item.id, {}, ['lead']);
    old = { ...old, entities: old.entities.map(item => (item.id === HEAD ? { ...item, label: item.label.replace(' · tout le tapis', '') } : item)) };
    old = edit(old, 'plan-duct-t-climb-1', { on: false });
    const now = applyFloorPlan(old, plan({ belt: -0.8 }));
    expect(now.entities.find(item => item.id === HEAD)!.label).toMatch(/tout le tapis$/);
    expect(of(now, 'plan-duct-t-curve-1').lead).toBe(HEAD);
    expect(of(now, 'plan-duct-t-climb-1')).toMatchObject({ on: false, speed: -0.8 });
    expect(of(now, 'plan-duct-t-climb-1').lead).toBeUndefined();
    expect(now.links).toEqual(old.links);
    expect(leadOfBelt(now, now.entities.find(item => item.id === 'plan-duct-t-belt-2')!)).toBeUndefined();
  });

  it('redessiner le conduit garde la marche réglée par l’auteur et retire l’ancien motif', () => {
    const level = edit(room({}, { beltLook: 'arrows' }), HEAD, { on: false, approach: 1, acceleration: 5 });
    expect(of(level, HEAD).look).toBe('arrows');
    const now = applyFloorPlan(level, plan());
    expect(of(now, HEAD)).toMatchObject({ on: false, approach: 1, acceleration: 5, speed: 0.8 });
    for (const item of belts(now)) expect((item.mechanism as Belt).look).toBeUndefined();
    expect(belts(now).filter(item => (item.mechanism as Belt).lead === HEAD)).toHaveLength(belts(now).length - 1);
    // Un motif choisi sur un seul morceau reste tant que celui du conduit ne change pas.
    const worn = edit(now, 'plan-duct-t-belt-2', { look: 'ribs' });
    expect(of(applyFloorPlan(worn, plan({ belt: 1 })), 'plan-duct-t-belt-2').look).toBe('ribs');
  });
});
