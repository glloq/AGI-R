// Passages trop petits pour la taille de R-01 : une seule règle (src/content/robot-passage.ts), tenue par le
// moteur (R-01 passe à la taille annoncée, plus un peu au-dessus), et dite dans « À vérifier ».
import { expect, test } from 'vitest';
import { checkFloorPlan, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { stairsShape, storeyElevation } from '../src/content/floor-plan-storeys';
import { levelReview, PASSAGE_ISSUES } from '../src/content/level-review';
import { passagesTooSmall, R01_BOX, robotPassages } from '../src/content/robot-passage';
import { floorPlanSchema, type FloorPlan, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { robotDimensions } from '../src/runtime/robot';
import { ROBOT_MODES } from '../src/runtime/robot-body';
import { World } from '../src/runtime/world';

type Point = readonly [number, number];
type Mode = 'compact' | 'humanoid';
const settings = (mode: Mode) => ({ robotModes: { allowed: [mode], start: mode } });

const ground = floorPlanSchema.parse(singleRoomPlan(14, 12));
const hall = ground.rooms[0]!;
const edge = hall.x + hall.width;
const doorPlan = (door: Record<string, unknown>) => floorPlanSchema.parse({
  ...ground, rooms: [hall, { ...hall, id: 'b', label: 'Atelier', x: edge }], doors: [{ id: 'd', x: edge, z: 0, ...door }],
});
const ductPlan = (duct: Record<string, unknown>) => floorPlanSchema.parse({ ...ground, ducts: [{ id: 'c', points: [[-3, 0], [3, 0]], ...duct }] });
const stairsPlan = (stairs: Record<string, unknown>, more: Record<string, unknown> = {}) => floorPlanSchema.parse({
  ...ground, storeys: [{ label: 'Bas' }, { label: 'Haut' }], rooms: [hall, { ...hall, id: 'haut', label: 'Haut', storey: 1 }],
  stairs: [{ id: 'e', x: -3, z: 0, direction: '+x', ...stairs }], ...more,
});

/** Drives R-01 at that size along the points; where it ends. */
function drive(plan: FloorPlan, scale: number, mode: Mode, route: readonly Point[]) {
  const made = floorPlanRoom(plan, 'passage', 'Passage');
  const world = new World(roomSchema.parse({ ...made, robotScale: scale, settings: { ...made.settings, ...settings(mode) } }));
  [world.player[0], world.player[2]] = route[0]!;
  for (const [x, z] of route.slice(1)) {
    for (let i = 0; i < 500; i++) {
      const [dx, dz] = [x - world.player[0], z - world.player[2]];
      const away = Math.hypot(dx, dz);
      if (away < 0.06) break;
      world.step(dx / away, dz / away, 1 / 30);
    }
  }
  return world.player;
}

/** The way up stairs: along each flight's middle line, from landing to landing. */
function wayUp(plan: FloorPlan): Point[] {
  const shape = stairsShape(plan, plan.stairs[0]!);
  const route: Point[] = [[-4.3, 0]];
  const half = plan.stairs[0]!.climber === 'human' ? 0.5 : 0.3;
  for (const { rect, slope } of shape.cage?.flights ?? []) {
    const [mx, mz] = [rect.x + rect.width / 2, rect.z + rect.depth / 2];
    const ends: Point[] = slope.endsWith('x') ? [[rect.x - half, mz], [rect.x + rect.width + half, mz]] : [[mx, rect.z - half], [mx, rect.z + rect.depth + half]];
    route.push(...(slope.startsWith('+') ? ends : ends.reverse()));
  }
  route.push([shape.top[0] + (shape.cage ? 0 : 0.8), shape.top[1]]);
  return route;
}

test('la boîte de R-01 est celle du moteur', () => {
  expect(R01_BOX.width).toBeCloseTo(2 * robotDimensions.radius, 9);
  for (const mode of ['compact', 'humanoid'] as const) expect(R01_BOX[mode]).toBeCloseTo(robotDimensions.height + ROBOT_MODES[mode].neck.min, 9);
});

const across: Point[] = [[edge - 1.5, 0], [edge + 1.5, 0]];
const through: Point[] = [[-4.5, 0], [4.5, 0]];
const cases: [string, FloorPlan, Mode][] = [
  ['une porte étroite', doorPlan({ width: 0.5 }), 'compact'],
  ['un passage bas', doorPlan({ kind: 'crawl', width: 0.7, height: 0.45, frame: 'wood' }), 'compact'],
  ['un conduit ordinaire', ductPlan({}), 'compact'],
  ['un conduit étroit et haut', ductPlan({ width: 0.5, height: 1 }), 'compact'],
  ['un escalier entre ses rambardes', stairsPlan({ width: 0.8 }), 'compact'],
  ['une cage en spirale', stairsPlan({ steps: 'spiral', turns: 4 }), 'compact'],
  ['une cage en lacets', stairsPlan({ steps: 'switchback', turns: 2 }), 'compact'],
  ['une spirale à marches humaines', stairsPlan({ steps: 'spiral', turns: 2, climber: 'human' }), 'humanoid'],
  ['des lacets à marches humaines', stairsPlan({ steps: 'switchback', turns: 2, climber: 'human' }), 'humanoid'],
];

test.each(cases)('le moteur suit la règle : %s', (_, plan, mode) => {
  expect(checkFloorPlan(plan)).toEqual([]);
  const passages = robotPassages({ floorPlan: plan, settings: settings(mode) as Room['settings'] });
  expect(passages).toHaveLength(1);
  const { kind, max } = passages[0]!;
  const passes = (scale: number) => {
    if (kind === 'stairs') return drive(plan, scale, mode, wayUp(plan))[1] > storeyElevation(plan, 1) - 0.05;
    const route = kind === 'door' ? across : through;
    return Math.abs(drive(plan, scale, mode, route)[0] - route[1]![0]) < 0.2;
  };
  expect(max).toBeGreaterThan(0.5);
  expect(max).toBeLessThan(1.9);
  expect(passes(max)).toBe(true);
  expect(passes(Math.min(2, max + 0.1))).toBe(false);
});

test('ascenseur et trappe : la plateforme, ou l’intérieur de la cabine', () => {
  const plan = stairsPlan({}, {
    stairs: [], hatches: [{ id: 't', storey: 1, x: 3, z: 3, width: 0.6, depth: 0.9 }],
    lifts: [{ id: 'l', storey: 1, x: 0, z: 0, width: 0.8, depth: 1 }, { id: 'k', storey: 1, x: 3, z: 0, width: 0.8, depth: 1, mode: 'auto', core: 'noyau' }],
  });
  expect(robotPassages({ floorPlan: plan }).map(({ kind, id, max }) => [kind, id, max])).toEqual([['lift', 'l', 1.95], ['lift', 'k', 1.72], ['hatch', 't', 1.45]]);
});

const reviewed = (plan: FloorPlan, robotScale?: number) => {
  const room = floorPlanRoom(plan, 'essai', 'Essai');
  return { room, lines: levelReview(robotScale ? { ...room, robotScale } : room).filter(item => item.text.includes('ne passe pas')) };
};

test('« À vérifier » nomme le passage et la taille maximale, sur l’objet à choisir', () => {
  const plan = doorPlan({ kind: 'door', width: 0.6 });
  expect(reviewed(plan).lines).toEqual([]);
  expect(reviewed(plan, 1.4).lines).toEqual([]);
  expect(reviewed(plan, 2).lines).toEqual([{ severity: 'warning', text: `R-01 à 200 % ne passe pas par la porte entre « ${hall.label} » et « Atelier » : 145 % au plus.`, entity: 'plan-door-d' }]);
  for (const other of [ductPlan({}), stairsPlan({ width: 0.8 }), stairsPlan({ steps: 'spiral' })]) {
    const { room, lines } = reviewed(other, 2);
    expect(lines).toHaveLength(1);
    expect(room.entities.some(entity => entity.id === lines[0]!.entity)).toBe(true);
  }
});

test('à la taille normale, rien n’est signalé, même un conduit volontairement trop bas', () => {
  expect(passagesTooSmall({ floorPlan: ductPlan({ height: 0.23 }) })).toEqual([]);
  expect(passagesTooSmall({ floorPlan: ductPlan({ height: 0.23 }), robotScale: 0.8 })).toHaveLength(1);
  expect(passagesTooSmall({ robotScale: 2 })).toEqual([]);
});

test('beaucoup de passages : les plus étroits d’abord, les autres comptés sur une ligne', () => {
  const ducts = Array.from({ length: PASSAGE_ISSUES + 2 }, (_, index) => ({ id: `c${index}`, points: [[-3, index - 4], [3, index - 4]], height: index === 5 ? 0.3 : 0.45 }));
  const { lines } = reviewed(floorPlanSchema.parse({ ...ground, ducts }), 2);
  expect(lines).toHaveLength(PASSAGE_ISSUES + 1);
  expect(lines[0]!.text).toContain('« c5 » : 100 % au plus');
  expect(lines.at(-1)!.text).toBe('R-01 à 200 % ne passe pas non plus par 2 autres passages : pour les passer tous, 100 % au plus.');
});
