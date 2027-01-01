// Meubler une pièce par thème (docs/241) : règles de placement, tirages tous différents, ce que l'auteur a touché reste.
import { forgetMarks, keepMarks, keptMarks, keptTheme } from '../src/apps/furnish-marks';
import { describe, expect, it } from 'vitest';
import { collisionBodies } from '../src/content/collision-bodies';
import { dressRoom } from '../src/content/furnish-dress';
import { FURNISH_THEMES, PASSAGE, drawnGroups, furnishRoom, untouched } from '../src/content/furnish-room';
import type { FurnishTheme } from '../src/content/furnish-themes';
import { applyFloorPlan, singleRoomPlan } from '../src/content/floor-plan';
import { interpretStroke } from '../src/content/floor-plan-ops';
import { complexeRoom } from '../src/content/maps/complexe';
import { inRoom } from '../src/content/room-rects';
import { linkRoom } from '../src/content/rooms-in-view';
import { buildTemplate } from '../src/content/room-templates';
import { floorPlanSchema, currentRoomSchema, type Room } from '../src/content/room';
import { overlapping } from '../src/runtime/placement';

const office = FURNISH_THEMES.office;
/** A room of that size with a second one beside it, through a door. */
function level(width: number, depth: number): { room: Room; id: string } {
  const one = singleRoomPlan(width, depth, 2.6);
  const first = one.rooms[0]!;
  const made = interpretStroke(one, [first.x + width, first.z], [first.x + width + 3, first.z + 3], { step: 0.5, reach: 0.3, click: 0.3, opening: 'door', width: 0.9 });
  if (made.kind !== 'room') throw new Error(made.kind);
  return { room: currentRoomSchema.parse(applyFloorPlan({ ...buildTemplate('empty', { width: 4, depth: 4, height: 2.6 }), entities: [] }, linkRoom(floorPlanSchema.parse(made.plan), made.id, 'door').plan)) as Room, id: first.id };
}
const seeds = Array.from({ length: 6 }, (_, k) => k * 7919 + 1);
const draw = (room: Room, id: string, seed: number, theme: FurnishTheme = office) => {
  const made = furnishRoom(room, id, theme, seed);
  if ('reason' in made) throw new Error(made.reason);
  return made;
};
const places = (room: Room, added: readonly string[]) => JSON.stringify(room.entities.filter(item => added.includes(item.id)).map(item => [item.model, item.position, item.yaw]));

/** Squares of 10 cm a round robot of that width reaches from a place, over the whole level. */
function walk(room: Room, from: readonly [number, number], width: number) {
  const boxes = collisionBodies(room.entities).filter(body => body.solid && body.structure !== 'door' && body.position[1] + body.size[1] / 2 > 0.05 && body.position[1] - body.size[1] / 2 < 1.5);
  const free = (x: number, z: number) => boxes.every(({ position: p, size: s }) => Math.abs(x - p[0]) >= s[0] / 2 + width / 2 || Math.abs(z - p[2]) >= s[2] / 2 + width / 2);
  const key = (i: number, j: number) => `${i},${j}`;
  const seen = new Set([key(Math.round(from[0] * 10), Math.round(from[1] * 10))]);
  const queue = [[Math.round(from[0] * 10), Math.round(from[1] * 10)] as const];
  for (let at = queue.pop(); at; at = queue.pop()) for (const [i, j] of [[at[0] + 1, at[1]], [at[0] - 1, at[1]], [at[0], at[1] + 1], [at[0], at[1] - 1]] as const) {
    if (seen.has(key(i, j)) || Math.abs(i) > 200 || Math.abs(j) > 200 || !free(i / 10, j / 10)) continue;
    seen.add(key(i, j));
    queue.push([i, j]);
  }
  return (x: number, z: number) => seen.has(key(Math.round(x * 10), Math.round(z * 10)));
}

describe('meubler une pièce par thème', () => {
  for (const theme of Object.values(FURNISH_THEMES)) for (const [width, depth] of [[3, 3], [5, 4], [8, 6], [12, 9]] as const) it(`${theme.label} : respecte la pièce de ${width} × ${depth} m à chaque tirage`, () => {
    const { room, id } = level(width, depth);
    const target = room.floorPlan!.rooms.find(item => item.id === id)!;
    const door = room.floorPlan!.doors[0]!;
    for (const seed of seeds) {
      const made = draw(room, id, seed, theme);
      expect(currentRoomSchema.safeParse(made.room).success).toBe(true);
      const added = made.room.entities.filter(item => made.added.includes(item.id));
      expect(added.length).toBeLessThanOrEqual(theme.most);
      expect(new Set(made.room.entities.map(item => item.id)).size).toBe(made.room.entities.length);
      for (const item of added) {
        expect(inRoom(target, item.position[0], item.position[2]), item.id).toBe(true);
        // Ordinary decor: nothing to wire, nothing hidden from « Orchestrer ».
        expect(item.mechanism, item.id).toBeUndefined();
        if (item.solid) expect(overlapping(made.room, item)?.id, `${item.id} (tirage ${seed})`).toBeUndefined();
        // The door opens on free ground.
        if (item.solid && item.position[1] - item.size[1] / 2 < 1) expect(Math.abs(item.position[0] - door.x) < 0.8 && Math.abs(item.position[2] - door.z) < 0.5, item.id).toBe(false);
      }
    }
  });

  it('laisse un chemin de la porte au départ de R-01', () => {
    const { room, id } = level(8, 6);
    const door = room.floorPlan!.doors[0]!;
    for (const seed of seeds.slice(0, 6)) {
      const reach = walk(draw(room, id, seed).room, [door.x - 0.6, door.z], PASSAGE - 0.15);
      expect(reach(room.spawn[0], room.spawn[2]), `tirage ${seed}`).toBe(true);
    }
  });

  it('ne donne jamais deux fois la même pièce, et rejoue un tirage à l’identique', () => {
    const { room, id } = level(6, 5);
    const drawn = Array.from({ length: 40 }, (_, seed) => { const made = draw(room, id, seed); return places(made.room, made.added); });
    expect(new Set(drawn).size).toBe(40);
    expect(places(draw(room, id, 3).room, draw(room, id, 3).added)).toBe(drawn[3]);
  });

  it('un autre tirage garde ce que l’auteur a déplacé, et ce que la logique utilise', () => {
    const { room, id } = level(8, 6);
    const made = draw(room, id, 5);
    const drawn = new Set(drawnGroups(made.room, made.added));
    expect(untouched(made.room, drawn)).toEqual(new Set(made.added));
    const cabinet = made.room.entities.find(item => made.added.includes(item.id) && item.assembly && item.solid)!;
    const moved = { ...made.room, entities: made.room.entities.map(item => (item.id === cabinet.id ? { ...item, position: [item.position[0] + 0.1, item.position[1], item.position[2]] as [number, number, number] } : item)) };
    const kept = made.room.entities.filter(item => item.assembly === cabinet.assembly).map(item => item.id);
    expect([...made.added].filter(item => !untouched(moved, drawn).has(item)).sort()).toEqual(kept.sort());
    expect(untouched(made.room, drawn, ids => ids.has(cabinet.id)).has(cabinet.id)).toBe(false);
  });

  it('dans tous les thèmes, retire aussi ce qui porte un autre meuble du tirage, mais garde ce qui porte un objet de l’auteur', () => {
    const { room, id } = level(8, 6);
    let stacked = 0;
    for (const theme of Object.values(FURNISH_THEMES)) for (let seed = 1; seed <= 12; seed++) {
      const made = furnishRoom(room, id, theme, seed);
      if ('reason' in made) continue;
      const drawn = new Set(drawnGroups(made.room, made.added));
      expect(untouched(made.room, drawn)).toEqual(new Set(made.added));
      const on = made.room.entities.find(item => item.parent && made.added.includes(item.id) && made.room.entities.some(under => under.id === item.parent && under.assembly !== item.assembly));
      if (!on) continue;
      stacked++;
      const moved = { ...made.room, entities: made.room.entities.map(item => (item.id === on.id ? { ...item, position: [item.position[0] + 0.02, item.position[1], item.position[2]] as [number, number, number] } : item)) };
      expect(untouched(moved, drawn).has(on.parent!)).toBe(false);
    }
    expect(stacked).toBeGreaterThan(0);
  });

  it('reconnaît ses meubles après un rechargement du Lab, sans confondre deux niveaux', () => {
    const { room, id } = level(8, 6);
    const made = draw(room, id, 5);
    const store = new Map<string, string>();
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } };
    forgetMarks();
    keepMarks(id, drawnGroups(made.room, made.added), storage, 'storage');
    forgetMarks();
    expect(keptTheme(id, storage)).toBe('storage');
    // The file read again: other field order, other object identities.
    const flip = (value: unknown): unknown => (Array.isArray(value) ? value.map(flip) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).reverse().map(([key, item]) => [key, flip(item)])) : value);
    const again = flip(JSON.parse(JSON.stringify(made.room))) as Room;
    expect(untouched(again, keptMarks(id, storage))).toEqual(new Set(made.added));
    expect(untouched(draw(room, id, 6).room, keptMarks(id, storage)).size).toBe(0);
    expect(store.get('agi-r-meubler')!.length).toBeLessThan(2000);
    store.set('agi-r-meubler', '{abîmé');
    forgetMarks();
    expect(keptMarks(id, storage).size).toBe(0);
    forgetMarks();
  });

  it('meuble une pièce déjà occupée sans rien toucher de ce qui s’y trouve', () => {
    const room = complexeRoom();
    for (const target of room.floorPlan!.rooms) {
      const made = furnishRoom(room, target.id, office, 11);
      if ('reason' in made) continue;
      expect(made.room.entities.slice(0, room.entities.length)).toEqual(room.entities);
      expect(currentRoomSchema.safeParse(made.room).success, target.label).toBe(true);
      for (const item of made.room.entities.slice(room.entities.length)) if (item.solid) expect(overlapping(room, item)?.id, `${target.label} : ${item.id}`).toBeUndefined();
    }
  });

  it('habille la pièce du thème : sol, murs, et son nom si l’auteur n’en a pas donné', () => {
    const { room, id } = level(6, 5);
    const named = (from: Room, which: string) => from.floorPlan!.rooms.find(item => item.id === which)!;
    const other = room.floorPlan!.rooms.find(item => item.id !== id)!.id;
    for (const theme of Object.values(FURNISH_THEMES)) for (let seed = 0; seed < 6; seed++) {
      const made = dressRoom(room, id, theme, seed);
      expect(currentRoomSchema.safeParse(made.room).success, theme.label).toBe(true);
      expect(named(made.room, id).label).toBe(theme.label);
      expect(named(made.room, id).walls).not.toEqual(named(room, id).walls);
      expect(named(made.room, other)).toEqual(named(room, other));
    }
    const first = dressRoom(room, id, office, 1).room;
    expect(dressRoom(first, other, office, 1).name).toBe('Bureau 2');
    expect(dressRoom(first, id, FURNISH_THEMES.storage, 1).name).toBe('Réserve');
    const own = applyFloorPlan(room, { ...room.floorPlan!, rooms: room.floorPlan!.rooms.map(item => (item.id === id ? { ...item, label: 'Antre de ZIA' } : item)) });
    expect(dressRoom(own, id, office, 1).name).toBeUndefined();
    expect(new Set(Array.from({ length: 12 }, (_, seed) => named(dressRoom(room, id, office, seed).room, id).floor.material + named(dressRoom(room, id, office, seed).room, id).walls.material)).size).toBeGreaterThan(1);
  });

  it('dit pourquoi une pièce sans place reste comme elle est', () => {
    const { room } = level(4, 4);
    expect(furnishRoom(room, 'inconnue', office, 1)).toEqual({ reason: 'Choisissez d’abord une pièce.' });
  });
});
