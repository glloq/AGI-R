// « Meubler » (docs/241) dans les pièces difficiles : R-01 passe partout où il passait, à sa taille et plus grand ; les murs intérieurs servent.
import { describe, expect, it } from 'vitest';
import { collisionBodies } from '../src/content/collision-bodies';
import { applyFloorPlan, singleRoomPlan } from '../src/content/floor-plan';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { FURNISH_THEMES, furnishRoom, passageOf } from '../src/content/furnish-room';
import { R01_BOX } from '../src/content/robot-passage';
import { buildTemplate } from '../src/content/room-templates';
import { currentRoomSchema, floorPlanSchema, type Room } from '../src/content/room';
import { overlapping } from '../src/runtime/placement';

const { floor, ceiling, walls } = singleRoomPlan().rooms[0]!;
const space = (id: string, x: number, z: number, width: number, depth: number, more = {}) => ({ id, label: id, x, z, width, depth, floor, ceiling, walls, ...more });
const door = (id: string, x: number, z: number, more = {}) => ({ id, kind: 'door', x, z, width: 0.9, height: 2, ...more });
type Place = readonly [number, number];
/** The room « a » to furnish, and the places in it that stay joined. */
interface Hard { readonly plan: object; readonly places: readonly Place[] }
const corridor = (width: number): Hard => ({
  plan: {
    rooms: [space('a', 0, 0, 12, width), space('n1', 0, -4, 6, 4), space('n2', 6, -4, 6, 4), space('s1', 0, width, 4, 4), space('s2', 4, width, 8, 4)],
    doors: [door('d1', 2, 0), door('d2', 9, 0), door('d3', 3, width), door('d4', 8, width)],
  },
  places: [[2, 0.6], [9, 0.6], [3, width - 0.6], [8, width - 0.6]],
});
const HARD: Record<string, Hard> = {
  'couloir de 1,40 m': corridor(1.4),
  'couloir de 2,20 m': corridor(2.2),
  'pièce en L': {
    plan: { rooms: [space('a', 0, 0, 8, 3, { parts: [{ x: 0, z: 3, width: 3, depth: 4 }] }), space('b', 8, 0, 3, 3), space('c', 0, 7, 3, 3)], doors: [door('d1', 8, 1.5), door('d2', 1.5, 7)], partitions: [{ id: 'p', points: [[4, 0], [4, 1.8]] }] },
    places: [[7.3, 1.5], [1.5, 6.3]],
  },
  'huit portes': {
    plan: {
      rooms: [space('a', 0, 0, 6, 6), space('n', 0, -3, 6, 3), space('s', 0, 6, 6, 3), space('w', -3, 0, 3, 6), space('e', 6, 0, 3, 6)],
      doors: [door('d1', 1, 0), door('d2', 4.8, 0), door('d3', 1.2, 6), door('d4', 5, 6), door('d5', 0, 1.5), door('d6', 0, 4.5), door('d7', 6, 1.2), door('d8', 6, 4.6)],
    },
    places: [[1, 0.7], [4.8, 0.7], [1.2, 5.3], [5, 5.3], [0.7, 1.5], [0.7, 4.5], [5.3, 1.2], [5.3, 4.6]],
  },
  // The way through the first interior wall is narrower than the usual one: it still counts.
  'murs intérieurs': {
    plan: { rooms: [space('a', 0, 0, 10, 7), space('b', 10, 0, 3, 7)], doors: [door('d1', 10, 3.5)], partitions: [{ id: 'p', points: [[3.5, 0], [3.5, 7]], openings: [{ at: 2, width: 0.7, from: 0, to: 2.1 }] }, { id: 'q', points: [[6, 3.5], [8.5, 3.5]] }] },
    places: [[9.3, 3.5], [2.8, 2], [4.2, 2]],
  },
  'étage au bout d’un escalier': {
    plan: { storeys: [{ label: 'Bas' }, { label: 'Haut' }], rooms: [space('bas', 0, 0, 10, 8), space('a', 0, 0, 10, 8, { storey: 1 }), space('b', 10, 0, 3, 8, { storey: 1 })], doors: [door('d1', 10, 6, { storey: 1 })], stairs: [{ id: 'st', x: 1, z: 2, direction: '+x', width: 1 }] },
    places: [[9.3, 6], [7.1, 2]],
  },
  'conduit à travers le mur': {
    plan: { rooms: [space('a', 0, 0, 6, 5), space('b', 6, 0, 5, 5)], doors: [door('d1', 6, 4)], ducts: [{ id: 'du', points: [[4.5, 1], [7.5, 1]] }] },
    places: [[5.3, 4], [3.9, 1]],
  },
};
const build = (hard: Hard, scale: number) => currentRoomSchema.parse({
  ...applyFloorPlan({ ...buildTemplate('empty', { width: 4, depth: 4, height: 2.6 }), entities: [] }, floorPlanSchema.parse({ ...singleRoomPlan(4, 4, 2.6), ...hard.plan })),
  spawn: [1.5, 0, 0.7], ...(scale === 1 ? {} : { robotScale: scale }),
}) as Room;

const CELL = 0.05, SIDE = 340, FROM = -4;
/** Which of the places a box of that width joins, as `1 1 2`: the same number, the same part. */
function joined(room: Room, { places }: Hard, width: number) {
  const plan = room.floorPlan!, level = storeyElevation(plan, plan.rooms.find(item => item.id === 'a')!.storey ?? 0);
  const barred = new Uint8Array(SIDE * SIDE);
  const index = (value: number) => Math.round((value - FROM) / CELL);
  for (const { solid, structure, position: p, size: s } of collisionBodies(room.entities)) {
    const [low, high] = [p[1] - s[1] / 2 - level, p[1] + s[1] / 2 - level];
    if (!solid || structure === 'door' || high < 0.05 || low > 1.2) continue;
    const reach = width / 2 - 1e-6;
    for (let j = Math.max(0, Math.ceil((p[2] - s[2] / 2 - reach - FROM) / CELL)); j <= Math.min(SIDE - 1, Math.floor((p[2] + s[2] / 2 + reach - FROM) / CELL)); j++)
      for (let i = Math.max(0, Math.ceil((p[0] - s[0] / 2 - reach - FROM) / CELL)); i <= Math.min(SIDE - 1, Math.floor((p[0] + s[0] / 2 + reach - FROM) / CELL)); i++) barred[j * SIDE + i] = 1;
  }
  const part = new Uint8Array(SIDE * SIDE);
  let last = 0;
  return places.map(([x, z]): number => {
    // The free square nearest the place: something may reach a little into its front.
    let start = -1, near = 0.3;
    for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
      const cell = (index(z) + dz) * SIDE + index(x) + dx, away = Math.hypot(dx, dz) * CELL;
      if (!barred[cell] && away < near) [start, near] = [cell, away];
    }
    if (start < 0) return 0;
    if (part[start]) return part[start]!;
    part[start] = ++last;
    const queue = [start];
    for (let at = queue.pop(); at !== undefined; at = queue.pop()) for (const next of [at - 1, at + 1, at - SIDE, at + SIDE]) if (next >= 0 && next < part.length && !part[next] && !barred[next]) { part[next] = last; queue.push(next); }
    return last;
  });
}
/** Every pair joined before is joined after. */
const keeps = (before: readonly number[], after: readonly number[]) => before.every((a, i) => before.every((b, j) => !a || a !== b || (after[i]! > 0 && after[i] === after[j])));

describe('meubler les pièces difficiles', () => {
  for (const [name, hard] of Object.entries(HARD)) for (const scale of [1, 1.7]) it(`${name}, R-01 à ${scale * 100} % : tout ce qui se rejoignait se rejoint encore`, () => {
    const room = build(hard, scale), own = R01_BOX.width * scale, wide = passageOf(scale);
    const [ownBefore, wideBefore] = [joined(room, hard, own + 0.2), joined(room, hard, wide + 0.1)];
    if (scale === 1) expect(new Set(ownBefore), 'le plan du test').toEqual(new Set([1]));
    for (const theme of Object.values(FURNISH_THEMES)) for (const seed of [1, 7920]) {
      const made = furnishRoom(room, 'a', theme, seed);
      if ('reason' in made) throw new Error(`${theme.label} : ${made.reason}`);
      const note = `${theme.label}, tirage ${seed}`;
      expect(keeps(ownBefore, joined(made.room, hard, own)), note).toBe(true);
      expect(keeps(wideBefore, joined(made.room, hard, wide - 0.1)), `${note}, passage large`).toBe(true);
      if (seed === 1) {
        expect(currentRoomSchema.safeParse(made.room).success, note).toBe(true);
        for (const item of made.room.entities) if (item.solid && made.added.includes(item.id)) expect(overlapping(made.room, item)?.id, `${note} : ${item.id}`).toBeUndefined();
      }
    }
  });

  it('adosse des meubles aux deux faces d’un mur intérieur', () => {
    const room = build(HARD['murs intérieurs']!, 1);
    const faces = new Set<string>();
    for (let seed = 0; seed < 12; seed++) {
      const made = furnishRoom(room, 'a', FURNISH_THEMES.storage, seed);
      if ('reason' in made) throw new Error(made.reason);
      for (const item of made.room.entities) if (made.added.includes(item.id) && item.model === 'storage-rack' && item.position[2] < 6.4) {
        const away = item.position[0] - 3.5;
        // Its back is to the wall: it faces away from it.
        if (Math.abs(away) < 0.45 && item.yaw === (away > 0 ? 1 : 3)) faces.add(away > 0 ? 'droite' : 'gauche');
      }
    }
    expect([...faces].sort()).toEqual(['droite', 'gauche']);
  });
});
