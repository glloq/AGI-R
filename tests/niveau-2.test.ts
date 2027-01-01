import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { checkFloorPlan, roomAtPoint } from '../src/content/floor-plan';
import { handIssues } from '../src/content/level-checks';
import { niveau2Room } from '../src/content/maps/niveau-2';
import { COURSE_LIMITS, LEVEL_3_CODE, niveau2Plan } from '../src/content/maps/niveau-2/commun';
import { BOOTH, CHART, HIGH_WORD, SLOTS } from '../src/content/maps/niveau-2/21-optique';
import { CLERK, HATCH } from '../src/content/maps/niveau-2/24-bilan';
import { cell, HURDLES, LEG_1, LEG_2, LINE_1, LINE_2, RETURNS, START } from '../src/content/maps/niveau-2/23-sport';
import { PADS, PET, SIMONE } from '../src/content/maps/niveau-2/26-simone';
import { buttonX, CHANGED, MOTIF, SIGNS } from '../src/content/maps/niveau-2/22-memoire';
import { exitWords } from '../src/content/exit-words';
import { freshHistory } from '../src/content/player-history';
import { floorPlanSchema, type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { routeSchema } from '../src/content/route-schema';
import { withRobotStart } from '../src/apps/robot-settings';
import { intersectBox } from '../src/core/segment';
import { robotSight } from '../src/runtime/photo-sight';
import { inspectable } from '../src/runtime/affordance';
import type { WorldAction } from '../src/runtime/world-snapshot';
import { World } from '../src/runtime/world';
import { drive, settle } from './complexe-kit';
import { heardTracks } from './heard-music';

/** Level 2 (docs/198): its document, then the level played from the airlock to the door of level 03. */
const room = niveau2Room();
const direct = roomSchema.parse(withRobotStart(room, 'direct'));
const start = () => {
  const world = new World(direct);
  world.useHistory({ ...freshHistory(), plays: 1 });
  return world;
};
const said = (world: World) => world.zia.state.posts.map(post => post.text ?? '').join('\n');
const open = (world: World, id: string) => world.active(`plan-door-${id}`);
const memo = (world: World, id: string) => world.snapshot().reactions!.memories[id];
const course = (world: World) => memo(world, 'course');
/** R-01 goes to (x, z) by itself: near enough says the way is free. */
const goes = (world: World, ...route: [number, number][]) => { drive(world, route); const [x, z] = route.at(-1)!; return Math.hypot(world.player[0] - x, world.player[2] - z) < 0.3; };
const place = (world: World, x: number, z: number) => { world.player[0] = x; world.player[2] = z; };
const type = (world: World, text: string, seconds = 4) => { expect(world.apply({ type: 'zia-type', text, to: 'zia' } as WorldAction), text).toBe(true); settle(world, seconds); };
/** Behind the partition to see what changed, and back at the desk. */
const lookAgain = (world: World) => {
  expect(goes(world, [10.9, 12.3], [8.6, 12.3], [8.6, 9.8])).toBe(true); settle(world, 1);
  expect(goes(world, [8.6, 12.3], [10.9, 12.3], [13.9, 12.6])).toBe(true); settle(world, 3);
};
/** Answers the last question of ZIA with a choice. */
const choose = (world: World, label: string) => {
  const post = [...world.zia.state.posts].reverse().find(item => item.choices)!;
  expect(world.apply({ type: 'zia-answer', seq: post.seq, choice: post.choices!.findIndex(choice => choice.label === label) }), label).toBe(true);
  settle(world, 4);
};
const mode = (world: World, wanted: 'compact' | 'tall') => { if (world.body.mode !== wanted) expect(world.apply({ type: 'mode', mode: wanted })).toBe(true); settle(world, 0.6); };
const photo = (world: World) => world.apply({ type: 'photo', content: { images: [], throwRatio: 1.2, aspect: 4 / 3 } } as unknown as WorldAction);
const press = (world: World, name: string) => {
  expect(goes(world, [buttonX(SIGNS.indexOf(name as never)), 12.95]), name).toBe(true);
  world.heading = Math.PI;
  expect(world.apply({ type: 'interact', entity: `touche-${name}` }), name).toBe(true);
  settle(world, 0.6);
};

const welcome = (world: World) => { expect(goes(world, [2.6, 2.9])).toBe(true); settle(world, 10); };
const sight = (world: World) => {
  expect(goes(world, [5, 2.9], [9.8, 2.9], [10.6, 1.5])).toBe(true);
  settle(world, 6);
  for (const word of ['obeir', 'PRODUIRE', 'Sourire']) type(world, word);
};
const memory = (world: World) => {
  expect(goes(world, [10.6, 1.5], [11.15, 5.6], [11.15, 7.8])).toBe(true);
  settle(world, 8);
  mode(world, 'tall');
  for (const name of MOTIF) press(world, name);
  settle(world, 1);
  expect(goes(world, [13.9, 12.6], [10.9, 12.3], [8.6, 12.3], [8.6, 9.8])).toBe(true);
  settle(world, 2);
  expect(photo(world)).toBe(true);
  expect(goes(world, [8.6, 12.3], [10.9, 12.3], [13.9, 12.6])).toBe(true);
  settle(world, 9);
  lookAgain(world);
  choose(world, `Place ${CHANGED}`);
  settle(world, 6);
};
type Points = readonly (readonly [number, number])[];
/** Drives along a line as a player does: aims a little further on it, holds the boost while about straight; stops when `end` says so. */
const follow = (world: World, line: Points, end: () => boolean, boost = true, ahead = 12) => {
  const points = line.slice(1).flatMap(([x, z], i) => { const [fx, fz] = line[i]!, n = Math.ceil(Math.hypot(x - fx, z - fz) / 0.05); return Array.from({ length: n }, (_, k) => [fx + (x - fx) * (k + 1) / n, fz + (z - fz) * (k + 1) / n] as const); });
  let at = 0;
  for (let tick = 0; tick < 1500 && !end(); tick++) {
    const far = (i: number) => Math.hypot(points[i]![0] - world.player[0], points[i]![1] - world.player[2]);
    for (let i = at; i < Math.min(points.length, at + 40); i++) if (far(i) < far(at)) at = i;
    const [x, z] = points[Math.min(points.length - 1, at + ahead)]!;
    const wanted = Math.atan2(world.player[0] - x, world.player[2] - z), error = Math.atan2(Math.sin(wanted - world.heading), Math.cos(wanted - world.heading));
    world.drive(Math.abs(error) > 1.1 ? 0 : 1, Math.max(-1, Math.min(1, -error * 3)), 1 / 30, boost && Math.abs(error) < 0.6);
  }
};
/** The line a player takes: the corners cut a little, close round the barriers. */
const race = (leg: readonly (readonly [number, number])[], cut = 0.3): Points => leg.flatMap((corner, k): [number, number][] => {
  const [x, z] = cell(corner), before = leg[k - 1], after = leg[k + 1];
  if (!before) return [];
  const [px, pz] = cell(before), [nx, nz] = after ? cell(after) : [x, z];
  const inside = (Math.sign(px - x) + Math.sign(nx - x)) * cut, deep = (Math.sign(pz - z) + Math.sign(nz - z)) * cut;
  return [after ? [x + inside, z + deep] : [x, z]];
});
const SPRINT: Points = [[START.x, START.z], ...HURDLES.map(([x, side]) => [x, side === 'n' ? 17.35 : 16.65] as const), ...race(LEG_1)];
/** The way back once the cones are out of the way. */
const CLEARED: Points = [cell(LEG_2[0]!), ...race(LEG_2, 0.2), [2, 19]];
/** The ways to run it with the cones standing: straight at them, between them on either side, or pushing the middle one just far enough to turn round it. */
const THROUGH: readonly Points[] = [CLEARED, ...[0.34, -0.34].map((side): Points => [[23, 19], [22.7, 22.7], [20, 23 + side], [17.3, 23 + side], [16.7, 21.3], [14, 21 + side], [11.3, 21 + side], [11.3, 22.7], [4.7, 22.7], [4.7, 19], [2, 19]]),
  ...[0.1, 0.35].map(cut => [...race(LEG_2, cut), [2, 19]] as Points).map((line): Points => [[23, 19], ...line]),
  ...[15, 16, 16.6].map((far): Points => [[23, 19], [22.7, 22.9], [far, 23], [17.2, 22.7], [17, 21.2], [far - 6, 21], [11.2, 21.3], [11.3, 22.7], [4.7, 22.7], [4.7, 19], [2, 19]])];
/** Where the cones stand once moved. */
const moved = (world: World) => (world.snapshot() as { blocks?: Record<string, readonly number[]> }).blocks ?? {};
/** R-01 pushes the middle cone of each row straight on, into the recess, and comes back to the stop. */
const clear = (world: World) => expect(([[22.7, 23], [14.8, 23], [17, 23], [17, 21], [8.8, 21], [11, 21], [17, 21], [17, 23], [22.7, 23], [23, 19]] as [number, number][]).filter(point => !goes(world, point)), 'dégager').toEqual([]);
/** On the mark, facing the straight, until the green light. */
const mark = (world: World) => { expect(goes(world, [1, 15.4], [1, 17], [START.x, START.z])).toBe(true); world.heading = -Math.PI / 2; settle(world, 2.7); expect(course(world)).toBe(1); };
/** From the mark to the stop. */
const sprint = (world: World, boost = true, line = SPRINT) => { mark(world); follow(world, line, () => world.player[0] > 22.3 && world.player[2] > 18.65, boost); settle(world, 0.8); };
const slalom = (world: World, line = CLEARED, boost = true, ahead = 20) => { follow(world, line, () => world.player[0] < 3.4 || course(world) === 0, boost, ahead); settle(world, 0.3); };
/** Straight back along the first row, round its barriers. */
const BACK: [number, number][] = [[10.2, 17.46], [8.1, 16.54], [6, 17.46], [3.6, 17]];
const sport = (world: World) => {
  expect(goes(world, [12.4, 11], [11, 12.8], [11, 15])).toBe(true);
  settle(world, 9);
  // Warming up: round the first leg, the cones pushed aside, and back to the mark.
  drive(world, [...BACK].reverse()); drive(world, LINE_1.slice(2)); clear(world); drive(world, [...LINE_1.slice(5)].reverse()); drive(world, BACK);
  sprint(world);
  slalom(world);
  expect(course(world)).toBe(3);
  mode(world, 'compact');
  expect(goes(world, [2, 20.2], [2, 22.5])).toBe(true);
  settle(world, 2);
};

describe('Niveau 02 · Qualification', { timeout: 30_000 }, () => {
  it('a un plan sans défaut, des tracés valides et tient dans les limites', () => {
    expect(checkFloorPlan(floorPlanSchema.parse(niveau2Plan()))).toEqual([]);
    for (const route of room.routes ?? []) expect(routeSchema.safeParse(route).success, route.id).toBe(true);
    expect(room.entities.length).toBeLessThan(560);
    expect(handIssues(room)).toEqual([]);
  });

  it('ne donne rien à lire avec E : les mires se lisent à l’œil', () => {
    expect(room.entities.filter(inspectable).map(entity => entity.id)).toEqual([]);
  });

  it('garde la camisole, ne fait parler que ZIA (CLERK n’a pas de voix) et donne le mot de greg pour le niveau 03', () => {
    expect(room.settings?.trainee).toBe(true);
    expect(JSON.stringify([room.reactions, room.dialogues, room.entities])).not.toMatch(/"who":/);
    expect(LEVEL_3_CODE).toBe('DÉPANNER');
  });

  it('aucun meuble n’en traverse un autre', () => {
    const flat = (entity: Entity) => ['zone', 'decal', 'light', 'door'].includes(entity.mechanism?.type ?? '') || entity.structure !== undefined || entity.id.startsWith('plan-') || Math.min(...entity.size) <= 0.015;
    const things = room.entities.filter(entity => entity.solid && !flat(entity));
    const crossed = things.flatMap((a, index) => things.slice(index + 1).filter(b =>
      ([0, 1, 2] as const).every(axis => (a.size[axis] + b.size[axis]) / 2 - Math.abs(a.position[axis] - b.position[axis]) > 0.025)).map(b => `${a.id} × ${b.id}`));
    expect(crossed).toEqual([]);
  });

  it('à l’ouverture de la capsule, R-01 lève la tête tout seul (greg, 2026-12-27)', () => {
    const world = new World(room);
    world.apply({ type: 'capsule-start' });
    settle(world, 4);
    expect(world.body.aim[1]).toBeCloseTo(0, 5);
    // Out of the box, it stands up by itself, and may fold again.
    expect(world.body.mode).toBe('compact');
    expect(goes(world, [2.2, 2.9])).toBe(true);
    settle(world, 1);
    expect(world.body.mode).toBe('tall');
    mode(world, 'compact');
    settle(world, 1);
    expect(world.body.mode).toBe('compact');
  });

  it('se joue du sas au conduit de CLERK', () => {
    const world = start();
    expect(['camera', 'boost'].map(id => world.can(id as 'camera'))).toEqual([false, false]);
    expect(open(world, 'test-04')).toBe(false);
    welcome(world);
    expect(open(world, 'test-04')).toBe(true);
    sight(world);
    expect([open(world, 'test-05'), open(world, 'test-06'), world.can('camera')]).toEqual([true, false, false]);
    memory(world);
    expect([world.can('camera'), open(world, 'test-06'), world.can('boost')]).toEqual([true, true, false]);
    sport(world);
    expect([world.can('boost'), open(world, 'resultats')]).toEqual([true, true]);
    expect(goes(world, [2.5, 23.4], [2.5, 25])).toBe(true);
    settle(world, 9);
    expect(world.stats.state.values.objectives).toBe(5);
    // CLERK looks busy, checks the file, then opens the hatch: a short wait, never a refusal.
    expect(world.active(HATCH)).toBe(false);
    expect(goes(world, [2, 27.4])).toBe(true);
    let wait = 0;
    while (!world.active(HATCH) && wait < 15) { settle(world, 0.5); wait += 0.5; }
    expect(wait).toBeGreaterThanOrEqual(3);
    expect(wait).toBeLessThan(12);
    expect(said(world)).toContain('instructions légèrement moins élémentaires');
    expect(goes(world, [4.1, 28], [4.1, 29.2])).toBe(true);
    expect(world.takeWalkedExit()).toBeUndefined();
    // Driving down the duct ends the level; only its end table gives the solution, said to be undefined for now.
    let taken: string | undefined;
    for (let i = 0; i < 200 && !taken; i++) { world.step(0, 1, 1 / 30); taken = world.takeWalkedExit()?.id; }
    expect(taken).toBe(`${CLERK}-sortie`);
    expect(exitWords(world.room.entities.find(entity => entity.id === taken))?.answer).toBe('DÉPANNER');
    // The duct goes on in front of R-01, which is stopped there and can drive back out (greg, 2026-12-27).
    for (let i = 0; i < 90; i++) world.drive(1, 0, 1 / 30);
    expect(world.player[2]).toBeLessThan(32.6);
    expect(goes(world, [4.1, 29], [4.1, 27.8])).toBe(true);
  });

  it('test 04 : rien ne passe la barrière de la planche à lire de loin, ni replié, ni relevé, ni en sautant (greg, 2026-12-26)', () => {
    for (const kind of ['compact', 'tall'] as const) for (const [from, to] of [[[11.7, 1.4], [14.5, 1.4]], [[11.8, 0.5], [14.5, 0.5]], [[11.8, 2.5], [14.5, 2.5]], [[11.7, 3.77], [14.5, 3.77]], [[11.7, 5.86], [14.5, 5.86]]] as [number, number][][]) {
      const world = start();
      place(world, ...from!);
      mode(world, kind);
      for (const leap of [false, true]) {
        if (leap) world.apply({ type: 'jump', power: 1 } as WorldAction);
        expect(goes(world, to!), `${kind} ${from} ${leap}`).toBe(false);
        expect(world.player[0]).toBeLessThan(CHART.barrier);
      }
    }
  });

  it('test 04 : le mot de la planche 2 ne se voit que cou sorti, de près ; pas de saut dans la salle (greg, 2026-12-27)', () => {
    const world = start();
    const panels = room.routes!.filter(route => route.id.startsWith('cabine')).flatMap(route => route.bodies ?? []);
    expect(panels.length).toBeGreaterThan(8);
    /** Whether the eye sees the middle of the word: the straight line meets no panel of the booth. */
    const sees = () => {
      const { eye } = robotSight(world, { height: world.body.head, yaw: 0, pitch: 0, roll: 0 }), to: [number, number, number] = [BOOTH.back - 0.01, HIGH_WORD.y, SLOTS.high[0]];
      return !panels.some(({ position, size }) => intersectBox(eye, to, [...position], [...size]) !== null);
    };
    const look = (x: number) => { place(world, x, SLOTS.high[0]); world.heading = -Math.PI / 2; return sees(); };
    const everywhere = Array.from({ length: 36 }, (_, k) => BOOTH.front - 0.24 - k * 0.2);
    place(world, 9, 3.77); settle(world, 1);
    expect(world.can('jump')).toBe(false);
    for (const kind of ['compact', 'tall'] as const) { mode(world, kind); expect(everywhere.filter(look), kind).toEqual([]); }
    // The neck out: seen up close, and with a notch to spare.
    place(world, 12.1, 3.77);
    for (let k = 0; k < 4; k++) expect(world.apply({ type: 'head', direction: 1 })).toBe(true);
    expect([12.15, 12.05].map(look)).toEqual([true, true]);
    world.apply({ type: 'head', direction: 1 });
    expect([12.15, 12, 11.85].map(look)).toEqual([true, true, true]);
    expect(look(9)).toBe(false);
    place(world, 11, 15); settle(world, 1);
    expect(world.can('jump')).toBe(true);
  });

  it('SIMONE : R-01 pousse les touches avec la tête, se trompe, recommence et gagne ; rien ne l’oblige à y passer (greg, 2026-12-27)', () => {
    const world = start();
    place(world, 6, 12.5);
    expect(goes(world, [4.6, 12.5])).toBe(true);
    const state = () => memo(world, 'simone-etat'), until = (wanted: number) => { let t = 0; while (state() !== wanted && t++ < 40) settle(world, 0.5); expect(state()).toBe(wanted); };
    /** Rolls to the pad until its frame stops R-01, then back to the middle of the bay. */
    const push = (k: number) => {
      const { zone: [x0, x1, z0, z1] } = PADS[k]!, side = k === 0 || k === 3, z = (z0 + z1) / 2, x = side ? 4.05 : (x0 + x1) / 2;
      drive(world, [[4.05, side ? 12.5 : z], side ? [x, k === 0 ? 13.6 : 11.4] : [3.2, z]], () => world.active(`zone-simone-${PADS[k]!.id}`));
      expect(world.active(`zone-simone-${PADS[k]!.id}`), PADS[k]!.id).toBe(true);
      settle(world, 0.2);
      expect(goes(world, [4.15, side ? 12.5 : z], [4.4, 12.5])).toBe(true);
    };
    const tune = () => Array.from({ length: memo(world, 'simone-longueur') as number }, (_, k) => memo(world, `simone-note-${k + 1}`) as number);
    until(2);
    push((tune()[0]! + 1) % 4);
    settle(world, 0.5);
    expect(state()).toBe(1);
    for (let length = SIMONE.from; length <= SIMONE.to; length++) {
      until(2);
      expect(tune()).toHaveLength(length);
      for (const k of tune()) push(k);
      settle(world, 1);
    }
    until(3);
    settle(world, 5);
    expect(goes(world, [6.5, 12.5], [8, 12.5])).toBe(true);
    settle(world, 0.5);
    expect(state()).toBe(0);
  });

  it('test 06 : le slalom ne se traverse pas en ligne droite', () => {
    for (const z of [17.9, 18.4, 20, 20.5]) {
      const world = start();
      place(world, 16.8, z);
      expect(goes(world, [6.2, z]), `z ${z}`).toBe(false);
    }
  });

  it('chaque porte condamnée est sur un mur extérieur, sans rien qui l’ouvre (greg, 2026-12-27)', () => {
    const plan = room.floorPlan!, doors = plan.doors.filter(door => door.id.startsWith('decor-'));
    expect(doors).toHaveLength(7);
    for (const { id, x, z } of doors) {
      const beside = (dx: number, dz: number) => roomAtPoint(plan, x + dx, 1, z + dz) !== undefined;
      expect(beside(0, 0.4) !== beside(0, -0.4) || beside(0.4, 0) !== beside(-0.4, 0), id).toBe(true);
      expect(room.entities.find(entity => entity.id === `plan-door-${id}`)).toMatchObject({ solid: true });
      expect(room.entities.find(entity => entity.id === `plan-door-${id}`)!.mechanism, id).toBeUndefined();
    }
  });

  it('Z-PET : salue R-01 dans la réserve, répond à E, et dort pendant que SIMONE joue (greg, 2026-12-27)', () => {
    const world = start();
    place(world, 6.4, 12.5);
    settle(world, 1);
    expect(goes(world, [5, 11.2], [5, 10.1])).toBe(true);
    settle(world, 1);
    expect(world.active(PET.id)).toBe(true);
    world.heading = 0;
    expect(world.apply({ type: 'interact', entity: PET.id })).toBe(true);
    expect(goes(world, [5, 11.2], [4.9, 12.5])).toBe(true);
    settle(world, 1);
    expect([memo(world, 'simone-etat'), world.active(PET.id)]).toEqual([1, false]);
    // R-01 gone, SIMONE rests and the toy is awake again for the next visit.
    expect(goes(world, [6.5, 12.5], [8.2, 12.5])).toBe(true);
    settle(world, 1);
    expect(memo(world, 'simone-etat')).toBe(0);
    expect(goes(world, [6.4, 12.5], [5.6, 11.2], [5, 10.1])).toBe(true);
    settle(world, 1);
    expect(world.active(PET.id)).toBe(true);
  });

  it('test 04 : une erreur, puis le mot d’une autre planche, ne bloquent rien', () => {
    const world = start();
    welcome(world);
    goes(world, [5, 2.9], [9.8, 2.9], [10.6, 1.5]);
    settle(world, 6);
    type(world, 'bonjour');
    expect(said(world)).toContain('réglez votre zoom');
    type(world, 'sourire');
    expect(said(world)).toContain('Sur une autre planche');
    expect(memo(world, 'acuite-1')).toBe(false);
    // Answered from anywhere: R-01 may go back and look.
    goes(world, [11.4, 2]);
    for (const word of ['obéir', 'produire', 'sourire']) type(world, word);
    expect(open(world, 'test-05')).toBe(true);
  });

  it('le tableau des scores est à plat sur le mur est des résultats (greg, 2026-12-27)', () => {
    const [x, , z] = room.entities.find(entity => entity.id === 'ecran-scores')!.position, [w, , d] = room.entities.find(entity => entity.id === 'ecran-scores')!.size;
    expect(w).toBeLessThan(0.05);
    expect(d).toBeGreaterThan(1);
    // Against the face of the wall (x 4.92), clear of the screen of ZIA.
    expect(x + w / 2).toBeCloseTo(4.915, 2);
    expect(z - d / 2).toBeGreaterThan(26.2 + 0.6);
  });

  it('test 05 : la leçon de photo commence devant les symboles et finit à la première photo (greg, 2026-12-27)', () => {
    const world = start(), taught = () => world.capabilities.isTaught('camera');
    place(world, 13.9, 12.4);
    settle(world, 2);
    expect([world.can('camera'), taught()]).toEqual([true, false]);
    place(world, 8.6, 9.8);
    settle(world, 0.5);
    expect(taught()).toBe(true);
    // Kept in the save of the game.
    expect(world.snapshot().capabilityStates?.taught).toEqual(['camera']);
    expect(photo(world)).toBe(true);
    settle(world, 0.2);
    expect([taught(), memo(world, 'photo-capture')]).toEqual([false, true]);
    // Taken before the signs, the photo makes the lesson useless.
    const quick = start();
    place(quick, 13.9, 12.4);
    settle(quick, 2);
    expect(photo(quick)).toBe(true);
    settle(quick, 0.2);
    place(quick, 8.6, 9.8);
    settle(quick, 0.5);
    expect(quick.capabilities.isTaught('camera')).toBe(false);
  });

  it('test 05 : une erreur au pupitre remet la combinaison à zéro, et la bonne passe ensuite', () => {
    const world = start();
    place(world, 12.5, 12);
    settle(world, 8);
    mode(world, 'tall');
    press(world, MOTIF[0]!); press(world, MOTIF[1]!);
    expect([memo(world, 'motif-rang'), world.active('motif-voyant-2')]).toEqual([2, true]);
    press(world, MOTIF[0]!);
    expect([memo(world, 'motif-rang'), world.active('motif-voyant-2')]).toEqual([0, false]);
    for (const name of MOTIF) press(world, name);
    expect(memo(world, 'motif-pass')).toBe(true);
    // Back without a photo: nothing changes behind the shutter, ZIA asks for one.
    goes(world, [10.9, 12.3], [8.6, 12.3], [8.6, 9.8]); settle(world, 2);
    goes(world, [8.6, 12.3], [10.9, 12.3], [13.9, 12.6]); settle(world, 2);
    expect(said(world)).toContain('sans photographie');
    expect(world.active(`piece-${CHANGED}`)).toBe(false);
    expect(photo(world)).toBe(true);
    settle(world, 9);
    expect(world.active(`piece-${CHANGED}`)).toBe(true);
    // ZIA asks once R-01 has been to look and is back at the desk: her question opens the phone.
    expect(world.zia.state.posts.some(item => item.choices)).toBe(false);
    lookAgain(world);
    choose(world, 'Place 2');
    expect(memo(world, 'inspection-pass')).toBe(false);
    choose(world, `Place ${CHANGED}`);
    expect(memo(world, 'inspection-pass')).toBe(true);
    settle(world, 4);
    expect(open(world, 'test-06')).toBe(true);
  });

  /** At the entrance of the sport room, the boost given. */
  const athlete = () => { const world = start(); place(world, 11, 15); settle(world, 9); return world; };
  const left = (world: World) => world.countdowns()[0]?.seconds;

  it('test 06 : le temps écoulé referme la porte, ouvre le retour, et la course se retente', () => {
    const world = athlete();
    expect(world.countdowns()).toEqual([]);
    // Its music (greg, 2027-01-01): calm before the start and after a failure, more at each stage of the race.
    expect(heardTracks(world)).toEqual(['Flûte']);
    mark(world);
    expect(heardTracks(world)).toEqual(['Basse', 'Flûte', 'Percussions']);
    follow(world, SPRINT, () => world.player[0] > 22.3 && world.player[2] > 18.65); settle(world, 0.8);
    expect(heardTracks(world)).toEqual(['Basse', 'Flûte', 'Percussions', 'Thème']);
    expect([course(world), world.active('porte-chrono'), world.active('portillon-retour-1')]).toEqual([2, true, false]);
    // A new countdown for the slalom, on the player's screen.
    expect(left(world)).toBeGreaterThan(COURSE_LIMITS[0][1] / 10 - 1);
    follow(world, CLEARED, () => world.player[0] < 19.5);
    settle(world, COURSE_LIMITS[0][1] / 10);
    expect([course(world), world.active('porte-chrono'), world.active('portillon-retour-1')]).toEqual([0, false, true]);
    expect(heardTracks(world)).toEqual(['Flûte']);
    expect(world.countdowns()).toEqual([]);
    // Open behind: the cones can be pushed away, then the way back to the mark is short and free.
    clear(world);
    expect(goes(world, [17, 23], [17, 21], [11, 21], [11, 17.3], ...BACK)).toBe(true);
    sprint(world);
    slalom(world);
    expect(course(world)).toBe(3);
    expect(world.active('porte-chrono')).toBe(true);
    expect(world.countdowns()).toEqual([]);
  });

  it('test 06 : où que soit R-01 quand le temps finit, il peut finir ou recommencer (greg, 2026-12-27)', () => {
    const ran = athlete();
    sprint(ran);
    const saved = JSON.parse(JSON.stringify(ran.snapshot()));
    const later = COURSE_LIMITS[0][1] / 10 + 1;
    for (const kind of ['compact', 'tall'] as const) {
      // Under the door, pressed against it, or just before it.
      for (const x of [5, 4.6, 4.3, 4.26, 4.2, 4.1, 4, 3.9, 3.7, 3.4]) for (const z of [18.6, 19, 19.4]) {
        const world = World.restore(direct, saved)!;
        place(world, x, z); mode(world, kind); settle(world, later);
        expect(course(world), `${kind} ${x} ${z}`).toBe(x < 4.28 ? 3 : 0);
        expect(world.active('porte-chrono')).toBe(x < 4.28);
        expect(World.restore(direct, JSON.parse(JSON.stringify(world.snapshot()))), 'la partie se recharge').toBeDefined();
        if (x < 4.28) { expect(goes(world, [2.4, 19])).toBe(true); mode(world, 'compact'); expect(goes(world, [2, 20.2], [2, 22.5])).toBe(true); }
        else {
          // Pushing on the shut door does not open it; the way back does.
          expect(goes(world, [3, 19])).toBe(false);
          expect(course(world)).toBe(0);
          expect(goes(world, [5, 19], [5, 17], [3.6, 17])).toBe(true);
        }
      }
      // Rolling through while it shuts, a tenth of a second at a time.
      for (let early = -12; early <= 6; early++) {
        const world = World.restore(direct, saved)!;
        place(world, 5.1, 19); mode(world, kind); world.heading = Math.PI / 2;
        for (let i = 0; i < 700 && course(world) === 2 && (memo(world, 'chrono') as number) < COURSE_LIMITS[0][1] + early; i++) world.step(0, 0, 1 / 30);
        for (let i = 0; i < 40; i++) world.drive(1, 0, 1 / 30, true);
        settle(world, 0.5);
        expect(course(world), `${kind} ${early}`).toBe(world.player[0] < 4 ? 3 : 0);
      }
    }
  });

  it('test 06 : sans accélérer, même sans faute, le sprint ne passe pas ; après trois échecs le temps s’allonge (greg, 2026-12-26)', () => {
    const world = athlete();
    for (let k = 0; k < 3; k++) {
      sprint(world, false, LINE_1);
      expect([course(world), memo(world, 'course-echecs')]).toEqual([0, k + 1]);
      expect(goes(world, [world.player[0], 17], [12.6, 17], ...BACK)).toBe(true);
    }
    mark(world);
    expect(left(world)).toBeGreaterThan(COURSE_LIMITS[0][0] / 10 + 0.5);
  });

  it('test 06 : les plots barrent la course ; les pousser la libère, et ils restent où ils sont (greg, 2026-12-27)', () => {
    const ran = athlete();
    sprint(ran);
    expect(ran.can('jump')).toBe(false);
    const saved = JSON.parse(JSON.stringify(ran.snapshot()));
    // However R-01 goes at them, the clock wins, until the sixth failure at least.
    for (const kind of ['tall', 'compact'] as const) for (const boost of [true, false]) for (const [k, line] of THROUGH.entries()) {
      const world = World.restore(direct, { ...saved, reactions: { ...saved.reactions, memories: { ...saved.reactions.memories, 'course-echecs': 3, 'chrono-limite': COURSE_LIMITS[1][1] } } })!;
      mode(world, kind); world.heading = Math.PI;
      if (k < 5) slalom(world, line, boost);
      else { drive(world, line.slice(1), () => course(world) === 0 || world.player[0] < 3.4); settle(world, 0.3); }
      expect(course(world), `${kind} ${boost} ${k}`).toBe(0);
      expect(world.can('jump')).toBe(true);
    }
    const world = World.restore(direct, saved)!;
    settle(world, COURSE_LIMITS[0][1] / 10 + 1);
    expect(said(world)).toContain('Les plots sont là pour votre sécurité');
    clear(world);
    let before = moved(world);
    expect(before['cone-2']![0]).toBeLessThan(15.5);
    expect(before['cone-5']![0]).toBeLessThan(9.5);
    expect(goes(world, [17, 23], [17, 21], [11, 21], [11, 17.3], ...BACK)).toBe(true);
    before = moved(world);
    sprint(world);
    expect(moved(world)).toEqual(before);
    slalom(world);
    expect(course(world)).toBe(3);
    expect(world.can('jump')).toBe(true);
    expect(COURSE_LIMITS[0][1] - (memo(world, 'chrono') as number), 'marge (dixièmes)').toBeGreaterThan(8);
  });

  it('test 06 : traverser la zone STOP sans s’arrêter ne valide rien ; y revenir valide', () => {
    const world = athlete();
    mark(world);
    follow(world, [...SPRINT, [23, 21]], () => world.player[2] > 20.6);
    expect(course(world)).toBe(1);
    expect(goes(world, [23, 19])).toBe(true); settle(world, 0.8);
    expect(course(world)).toBe(2);
  });

  it('test 06 : le circuit est long, tourne souvent à angle droit, et rien ne le raccourcit (greg, 2026-12-27)', () => {
    const long = (line: Points) => line.slice(1).reduce((sum, [x, z], k) => sum + Math.hypot(x - line[k]![0], z - line[k]![1]), 0);
    expect(long(LINE_1) + long(LINE_2)).toBeGreaterThan(75);
    expect(LEG_1.length + LEG_2.length - 4).toBeGreaterThanOrEqual(18);
    // Gates shut (before the first start, and all along a run), no wall lets R-01 through, even jumping.
    const world = athlete();
    for (const kind of ['tall', 'compact'] as const) for (const [a, b] of RETURNS) for (const [from, to] of [[a, b], [b, a]] as const) {
      place(world, ...cell(from)); mode(world, kind);
      world.apply({ type: 'jump', power: 1 } as WorldAction);
      expect(goes(world, [...cell(to)] as [number, number]), `${from} → ${to}`).toBe(false);
    }
  });

  it('test 06 : une moitié de batterie suffit au niveau et à dix essais, et la recharge est près du départ (greg, 2026-12-27)', () => {
    expect(room.battery!.startPercent).toBe(50);
    const world = athlete(), full = world.body.charge!;
    sprint(world); clear(world); place(world, 23, 19); world.heading = Math.PI; slalom(world);
    expect((full - world.body.charge!) * 10).toBeLessThan(room.battery!.capacity * 0.5);
    const { position: [x, , z] } = room.entities.find(entity => entity.id === 'recharge-sport')!;
    expect(Math.hypot(x - START.x, z - START.z)).toBeLessThan(3);
  });

  it('le chronomètre ne dépend pas des images par seconde', () => {
    const time = (step: number) => {
      const world = start();
      place(world, 11, 15); settle(world, 9);
      goes(world, [1, 15.4], [1, 17], [START.x, START.z]); settle(world, 2.7);
      const from = memo(world, 'chrono') as number;
      for (let t = 0; t < 8; t += step) world.step(0, 0, step);
      return (memo(world, 'chrono') as number) - from;
    };
    expect(Math.abs(time(1 / 20) - time(1 / 60))).toBeLessThanOrEqual(2);
  });

  it('une partie rechargée garde les épreuves réussies, les capacités et les portes', () => {
    const world = start();
    welcome(world); sight(world); memory(world);
    const restored = World.restore(direct, JSON.parse(JSON.stringify(world.snapshot())))!;
    settle(restored, 1);
    expect([open(restored, 'test-05'), open(restored, 'test-06'), restored.can('camera'), memo(restored, 'test05-pass'), restored.active(`piece-${CHANGED}-bis`)]).toEqual([true, true, true, true, true]);
    sport(restored);
    expect(open(restored, 'resultats')).toBe(true);
  });
});
