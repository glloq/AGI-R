// Lot CONDUITS-24 (docs/117 § 25, greg 2026-12-29 « montrer tous les types de conduits… gérer tous les cas
// possibles ») : la carte « Conduits », et R-01 au volant dans chacun de ses conduits.
import { describe, expect, it } from 'vitest';
import { withAccessAtStart } from '../src/content/duct-access';
import { checkFloorPlan, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { ductLook } from '../src/content/floor-plan-ducts';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { conduitsRoom, DUCTS, SIGNS, UPSTAIRS as UP } from '../src/content/maps/conduits';
import { floorPlanSchema, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { ductBoxesFor, ductShells, MAX_DUCT_BOXES } from '../src/rendering/room-mask';
import { World } from '../src/runtime/world';

type Way = readonly (readonly [number, number])[];
const map = roomSchema.parse(conduitsRoom());

/** R-01 au volant (chenilles, adhérence, tapis) d'un point à l'autre : où il finit, et s'il est arrivé. */
function drive(from: readonly [number, number, number], way: Way, { seconds = 25, room = map, near = 0.15 }: { seconds?: number; room?: Room; near?: number } = {}) {
  const world = new World(room);
  [world.player[0], world.player[1], world.player[2]] = from;
  const lead = (index: number) => Math.atan2(world.player[0] - way[index]![0], world.player[2] - way[index]![1]);
  world.heading = lead(0);
  let next = 0;
  for (let i = 0; i < seconds * 30 && next < way.length; i++) {
    if (Math.hypot(way[next]![0] - world.player[0], way[next]![1] - world.player[2]) < near) {
      next++;
      continue;
    }
    const off = lead(next) - world.heading;
    const error = Math.atan2(Math.sin(off), Math.cos(off));
    world.drive(Math.abs(error) > 0.2 ? 0 : 1, Math.max(-1, Math.min(1, -4 * error)), 1 / 30);
  }
  return { arrived: next === way.length, x: world.player[0], y: world.player[1], z: world.player[2] };
}

describe('la carte « Conduits »', () => {
  it('montre tous les habillages, les deux gabarits, tous les intérieurs ; chaque conduit a son nom au-dessus de l’entrée', () => {
    expect(checkFloorPlan(map.floorPlan!)).toEqual([]);
    expect(storeyElevation(map.floorPlan!, 1)).toBeCloseTo(UP);
    expect(new Set(DUCTS.map(duct => duct.look ?? 'alu'))).toEqual(new Set(['alu', 'galva', 'painted', 'inox', 'rust', 'stone', 'brick']));
    for (const duct of DUCTS) expect(ductLook(duct), duct.id).toBeDefined();
    expect(new Set(DUCTS.map(duct => duct.height ?? 0.34))).toEqual(new Set([0.34, 0.6]));
    expect(new Set(DUCTS.map(duct => duct.fill ?? 'none'))).toEqual(new Set(['none', 'cables', 'pipes', 'both']));
    const named = new Set(SIGNS.map(([id]) => id));
    // Un embranchement se voit avec le conduit qu'il rejoint.
    expect(DUCTS.filter(duct => !named.has(duct.id)).map(duct => duct.id)).toEqual(['large-branche']);
  });

  it('tient dans le masque de lumière d’une carte graphique courante', () => {
    expect(ductShells(map.entities).length).toBeLessThanOrEqual(MAX_DUCT_BOXES);
    expect([ductBoxesFor(224), ductBoxesFor(1024)]).toEqual([32, MAX_DUCT_BOXES]);
  });
});

describe('R-01 dans chaque conduit', () => {
  it.each<[string, [number, number, number], Way, number?]>([
    ['monte, à plat, descend', [7.2, 0, 3], [[23, 3]]],
    ['le même à l’envers', [22.8, 0, 3], [[7, 3]]],
    ['grand gabarit et coudes', [9.2, 0, 4.8], [[13, 4.8], [13, 6.5], [21.5, 6.5]]],
    ['tapis et virages relevés', [9.2, 0, 8.2], [[19, 8.2], [19, 9.8], [22.4, 9.8]], 0.25],
    ['branche à tapis', [14.4, 0, 11], [[14.4, 8.2], [19, 8.2], [19, 9.8], [22.4, 9.8]], 0.25],
    ['branche à l’équerre', [18, 0, 15], [[18, 11.6], [26, 11.6]]],
    ['du réseau dans sa branche en pente, sortie en hauteur', [7.2, 0, 11.6], [[12, 11.6], [12, 14], [7.4, 14]]],
    ['pont au-dessus du réseau', [23.5, 0, 6.6], [[23.5, 15.7]]],
    ['conduit sous la gaine', [1.2, 0, 6], [[9, 6]]],
    ['montée à l’étage sur le tapis', [27, 0, 14.6], [[27, 17.6], [15, 17.6], [15, 14.6]], 0.3],
    ['toboggan', [12, UP, 1], [[12, -1.6], [24.6, -1.6], [24.6, 1]]],
    ['le plus large et sa branche', [1.6, UP, 10.4], [[8, 10.4], [8, 15]]],
  ])('%s : traversé', (_, from, way, near) => {
    expect(drive(from, way, near ? { near } : {}).arrived).toBe(true);
  });

  it('les trappes s’ouvrent selon son niveau d’accès', () => {
    const at = (level: number) => drive([11, 0, 1.3], [[23, 1.3]], { seconds: 14, room: withAccessAtStart(map, level) });
    expect([0, 1, 2].map(level => Math.floor(at(level).x))).toEqual([15, 18, 20]);
    expect(at(3).arrived).toBe(true);
  });

  it('culs-de-sac : arrêté par le ventilateur, refoulé par la pente huilée, emporté par le téléporteur', () => {
    expect(drive([1.5, 0, 1.5], [[1.5, -3]], { seconds: 8 }).z).toBeGreaterThan(-1.8);
    expect(drive([3.7, 0, 1.5], [[3.7, -4]], { seconds: 8 }).y).toBeLessThan(0.3);
    expect(drive([5.9, 0, 1.5], [[5.9, -3.6]], { seconds: 5 }).z).toBeGreaterThan(11);
  });

  it('chutes : le piège, le trou, le trou noir et la gaine droite', () => {
    // La grille piège ne cède que dans un sens ; dans l'autre, c'est le trou d'après qui l'attend.
    expect(drive([27.3, 0, 1], [[27.3, 9.4]], { seconds: 9 })).toMatchObject({ arrived: true, y: 0 });
    expect(drive([27.3, 0.9, 11.8], [[27.3, 9.5]], { seconds: 6 })).toMatchObject({ arrived: true, y: 0 });
    expect(drive([0.7, 0, 9], [[7, 9]], { seconds: 4 }).x).toBeGreaterThan(20);
    expect(drive([1.4, UP, 6], [[7, 6]], { seconds: 8 }).y).toBeLessThan(0.1);
  });

  it('sans retour : le tapis contre lui, et la pente trop raide', () => {
    expect(drive([15, UP, 14.6], [[15, 17.6], [27, 17.6]], { seconds: 12 }).x).toBeLessThan(16);
    expect(drive([24.6, 0, 1], [[24.6, -1.6], [12, -1.6]], { seconds: 15 }).y).toBeLessThan(0.5);
  });
});

it('une bouche se passe en longeant la paroi : le cadre n’accroche plus', () => {
  const plan = floorPlanSchema.parse({ ...singleRoomPlan(10, 6), ducts: [{ id: 'c', points: [[0, 2.925], [0, 6]], capped: [false, true] }] });
  const base = floorPlanRoom(plan, 'bouche', 'Bouche');
  const room = roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } });
  for (const x of [-0.1, 0.1]) expect(drive([x, 0.01, 5], [[x, 1.5]], { room, seconds: 8 }).arrived, `${x}`).toBe(true);
});

describe('ce que les conduits ne savent pas faire, avec la raison donnée à l’auteur (docs/117 § 25)', () => {
  const ROOM = singleRoomPlan(16, 10, 5).rooms[0]!;
  const flat = { id: 'a', points: [[-5, 0], [5, 0]] };
  const reasons = (ducts: object[], more: object = {}) => checkFloorPlan(floorPlanSchema.parse({ ...singleRoomPlan(16, 10, 5), ducts, ...more })).join(' ');
  it.each<[string, object[], string, object?]>([
    ['deux gabarits qui se rejoignent', [flat, { id: 'b', points: [[0, 3], [0, 0]], height: 0.6 }], 'même hauteur intérieure'],
    ['deux largeurs qui se rejoignent', [flat, { id: 'b', points: [[0, 3], [0, 0]], width: 1 }], 'même largeur'],
    ['une branche qui arrive à une autre hauteur', [flat, { id: 'b', points: [[0, 3], [0, 0]], elevation: 0.2 }], 'autre hauteur'],
    ['deux conduits qui se croisent à la même hauteur', [flat, { id: 'b', points: [[0, 3], [0, -3]] }], 'croise un autre conduit'],
    ['une branche sur une pente', [{ ...flat, levels: [0, 1.5], incline: true, capped: [false, true] }, { id: 'b', points: [[0, 4], [0, 0]], elevation: 0.75 }], 'sur sa pente'],
    ['une pente de plus de 72°', [{ id: 'a', points: [[-1, 0], [1, 0]], levels: [0, 4.4], incline: true, capped: [false, true] }], 'trop raide'],
    ['une ouverture sur une pente', [{ ...flat, levels: [0, 1.5], incline: true, capped: [false, true], openings: [{ side: 0, at: 5, face: 'top', grate: true }] }], 'partie à plat'],
    ['une trappe intérieure sur une pente', [{ ...flat, levels: [0, 1.5], incline: true, capped: [false, true], hatches: [{ n: 1, side: 0, at: 5 }] }], 'droite et à plat'],
    ['un ventilateur sur une pente', [{ ...flat, levels: [0, 1.5], incline: true, capped: [false, true], fans: [0] }], 'côté à plat'],
    ['un conduit à travers une porte à battant', [{ id: 'a', points: [[0, 3], [0, -3]] }], 'battant', { rooms: [{ ...ROOM, id: 'n', x: -5, z: -5, width: 10, depth: 5 }, { ...ROOM, id: 's', x: -5, z: 0, width: 10, depth: 5 }], doors: [{ id: 'p', x: 0, z: 0, kind: 'door' }] }],
    ['un téléporteur entre deux aspects', [{ ...flat, capped: [false, true] }, { id: 'b', points: [[-5, 3], [5, 3]], look: 'rust' }], 'aspect différent', { portals: [{ id: 't', from: 'a', to: 'b', fromEnd: 1, at: [0, 3] }] }],
  ])('%s', (_, ducts, reason, more) => {
    expect(reasons(ducts, more)).toContain(reason);
  });
});
