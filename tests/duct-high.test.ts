import { describe, expect, it } from 'vitest';
import { gameLevel } from '../src/content/game-export';
import { roomsOutOfReach } from '../src/content/level-play-checks';
import { levelJourney } from '../src/content/level-journey';
import { junctionAt } from '../src/content/floor-plan-ducts';
import { climbAlong, climbTo, levelOptions, topLevel } from '../src/content/duct-floors';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom } from '../src/content/floor-plan';
import { extendDuct, interpretDuct, setDuctLayout, withDuctStorey } from '../src/content/floor-plan-ops';
import { floorPlanSchema, type Entity, type FloorPlan, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

/**
 * Lot CONDUITS-15 (docs/212) : un conduit monte jusqu'à 20 m, d'une pièce haute à une pièce d'étage
 * ou posée en hauteur, sans jamais traverser un plancher.
 */

const look = { walls: { material: 'plaster' }, floor: { material: 'concrete' }, ceiling: { material: 'concrete' } };
const room = (id: string, x: number, width: number, extra: object = {}) => ({ id, label: id, x, z: 0, width, depth: 4, ...look, ...extra });
/** Un hall de 7 m de haut (x 0 à 10), et à l'étage une chambre à côté (x 10 à 15) au-dessus d'une réserve. */
const tower = (extra: object = {}) => floorPlanSchema.parse({ version: 1, doors: [],
  height: 3, storeys: [{ label: 'Rez-de-chaussée', height: 3 }, { label: 'Étage 1', height: 3 }],
  rooms: [room('hall', 0, 10, { height: 6.16 }), room('reserve', 10, 5), room('chambre', 10, 5, { storey: 1 })], ...extra,
} as never);
/** Une pièce posée à 3 m à côté d'une salle de 6 m, sans étage. */
const perched = () => floorPlanSchema.parse({ version: 1, doors: [], height: 3, rooms: [room('salle', 0, 10, { height: 6 }), room('loge', 10, 5, { elevation: 3 })] } as never);
const style = { incline: true, rampless: [true, true] as const, storey: 0 };
const laid = (plan: FloorPlan, points: readonly (readonly [number, number])[], levels: number[], extra: object = {}) => {
  const made = interpretDuct(plan, points, undefined, 0.5, 0, { ...style, levels, ...extra });
  if (made.kind !== 'duct') throw new Error(made.kind === 'invalid' ? made.reason : made.kind);
  return made;
};
const refused = (plan: FloorPlan, points: readonly (readonly [number, number])[], levels: number[], extra: object = {}) => {
  const made = interpretDuct(plan, points, undefined, 0.5, 0, { ...style, levels, ...extra });
  return made.kind === 'invalid' ? made.reason : 'accepté';
};
const box = (entity: Entity) => ({ low: entity.position.map((at, k) => at - entity.size[k]! / 2), high: entity.position.map((at, k) => at + entity.size[k]! / 2) });
/** Les parois pleines qui contiennent un point du monde. */
const solidAt = (entities: readonly Entity[], point: readonly number[], wanted = /^plan-(wall|lintel|void|floor|ceiling)/) => entities.filter(entity => wanted.test(entity.id) && point.every((value, k) => value > box(entity).low[k]! + 1e-3 && value < box(entity).high[k]! - 1e-3)).map(entity => entity.id);

/** R-01 replié, au volant comme un joueur, d'un bout à l'autre d'un conduit ; vrai s'il arrive, à la bonne hauteur. */
async function drive(plan: FloorPlan, back = false) {
  const { World } = await import('../src/runtime/world');
  const { points: raw, levels: heights } = plan.ducts[0]!;
  const [points, levels] = back ? [[...raw].reverse(), [...heights!].reverse()] : [raw, heights!];
  const base = floorPlanRoom(plan, 'conduit', 'Conduit');
  const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
  const [a, b] = [points[0]!, points[1]!];
  const way = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
  [world.player[0], world.player[1], world.player[2]] = [a[0] + way[0]! * 0.25, levels[0]!, a[1] + way[1]! * 0.25];
  world.heading = Math.atan2(-way[0]!, -way[1]!);
  const goal = points.at(-1)!;
  let next = 1;
  for (let tick = 0; tick < 3000; tick++) {
    if (Math.hypot(goal[0] - world.player[0], goal[1] - world.player[2]) < 0.6 && Math.abs(world.player[1] - levels.at(-1)!) < 0.4) return true;
    // The next point of the duct, once the one before is passed along its side.
    const [from, to] = [points[next - 1]!, points[next]!];
    if (next < points.length - 1 && (to[0] - world.player[0]) * Math.sign(to[0] - from[0]) + (to[1] - world.player[2]) * Math.sign(to[1] - from[1]) < 0.05) next++;
    const target = points[next]!;
    const want = Math.atan2(-(target[0] - world.player[0]), -(target[1] - world.player[2]));
    const turn = Math.atan2(Math.sin(want - world.heading), Math.cos(want - world.heading));
    world.heading += Math.max(-0.2, Math.min(0.2, turn));
    world.drive(Math.abs(turn) > 0.6 ? 0 : 1, 0, 1 / 30);
  }
  return false;
}

describe('conduits jusqu’aux pièces hautes (CONDUITS-15, docs/212)', () => {
  it('relie le sol d’un hall à une pièce d’étage, le mur percé au bon étage seulement', () => {
    const { plan } = laid(tower(), [[1, 2], [9.4, 2], [12, 2]], [0, 3.16, 3.16]);
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    // L'intérieur du conduit est libre dans le mur, à 3,4 m de haut ; le mur reste plein dessous, au même endroit.
    expect(solidAt(entities, [10, 3.4, 2])).toEqual([]);
    expect(solidAt(entities, [10, 1, 2])).toHaveLength(1);
    expect(solidAt(entities, [10, 5, 2])).toHaveLength(1);
    // Aucun plancher ni plafond n'est ouvert.
    expect(solidAt(entities, [12, 3.1, 2], /^plan-ceiling/)).toHaveLength(1);
    expect(floorPlanRoom(plan, 'essai', 'Essai').entities.length).toBeGreaterThan(0);
  });

  it('relie une salle haute à une pièce posée à 3 m, sans étage', () => {
    const { plan } = laid(perched(), [[1, 2], [9.4, 2], [12, 2]], [0, 3, 3]);
    expect(solidAt(floorPlanEntities(plan), [10, 3.25, 2])).toEqual([]);
  });

  it('refuse un plafond ou un plancher, avec la raison', () => {
    expect(refused(tower(), [[14.5, 2], [10.5, 2]], [1, 2.7])).toMatch(/touche le plafond de « reserve »/);
    expect(refused(tower(), [[1, 2], [12, 2]], [0, 3.16])).toMatch(/plafond de « reserve »|sol de « chambre »/);
    expect(refused(perched(), [[1, 2], [12, 2]], [0, 3])).toMatch(/sol/);
  });

  it('perce la bande entre deux étages d’une pièce haute', () => {
    // À 2,8 m, la paroi du hall est faite du mur du rez-de-chaussée, d'une bande et du mur de l'étage.
    const { plan } = laid(tower(), [[1, 2], [8, 2], [8, -3]], [0, 2.8, 2.8], { capped: [false, true] });
    const entities = floorPlanEntities(plan);
    for (const y of [2.9, 3.08, 3.2]) expect(solidAt(entities, [8, y, 0]), `à ${y} m`).toEqual([]);
  });

  it('laisse deux conduits passer l’un au-dessus de l’autre, pas à la même hauteur', () => {
    const { plan } = laid(perched(), [[5, 0.5], [5, 3.5]], [0, 0]);
    expect(refused(plan, [[2, 2], [8, 2]], [0, 0])).toMatch(/croise/);
    expect(refused(plan, [[2, 2], [8, 2]], [3, 3])).toBe('accepté');
  });

  it('refuse deux conduits d’étages différents qui se touchent', () => {
    const { plan } = laid(tower(), [[1, 2], [9.4, 2], [12, 2]], [0, 3.16, 3.16]);
    expect(refused(plan, [[11, 0.6], [11, 3.4]], [0, 0], { storey: 1 })).toMatch(/croise/);
    expect(refused(plan, [[14, 0.6], [14, 3.4]], [0, 0], { storey: 1 })).toBe('accepté');
  });

  it('monte en tournant sur lui-même', () => {
    // Un tour complet dans la salle : il repasse au-dessus de son départ.
    const turn = [[1, 1], [9, 1], [9, 3.2], [2, 3.2], [2, 0.8]] as const;
    expect(refused(perched(), turn, [0, 1.5, 1.8, 3, 3.2])).toBe('accepté');
    expect(refused(perched(), turn, [0, 0.1, 0.2, 0.3, 0.4])).toMatch(/passe trop près de lui-même/);
  });

  it('le modifie avec tout le bâtiment : hauteur, prolongement, étage de référence', () => {
    const { plan, id } = laid(tower(), [[1, 2], [9.4, 2], [12, 2]], [0, 3.16, 3.16]);
    const longer = extendDuct(plan, id, 1, [[14, 2]], [3.16]);
    if ('reason' in longer) throw new Error(longer.reason);
    expect(longer.plan.ducts[0]!.points.at(-1)).toEqual([14, 2]);
    expect(setDuctLayout(plan, id, { levels: [0, 2.7, 2.7] })).toEqual({ reason: expect.stringMatching(/chambre|reserve/) });
    // Un conduit de l'étage, mesuré depuis le rez-de-chaussée, reste où il est et peut descendre.
    const upstairs = laid(tower(), [[14, 2], [9.4, 2]], [0, 0], { storey: 1 });
    const moved = withDuctStorey(upstairs.plan, upstairs.id, 0);
    expect(moved.ducts[0]).toMatchObject({ levels: [3.16, 3.16] });
    expect(moved.ducts[0]!.storey).toBeUndefined();
    const down = extendDuct(moved, upstairs.id, 1, [[1, 2]], [0]);
    if ('reason' in down) throw new Error(down.reason);
    expect(checkFloorPlan(down.plan)).toEqual([]);
  });

  it('pose seul le palier avant le mur, dans les deux sens', () => {
    const up = climbTo(tower(), 0, [1, 2], 0, [[12, 2]], 3.16, 0.6);
    expect(up.levels).toEqual([3.16, 3.16]);
    expect(refused(tower(), [[1, 2], ...up.points], [0, ...up.levels])).toBe('accepté');
    const down = climbTo(tower(), 0, [12, 2], 3.16, [[1, 2]], 0, 0.6);
    expect(down.levels).toEqual([3.16, 0]);
    expect(refused(tower(), [[12, 2], ...down.points], [3.16, ...down.levels])).toBe('accepté');
    // Avec un coin : la montée se partage entre les deux côtés.
    const corner = climbTo(tower(), 0, [3, 0.6], 0, [[3, 3.2], [12, 3.2]], 3.16, 0.6);
    expect(corner.points).toHaveLength(3);
    expect(refused(tower(), [[3, 0.6], ...corner.points], [0, ...corner.levels])).toBe('accepté');
  });

  it('tracé d’abord à plat, il monte depuis un point d’avant quand le dernier côté est trop court', () => {
    const drawn = [[8, 0.6], [1, 0.6], [1, 3.2]] as const;
    // Assez long depuis le dernier point : rien d'autre ne bouge.
    expect(climbAlong(tower(), 0, drawn, [0, 0, 0], [[12, 3.2]], 3.16, 0.6)).toMatchObject({ kept: 3 });
    const near = [[1, 0.6], [6, 0.6], [6, 3.2]] as const;
    const back = climbAlong(tower(), 0, near, [0, 0, 0], [[12, 3.2]], 3.16, 0.6);
    expect(back.kept).toBe(1);
    expect(back.points[0]).toEqual([6, 0.6]);
    expect(refused(tower(), [near[0], ...back.points], [0, ...back.levels])).toBe('accepté');
    // Un point déjà monté reste où l'auteur l'a mis.
    expect(climbAlong(tower(), 0, near, [0.5, 0, 0], [[12, 3.2]], 3.16, 0.6).kept).toBeGreaterThan(1);
  });

  it('propose les sols du bâtiment par leur nom', () => {
    expect(levelOptions(tower(), 0).find(item => item.level === 3.16)?.name).toBe('sol « Étage 1 »');
    expect(levelOptions(perched(), 0).find(item => item.level === 3)?.name).toBe('sol de « loge »');
    expect(topLevel(perched(), 0)).toBeCloseTo(6 - 0.34);
    // Sans pièce haute, rien de plus qu'avant au-delà de 2,5 m.
    const flat = floorPlanSchema.parse({ version: 1, doors: [], height: 2.6, rooms: [room('seule', 0, 6)] } as never);
    expect(Math.max(...levelOptions(flat, 0).map(item => item.level))).toBeLessThanOrEqual(2.5);
  });

  it('R-01 roule du sol du hall à la pièce d’étage, et redescend', async () => {
    const { plan } = laid(tower(), [[1, 2], [9.4, 2], [12, 2]], [0, 3.16, 3.16]);
    expect(await drive(plan)).toBe(true);
    expect(await drive(plan, true)).toBe(true);
  });

  it('R-01 roule jusqu’à une pièce posée en hauteur, et fait un tour complet en montant', async () => {
    expect(await drive(laid(perched(), [[1, 2], [9.4, 2], [12, 2]], [0, 3, 3]).plan)).toBe(true);
    const turn = laid(perched(), [[1, 1], [9, 1], [9, 3.2], [2, 3.2], [2, 0.8]], [0, 1.5, 1.8, 3, 3.2]).plan;
    expect(await drive(turn)).toBe(true);
    expect(await drive(turn, true)).toBe(true);
  });

  it('passe au-dessus des marches d’une porte, pas à travers', () => {
    const plan = (level: number) => floorPlanSchema.parse({ ...perched(), rooms: [room('salle', 0, 10, { height: 6 }), room('loge', 10, 5, { elevation: 1.5 })], doors: [{ id: 'haut', x: 10, z: 2, kind: 'passage', width: 1, climb: true }],
      ducts: [{ id: 'conduit-1', points: [[8.5, 0.6], [8.5, 3.4]], levels: [level, level], rampless: [true, true] }] } as never);
    expect(checkFloorPlan(plan(1))).toEqual(['Le conduit 1 passe sur la rampe ou les marches d’une porte.']);
    expect(checkFloorPlan(plan(3))).toEqual([]);
  });

  it('« À vérifier » sait qu’un conduit mène à la pièce d’étage, et pas à celle qu’il survole', () => {
    const plan = tower();
    const duct = { id: 'conduit-1', points: [[1, 2], [9.3, 2], [12, 2]], levels: [0, 3.16, 3.16], incline: true };
    const names = (ducts: unknown[]) => roomsOutOfReach(roomSchema.parse(floorPlanRoom(floorPlanSchema.parse({ ...plan, ducts }), 'tour', 'Tour'))).map(found => typeof found === 'string' ? found : JSON.stringify(found)).join(' ');
    expect(names([])).toMatch(/chambre/);
    expect(names([duct])).not.toMatch(/chambre/);
    expect(names([duct])).toMatch(/reserve/);
  });

  it('« À vérifier » sait qu’un conduit trop raide se descend sans se remonter', () => {
    const base = tower();
    const steep = { id: 'conduit-1', points: [[5.6, 2], [9.3, 2], [12, 2]], levels: [0, 3.16, 3.16], incline: true };
    const names = (spawn?: [number, number, number]) => {
      const room = roomSchema.parse(floorPlanRoom(floorPlanSchema.parse({ ...base, ducts: [steep] }), 'tour', 'Tour'));
      return roomsOutOfReach(spawn ? { ...room, spawn } : room).map(found => found.id);
    };
    // From the hall, nothing climbs to the bedroom; from the bedroom, R-01 slides down to the hall.
    expect(names()).toContain('chambre');
    expect(names([12, 3.16, 3])).toEqual(['reserve']);
  });

  it('le parcours du joueur ne remonte pas un conduit trop raide ; il le descend', () => {
    const base = tower();
    const steep = { id: 'conduit-1', points: [[5.6, 2], [9.3, 2], [12, 2]], levels: [0, 3.16, 3.16], incline: true };
    const made = (ducts: unknown[] = [steep]) => roomSchema.parse(floorPlanRoom(floorPlanSchema.parse({ ...base, ducts }), 'tour', 'Tour'));
    const visited = (room: Room) => levelJourney(room)!.rooms.filter(item => item.step !== undefined).map(item => item.id);
    expect(visited(made())).not.toContain('chambre');
    const down = { ...made(), spawn: [12, 3.16, 3] as [number, number, number] };
    expect(visited(down)[0]).toBe('chambre');
    expect(visited(down)).toHaveLength(2);
  });

  it('un bout de conduit en hauteur laisse sortir, et n’entre que qui a une rampe', () => {
    const plan = floorPlanSchema.parse({ version: 1, doors: [], height: 6, rooms: [room('haut', 0, 5), room('bas', 5, 5)],
      ducts: [{ id: 'conduit-1', points: [[1.5, 2], [4, 2], [7, 2]], levels: [3, 0, 0], incline: true, rampless: [true, true] }] } as never);
    const base = { ...floorPlanRoom(plan, 'e', 'E'), spawn: [1, 0, 3] as [number, number, number] };
    const steps = (made: Room) => levelJourney(made)!.rooms.map(item => [item.id, item.step]);
    const bare = roomSchema.parse(base);
    const ramp = roomSchema.parse({ ...base, entities: [...base.entities, { id: 'rampe', label: 'Rampe', position: [2.5, 0.25, 1], size: [3, 0.5, 1], color: '#888888', solid: false, shape: 'ramp', slope: '+x' }] });
    expect(steps(bare)).toEqual([['haut', 1], ['bas', undefined]]);
    expect(steps(ramp)).toEqual([['haut', 1], ['bas', 1]]);
    // « À vérifier » stays silent in doubt: the foot of the duct touches the first room.
    expect(roomsOutOfReach(bare)).toEqual([]);
  });

  it('un conduit raide relié à un autre reste ouvert dans les deux sens', () => {
    const base = tower();
    const steep = { id: 'conduit-1', points: [[5.6, 2], [9.3, 2], [12, 2]], levels: [0, 3.16, 3.16], incline: true };
    // A branch on its flat part, upstairs.
    const branch = { id: 'conduit-2', points: [[11, 2], [11, 3.4]], elevation: 3.16 };
    const plan = floorPlanSchema.parse({ ...base, ducts: [steep, branch] });
    expect(junctionAt(plan.ducts[1]!, 0, plan.ducts)?.duct.id).toBe('conduit-1');
    const tour = { ...roomSchema.parse(floorPlanRoom(base, 'tour', 'Tour')), floorPlan: plan };
    expect(roomsOutOfReach(tour).map(item => item.id)).not.toContain('chambre');
  });

  it('le jeu garde la hauteur d’une pièce posée en l’air', () => {
    const room = roomSchema.parse(floorPlanRoom(perched(), 'perche', 'Perché'));
    expect(gameLevel(room).room.floorPlan?.rooms.find(item => item.id === 'loge')?.elevation).toBe(3);
  });
});
