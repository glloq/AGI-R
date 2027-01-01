import { describe, expect, it } from 'vitest';
import { slime, slimeRoom } from './essai-slime';
import { layMoods } from '../src/content/character-ends';
import { lifePlan, showsLife } from '../src/content/life-bar';
import { CAST, personnagesRoom } from '../src/content/maps/personnages';
import type { Entity, Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

const only = (entity: Entity, laser = 'start', more: object = {}): Room => {
  const base = slimeRoom();
  return roomSchema.parse({ ...base, reactions: [], ...more, settings: { ...base.settings, capabilities: { ...base.settings?.capabilities, laser } }, entities: [...base.entities.filter(item => !item.slime), entity] });
};
const run = (w: World, seconds: number) => { for (let k = 0; k < seconds * 30; k++) w.step(0, 0, 1 / 30); };
const one = (room: Room, id: string) => { const entity = room.entities.find(item => item.id === id)!, plan = lifePlan(room, entity); return { entity, plan, shown: showsLife(entity, plan) }; };
const blob = (more: object = {}) => ({ ...slime('s', 's', [6.5, 5.5], 'curious'), ...more }) as Entity;

describe('La barre de vie d’un ennemi (docs/238 § 7)', () => {
  it('le boss perd un tir par phase, deux dans la dernière, et n’en montre plus vaincu', () => {
    const room = personnagesRoom();
    expect(one(room, CAST.boss)).toMatchObject({ shown: true, plan: { total: 4, beatable: true } });
    const w = new World(room), lives: (number | undefined)[] = [w.lives!.get(CAST.boss)];
    for (let k = 0; k < 4; k++) { w.takeShot(CAST.boss); run(w, 0.3); lives.push(w.lives!.get(CAST.boss)); }
    expect(lives).toEqual([1, 0.75, 0.5, 0.25, undefined]);
  });

  it('garde les coups reçus dans la sauvegarde', () => {
    const room = layMoods(only(blob({ armor: { hits: 4 } })), 's', 'beaten'), w = new World(roomSchema.parse(room));
    w.takeShot('s');
    run(w, 0.2);
    expect(w.lives!.get('s')).toBe(0.75);
    expect(World.restore(w.room, structuredClone(w.snapshot()))!.lives!.get('s')).toBe(0.75);
  });

  it('« Vaincu quand elle est vide » : le dernier tir le met hors d’action', () => {
    const plain = only(blob({ armor: { hits: 3 } }));
    expect(one(plain, 's').plan).toMatchObject({ total: 3, beatable: false });
    const room = roomSchema.parse(layMoods(plain, 's', 'beaten'));
    expect(one(room, 's').plan).toMatchObject({ total: 3, beatable: true });
    const w = new World(room);
    for (let k = 0; k < 3; k++) { w.takeShot('s'); run(w, 0.2); }
    expect(w.lives!.get('s')).toBeUndefined();
  });

  it('pas de barre là où un tir ne fait rien, ni sans laser, ni au-dessus d’un paisible sauf si son auteur la veut', () => {
    expect(one(only(blob()), 's')).toMatchObject({ plan: undefined, shown: false });
    expect(new World(roomSchema.parse(layMoods(only(blob(), 'off'), 's', 'beaten'))).lives).toBeUndefined();
    const room = personnagesRoom(), { entity, plan, shown } = one(room, CAST.vacuum);
    expect([plan?.beatable, shown]).toEqual([true, false]);
    expect(showsLife({ ...entity, lifeBar: true }, plan)).toBe(true);
    expect(showsLife({ ...one(room, CAST.boss).entity, lifeBar: false }, plan)).toBe(false);
  });

  it('un slime endormi n’en montre pas avant d’être touché', () => {
    const w = new World(only({ ...blob({ armor: { hits: 3 } }), slime: { temper: 'curious', asleep: true } } as Entity));
    expect(w.lives!.has('s')).toBe(false);
    w.takeShot('s');
    expect(w.lives!.get('s')).toBeCloseTo(2 / 3);
  });
});
