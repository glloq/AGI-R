// Lot PIECES-25 (greg, 2026-12-28 : « la gestion de pièces superposées avec ouverture vers pièce commune
// proprement ») : une pile se déplace, s'agrandit, se supprime et s'ouvre comme une seule pièce.
import { describe, expect, it } from 'vitest';
import { applyFloorPlan, checkFloorPlan, leadsNowhere, singleRoomPlan, wallAt } from '../src/content/floor-plan';
import { storeyCount, storeyPlan } from '../src/content/floor-plan-storeys';
import { videRoom } from '../src/content/maps/une-piece';
import type { FloorPlan } from '../src/content/room';
import { movePile, movePileWall, pileOf, removePile, resizePile, setSharedOpening, setVolume, sharedOpenings, volumeOf } from '../src/content/room-pile';
import { roomSchema } from '../src/content/room-migrations';
import { roomTopStorey } from '../src/content/room-levels';
import { stackRoom } from '../src/content/room-stack';
import { roomBeside } from '../src/content/rooms-in-view';

const got = <T extends object>(made: T | { reason: string }): Exclude<T, { reason: string }> => {
  if ('reason' in made) throw new Error(made.reason as string);
  return made as Exclude<T, { reason: string }>;
};
/** The common room (6 × 5 m, x −3..3), and a pile of `count` rooms against its east wall. */
function pile(count = 3, link: 'none' | 'passage' = 'passage'): { plan: FloorPlan; common: string; low: string } {
  const made = got(roomBeside(singleRoomPlan(6, 5), [7, -2], [3.1, 2], 0.1, link)!);
  return { plan: count > 1 ? got(stackRoom(made.plan, made.id, count, true)).plan : made.plan, common: made.plan.rooms[0]!.id, low: made.id };
}
const sound = (plan: FloorPlan) => {
  expect(checkFloorPlan(plan)).toEqual([]);
  expect(roomSchema.safeParse(applyFloorPlan(videRoom(), plan)).success).toBe(true);
};
const live = (plan: FloorPlan) => Array.from({ length: storeyCount(plan) }, (_, storey) => {
  const own = storeyPlan(plan, storey);
  return own.doors.filter(door => !leadsNowhere(own, door)).length;
});

describe('une pile réglée comme une seule pièce', () => {
  it('se reconnaît à son emprise, sans rien enregistrer', () => {
    const { plan, common, low } = pile();
    expect(pileOf(plan, low)).toHaveLength(3);
    for (const id of pileOf(plan, low)) expect(pileOf(plan, id)).toEqual(pileOf(plan, low));
    expect(volumeOf(plan, low)).toEqual({ kind: 'pile', count: 3 });
    expect(volumeOf(plan, common)).toEqual({ kind: 'tall', count: 3 });
  });

  it('se déplace le long du mur commun avec ses ouvertures', () => {
    const { plan, low } = pile();
    const made = got(movePile(plan, pileOf(plan, low)[1]!, 0, 0.4));
    expect(made.closed).toBe(0);
    expect(pileOf(made.plan, low)).toHaveLength(3);
    expect(live(made.plan)).toEqual([1, 1, 1]);
    sound(made.plan);
  });

  it('éloignée de la pièce commune, elle perd les ouvertures qui ne mènent plus nulle part', () => {
    const { plan, low } = pile();
    const made = got(movePile(plan, low, 2, 0));
    expect(made.closed).toBe(3);
    expect(live(made.plan)).toEqual([0, 0, 0]);
    sound(made.plan);
  });

  it('un seul étage déplacé quitte la pile', () => {
    const { plan, low } = pile();
    const top = pileOf(plan, low).at(-1)!;
    const made = got(movePile(plan, top, 0, 0.3, true));
    expect(pileOf(made.plan, low)).toHaveLength(2);
    expect(pileOf(made.plan, top)).toEqual([top]);
    sound(made.plan);
  });

  it('le mur commun, tiré à n’importe quel étage, avance partout dans les deux sens', () => {
    const { plan, common, low } = pile();
    for (const storey of [0, 1, 2]) for (const line of [3.6, 2.4]) {
      const run = wallAt(storeyPlan(plan, storey), 3.1, 0)!;
      const made = got(movePileWall(plan, storey, run, line));
      expect(pileOf(made.plan, low), `étage ${storey}, ${line}`).toHaveLength(3);
      expect(live(made.plan)).toEqual([1, 1, 1]);
      const wide = made.plan.rooms.find(room => room.id === common)!;
      expect(wide.x + wide.width).toBeGreaterThan(line - 0.2);
      sound(made.plan);
    }
  });

  it('prend une largeur en chiffres, tous les étages', () => {
    const { plan, low } = pile();
    const made = got(resizePile(plan, low, { width: 5, depth: 3 }));
    for (const id of pileOf(made.plan, low)) expect(made.plan.rooms.find(room => room.id === id)).toMatchObject({ width: 5, depth: 3 });
    expect(pileOf(made.plan, low)).toHaveLength(3);
    sound(made.plan);
  });

  it('se supprime d’un coup, ou un étage seul', () => {
    const { plan, common, low } = pile();
    const all = got(removePile(plan, low));
    expect(all.plan.rooms.map(room => room.id)).toEqual([common]);
    expect(all.plan.doors).toEqual([]);
    sound(all.plan);
    const one = got(removePile(plan, pileOf(plan, low)[2]!, true));
    expect(one.plan.rooms).toHaveLength(3);
    sound(one.plan);
    expect(removePile(all.plan, common)).toHaveProperty('reason');
  });

  it('change de volume : un étage, haute, empilée, plus ou moins d’étages', () => {
    const { plan, common, low } = pile(1);
    const three = got(setVolume(plan, low, 'pile', 3));
    expect(three).toMatchObject({ opened: 2, raised: ['Pièce'] });
    expect(volumeOf(three.plan, low)).toEqual({ kind: 'pile', count: 3 });
    const two = got(setVolume(three.plan, pileOf(three.plan, low)[2]!, 'pile', 2));
    expect(volumeOf(two.plan, low)).toEqual({ kind: 'pile', count: 2 });
    expect(two.lowered).toEqual(['Pièce']);
    expect(storeyCount(two.plan)).toBe(2);
    const tall = got(setVolume(two.plan, low, 'tall', 3));
    expect(volumeOf(tall.plan, low)).toEqual({ kind: 'tall', count: 3 });
    const again = got(setVolume(tall.plan, low, 'pile', 2));
    expect(volumeOf(again.plan, low)).toEqual({ kind: 'pile', count: 2 });
    const one = got(setVolume(again.plan, low, 'one', 1));
    expect(volumeOf(one.plan, low)).toEqual({ kind: 'one', count: 1 });
    for (const made of [three, two, tall, again, one]) sound(made.plan);
    expect(roomTopStorey(one.plan, one.plan.rooms.find(room => room.id === common)!)).toBe(0);
  });

  it('montre et règle les ouvertures étage par étage, des deux côtés', () => {
    const { plan, common, low } = pile(3, 'none');
    // Drawn with solid walls, the common room stays low until the pile is asked for: raised here.
    const start = got(setVolume(plan, common, 'tall', 3)).plan;
    expect(sharedOpenings(start, low)).toMatchObject([{ id: common, label: 'Pièce', rows: [{ storey: 2, kind: 'none' }, { storey: 1, kind: 'none' }, { storey: 0, kind: 'none' }] }]);
    expect(sharedOpenings(start, common)).toMatchObject([{ id: low, rows: [{ storey: 2 }, { storey: 1 }, { storey: 0 }] }]);
    const first = got(setSharedOpening(start, low, common, [0], 'passage'));
    const all = got(setSharedOpening(first.plan, common, low, [0, 1, 2], 'door'));
    expect(all.changed).toBe(3);
    expect(sharedOpenings(all.plan, low)[0]!.rows.map(row => row.kind)).toEqual(['door', 'door', 'door']);
    expect(new Set(all.plan.doors.map(door => `${door.x} ${door.z}`)).size).toBe(1);
    sound(all.plan);
    const shut = got(setSharedOpening(all.plan, low, common, [1], 'none'));
    expect(sharedOpenings(shut.plan, low)[0]!.rows.map(row => row.kind)).toEqual(['door', 'none', 'door']);
    sound(shut.plan);
  });

  it('murs pleins : la seule pièce à côté monte avec la pile ; sinon elle monte quand on l’ouvre', () => {
    const { plan, common, low } = pile(1, 'none');
    const three = got(setVolume(plan, low, 'pile', 3));
    expect(three).toMatchObject({ opened: 0, raised: ['Pièce'] });
    expect(sharedOpenings(three.plan, low)[0]!.rows.map(row => row.low)).toEqual([undefined, undefined, undefined]);
    // The common room back on one storey: its row upstairs stays offered, and opening it takes the room up.
    const down = got(setVolume(three.plan, common, 'one', 1)).plan;
    for (const [from, to] of [[low, common], [common, low]] as const) {
      expect(sharedOpenings(down, from)[0]!.rows).toMatchObject([{ storey: 2, low: true }, { storey: 1, low: true }, { storey: 0 }]);
      const made = got(setSharedOpening(down, from, to, [1], 'passage'));
      expect(made).toMatchObject({ changed: 1, raised: 'Pièce' });
      expect(sharedOpenings(made.plan, from)[0]!.rows.map(row => row.kind)).toEqual(['none', 'passage', 'none']);
      sound(made.plan);
    }
  });
});
