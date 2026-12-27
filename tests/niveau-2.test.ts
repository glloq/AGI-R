import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { checkFloorPlan } from '../src/content/floor-plan';
import { handIssues } from '../src/content/level-checks';
import { niveau2Room } from '../src/content/maps/niveau-2';
import { COURSE_LIMITS, LEVEL_3_CODE, niveau2Plan, ROOMS } from '../src/content/maps/niveau-2/commun';
import { CHART } from '../src/content/maps/niveau-2/21-optique';
import { CLERK, HATCH } from '../src/content/maps/niveau-2/24-bilan';
import { PADS, SIMONE } from '../src/content/maps/niveau-2/26-simone';
import { buttonX, CHANGED, MOTIF, SIGNS } from '../src/content/maps/niveau-2/22-memoire';
import { exitWords } from '../src/content/exit-words';
import { freshHistory } from '../src/content/player-history';
import { floorPlanSchema, type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { routeSchema } from '../src/content/route-schema';
import { withRobotStart } from '../src/apps/robot-settings';
import { inspectable } from '../src/runtime/affordance';
import type { WorldAction } from '../src/runtime/world-snapshot';
import { World } from '../src/runtime/world';
import { drive, settle } from './complexe-kit';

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
  choose(world, `Place ${CHANGED}`);
  settle(world, 6);
};
type Points = readonly (readonly [number, number])[];
/** Drives along a line as a player does: aims a little further on it, holds the boost while about straight; stops when `end` says so. */
const follow = (world: World, line: Points, end: () => boolean, boost = true) => {
  const points = line.slice(1).flatMap(([x, z], i) => { const [fx, fz] = line[i]!, n = Math.ceil(Math.hypot(x - fx, z - fz) / 0.05); return Array.from({ length: n }, (_, k) => [fx + (x - fx) * (k + 1) / n, fz + (z - fz) * (k + 1) / n] as const); });
  let at = 0;
  for (let tick = 0; tick < 1500 && !end(); tick++) {
    const far = (i: number) => Math.hypot(points[i]![0] - world.player[0], points[i]![1] - world.player[2]);
    for (let i = at; i < Math.min(points.length, at + 40); i++) if (far(i) < far(at)) at = i;
    const [x, z] = points[Math.min(points.length - 1, at + 12)]!;
    const wanted = Math.atan2(world.player[0] - x, world.player[2] - z), error = Math.atan2(Math.sin(wanted - world.heading), Math.cos(wanted - world.heading));
    world.drive(Math.abs(error) > 1.1 ? 0 : 1, Math.max(-1, Math.min(1, -error * 3)), 1 / 30, boost && Math.abs(error) < 0.6);
  }
};
const SPRINT: Points = [[2.3, 15.65], [5, 15.6], [7.2, 15.05], [9.7, 16.2], [12.2, 15.05], [14, 15.4], [16.4, 15.6]];
/** Round the cones, one side then the other. */
const SLALOM: Points = [[16.4, 15.6], [16.75, 17], [16.55, 18], [15.9, 18.55], [15.4, 18.7], ...[13.65, 11.9, 10.15, 8.4, 6.65].flatMap((x, k) => [[x + 0.87, 19.2], [x, k % 2 ? 18.7 : 19.7]] as const), [5.8, 19.2], [3.5, 19.2]];
/** On the mark, facing the lane, until the green light. */
const mark = (world: World) => { expect(goes(world, [3.2, 15.65], [2.3, 15.65])).toBe(true); world.heading = -Math.PI / 2; settle(world, 2.3); expect(course(world)).toBe(1); };
/** From the mark to the stop in the zone. */
const sprint = (world: World, boost = true) => { mark(world); follow(world, SPRINT, () => world.player[0] > 16.05, boost); settle(world, 0.7); };
const slalom = (world: World) => { follow(world, SLALOM, () => world.player[0] < 4.4 || course(world) === 0); settle(world, 0.3); };
const sport = (world: World) => {
  expect(goes(world, [12.4, 11], [11.25, 12.8], [11.25, 15.2])).toBe(true);
  settle(world, 9);
  sprint(world);
  slalom(world);
  expect(course(world)).toBe(3);
  mode(world, 'compact');
  expect(goes(world, [2.5, 20.2], [2.5, 22.5])).toBe(true);
  settle(world, 2);
};

describe('Niveau 02 · Qualification', { timeout: 30_000 }, () => {
  it('a un plan sans défaut, des tracés valides et tient dans les limites', () => {
    expect(checkFloorPlan(floorPlanSchema.parse(niveau2Plan()))).toEqual([]);
    for (const route of room.routes ?? []) expect(routeSchema.safeParse(route).success, route.id).toBe(true);
    expect(room.entities.length).toBeLessThan(500);
    expect(handIssues(room)).toEqual([]);
  });

  it('ne donne rien à lire avec E : les mires se lisent à l’œil', () => {
    expect(room.entities.filter(inspectable).map(entity => entity.id)).toEqual([]);
  });

  it('garde la camisole, ne fait parler que ZIA (CLERK n’a pas de voix) et n’invente pas de code', () => {
    expect(room.settings?.trainee).toBe(true);
    expect(JSON.stringify([room.reactions, room.dialogues, room.entities])).not.toMatch(/"who":/);
    expect(LEVEL_3_CODE).toBe('À DÉFINIR');
  });

  it('aucun meuble n’en traverse un autre', () => {
    const flat = (entity: Entity) => ['zone', 'decal', 'light', 'door'].includes(entity.mechanism?.type ?? '') || entity.structure !== undefined || entity.id.startsWith('plan-') || Math.min(...entity.size) <= 0.015;
    const things = room.entities.filter(entity => entity.solid && !flat(entity));
    const crossed = things.flatMap((a, index) => things.slice(index + 1).filter(b =>
      ([0, 1, 2] as const).every(axis => (a.size[axis] + b.size[axis]) / 2 - Math.abs(a.position[axis] - b.position[axis]) > 0.025)).map(b => `${a.id} × ${b.id}`));
    expect(crossed).toEqual([]);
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
    expect(exitWords(world.room.entities.find(entity => entity.id === taken))?.answer).toBe('À DÉFINIR');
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

  it('chaque porte de décor est devant son mur', () => {
    const doors = room.entities.filter(entity => /^decor-[a-z-]+$/.test(entity.id) && !/-(cadre|nom)$/.test(entity.id));
    expect(doors.length).toBeGreaterThanOrEqual(7);
    const inside = ([x, , z]: readonly number[]) => Object.values(ROOMS).some(([x0, z0, w, d]) => x! > x0 + 0.075 && x! < x0 + w - 0.075 && z! > z0 + 0.075 && z! < z0 + d - 0.075);
    expect(doors.filter(door => !inside(door.position)).map(door => door.id)).toEqual([]);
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
    choose(world, 'Place 2');
    expect(memo(world, 'inspection-pass')).toBe(false);
    choose(world, `Place ${CHANGED}`);
    expect(memo(world, 'inspection-pass')).toBe(true);
    settle(world, 4);
    expect(open(world, 'test-06')).toBe(true);
  });

  /** At the entrance of the sport room, the boost given. */
  const athlete = () => { const world = start(); place(world, 11.25, 15.2); settle(world, 9); return world; };
  const left = (world: World) => world.countdowns()[0]?.seconds;

  it('test 06 : le temps écoulé referme la porte, ouvre le retour, et la course se retente', () => {
    const world = athlete();
    expect(world.countdowns()).toEqual([]);
    sprint(world);
    expect([course(world), world.active('porte-chrono'), world.active('portillon-retour')]).toEqual([2, true, false]);
    // A new countdown for the slalom, on the player's screen.
    expect(left(world)).toBeGreaterThan(COURSE_LIMITS[0][1] / 10 - 1);
    follow(world, SLALOM, () => world.player[0] < 6);
    settle(world, COURSE_LIMITS[0][1] / 10);
    expect([course(world), world.active('porte-chrono'), world.active('portillon-retour')]).toEqual([0, false, true]);
    expect(world.countdowns()).toEqual([]);
    // Shut in front, open behind: the way back to the mark is short and free.
    expect(goes(world, [4, 19.2])).toBe(false);
    expect(goes(world, [5.9, 18.4], [5.9, 16], [3.6, 15.65])).toBe(true);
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
      for (const x of [6, 5.6, 5.3, 5.26, 5.2, 5.1, 5, 4.9, 4.7, 4.4]) for (const z of [18.8, 19.2, 19.6]) {
        const world = World.restore(direct, saved)!;
        place(world, x, z); mode(world, kind); settle(world, later);
        expect(course(world), `${kind} ${x} ${z}`).toBe(x < 5.28 ? 3 : 0);
        expect(world.active('porte-chrono')).toBe(x < 5.28);
        expect(World.restore(direct, JSON.parse(JSON.stringify(world.snapshot()))), 'la partie se recharge').toBeDefined();
        if (x < 5.28) { expect(goes(world, [3.4, 19.2])).toBe(true); mode(world, 'compact'); expect(goes(world, [2.5, 20.2], [2.5, 22.5])).toBe(true); }
        else {
          // Pushing on the shut door does not open it; the way back does.
          expect(goes(world, [4, 19.2])).toBe(false);
          expect(course(world)).toBe(0);
          expect(goes(world, [5.9, 19.2], [5.9, 16], [3.6, 15.65])).toBe(true);
        }
      }
      // Rolling through while it shuts, a tenth of a second at a time.
      for (let early = -12; early <= 6; early++) {
        const world = World.restore(direct, saved)!;
        place(world, 6.1, 19.2); mode(world, kind); world.heading = Math.PI / 2;
        for (let i = 0; i < 700 && course(world) === 2 && (memo(world, 'chrono') as number) < COURSE_LIMITS[0][1] + early; i++) world.step(0, 0, 1 / 30);
        for (let i = 0; i < 40; i++) world.drive(1, 0, 1 / 30, true);
        settle(world, 0.5);
        expect(course(world), `${kind} ${early}`).toBe(world.player[0] < 5 ? 3 : 0);
      }
    }
  });

  it('test 06 : sans accélérer, même sans faute, le sprint ne passe pas ; après trois échecs le temps s’allonge (greg, 2026-12-26)', () => {
    const world = athlete();
    for (let k = 0; k < 3; k++) {
      sprint(world, false);
      expect([course(world), memo(world, 'course-echecs')]).toEqual([0, k + 1]);
      follow(world, [...SPRINT].reverse(), () => world.player[0] < 4);
    }
    mark(world);
    expect(left(world)).toBeGreaterThan(COURSE_LIMITS[0][0] / 10 + 0.5);
  });

  it('test 06 : traverser la zone STOP sans s’arrêter ne valide rien ; y revenir valide', () => {
    const world = athlete();
    mark(world);
    follow(world, [...SPRINT, [17.5, 15.6]], () => world.player[0] > 17.2);
    expect(course(world)).toBe(1);
    expect(goes(world, [16.4, 15.6])).toBe(true); settle(world, 0.8);
    expect(course(world)).toBe(2);
  });

  it('le chronomètre ne dépend pas des images par seconde', () => {
    const time = (step: number) => {
      const world = start();
      place(world, 11.25, 15.2); settle(world, 9);
      goes(world, [2.3, 15.65]); settle(world, 2.3);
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
