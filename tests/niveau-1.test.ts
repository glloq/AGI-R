import { isLevelEnd } from '../src/content/unseen-volumes';
import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { checkFloorPlan } from '../src/content/floor-plan';
import { niveau1Room } from '../src/content/maps/niveau-1';
import { niveau1Plan, WAY_OUT_DUCT } from '../src/content/maps/niveau-1/commun';
import { CALL_AFTER } from '../src/content/maps/niveau-1/00-stockage';
import { TABLE } from '../src/content/maps/niveau-1/02-formes';
import { COURSE, GATE, LANDINGS, LIFT_UP, PARTITION, PIT, TRIPS, WHEEL, WHEEL_STOPS } from '../src/content/maps/niveau-1/03-mobilite';
import { QUIET, SHUT, STAND } from '../src/content/maps/niveau-1/04-observation';
import { exitWords } from '../src/content/exit-words';
import { freshHistory } from '../src/content/player-history';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { hasRoomSight } from '../src/content/room-sight-rule';
import { routeSchema } from '../src/content/route-schema';
import { withRobotStart } from '../src/apps/robot-settings';
import { robotTarget } from '../src/runtime/action-spots';
import { inspectable } from '../src/runtime/affordance';
import type { WorldAction } from '../src/runtime/world-snapshot';
import { climb } from '../src/runtime/jump-reach';
import { World } from '../src/runtime/world';
import { drive, settle } from './complexe-kit';
import { heardTracks } from './heard-music';

/** The hatch CLERK opens in the cupboard. */
const HATCH = `plan-duct-${WAY_OUT_DUCT}-hatch-1`;
/** Level 1 (docs/183): its document, then the level played from the store to the duct of level 02. */
const room = niveau1Room();
const direct = roomSchema.parse(withRobotStart(room, 'direct'));
/** Played from the lane of the store; `plays`: this one included; the battery as the capsule leaves it. */
const start = (plays = 1) => {
  const world = new World({ ...direct, battery: { ...direct.battery!, startPercent: 100 } });
  world.useHistory({ ...freshHistory(), plays });
  return world;
};
const said = (world: World) => world.zia.state.posts.map(post => post.text ?? '').join('\n');
/** Lets time pass; the questions of the interview get their first answer. */
const talk = (world: World, seconds: number) => {
  const answered = new Set<number>();
  for (let i = 0; i < seconds * 30; i++) {
    world.step(0, 0, 1 / 30);
    for (const post of world.zia.state.posts) if (post.choices && !answered.has(post.seq)) { answered.add(post.seq); world.apply({ type: 'zia-answer', seq: post.seq, choice: 0 }); }
  }
};
const say = (world: World, text: string) => { expect(world.apply({ type: 'zia-type', text, to: 'noir' } as WorldAction)).toBe(true); talk(world, 4); };
/** R-01 goes to (x, z) by itself: near enough says the way is free. */
const goes = (world: World, ...route: [number, number][]) => { drive(world, route); const [x, z] = route.at(-1)!; return Math.hypot(world.player[0] - x, world.player[2] - z) < 0.3; };

const interview = (world: World) => { expect(goes(world, [4.5, 4.5], [7, 4.5], [12, 4.5], [17.9, 4.4])).toBe(true); };
const standUp = (world: World) => {
  expect(world.apply({ type: 'mode', mode: 'tall' })).toBe(false);
  goes(world, [17.5, 1.2]);
  expect(world.apply({ type: 'interact', entity: 'disquette-tete' })).toBe(true);
  talk(world, 0.5);
  expect(world.apply({ type: 'mode', mode: 'tall' })).toBe(true);
  talk(world, 1);
};
/** Waits for the piece behind the line, then pushes it straight on into the middle hole. */
const push = (world: World) => {
  goes(world, [24.8, 6]);
  talk(world, 1.5);
  goes(world, [27.15, 6], [26.4, 6]);
};
const sort = (world: World) => {
  expect(goes(world, [18.6, 4.5], [18.8, 6], [22, 6])).toBe(true);
  talk(world, 5);
  for (let piece = 0; piece < 3; piece++) push(world);
  talk(world, 6);
};
/** The floppy in the lane, right behind the door: E takes it, the jump works at once. */
const takeJump = (world: World) => {
  expect(world.interactables()[0]?.id).toBe('disquette-saut');
  expect(world.can('jump')).toBe(false);
  expect(world.apply({ type: 'interact', entity: 'disquette-saut' })).toBe(true);
  talk(world, 0.5);
  expect(world.can('jump')).toBe(true);
  // Taken in, the floppy is no cargo: nothing stays written on the screen.
  expect(world.cargoCount).toBe(0);
};
/** Down the slide, through the jump room by its floor and out by leaning on the swing doors. */
const leave = (world: World) => {
  expect(goes(world, [25.2, 7.6], [25.2, 9.8], [25, 10.6])).toBe(true);
  takeJump(world);
  expect(goes(world, [25, 11.4], [23.6, 11.4], [23.6, 15], [21.4, 15], [18.5, 15])).toBe(true);
};
/** Onto the round: it takes R-01 near its middle, and turns it. */
const stand = (world: World) => { goes(world, [17.6, 15.2], [15, 15.2]); talk(world, 1); expect(Math.hypot(world.player[0] - STAND.at[0], world.player[2] - STAND.at[1])).toBeLessThan(0.45); };
/** Off the stand, by the west side, to the ceremony. */
const party = (world: World) => goes(world, [13.4, 15], [11, 15], [6, 15]);

describe('Niveau 01 · Recrutement', { timeout: 30_000 }, () => {
  it('a un plan sans défaut, des tracés valides et des pièces dessinées à la demande', () => {
    expect(checkFloorPlan(floorPlanSchema.parse(niveau1Plan()))).toEqual([]);
    for (const route of room.routes ?? []) expect(routeSchema.safeParse(route).success, route.id).toBe(true);
    expect(hasRoomSight(room)).toBe(true);
    // Dressed (06-habillage.ts), it nears the 800 objects a level may hold.
    expect(room.entities.length).toBeLessThan(790);
  });

  it('affiches, panneaux et flèches ne proposent aucune lecture (greg, 2026-12-25)', () => {
    expect(room.entities.filter(inspectable).map(entity => entity.id)).toEqual([]);
  });

  it('R-01 resté dans sa capsule, ZIA l’appelle au haut-parleur entre 2 et 5 secondes ; s’il part, elle se tait', () => {
    const stays = new World(room);
    expect(stays.apply({ type: 'capsule-start' })).toBe(true);
    settle(stays, CALL_AFTER - 0.2);
    expect(stays.capsules.starting).toBeUndefined();
    expect(stays.zia.state.posts).toEqual([]);
    settle(stays, 0.5);
    expect(stays.zia.state.posts).toMatchObject([{ via: 'speaker', speaker: 'voix-stockage' }]);
    expect(said(stays)).toContain('dans la pièce suivante');
    expect(CALL_AFTER).toBeGreaterThanOrEqual(2);
    expect(CALL_AFTER).toBeLessThanOrEqual(5);
    const leaves = new World(room);
    leaves.apply({ type: 'capsule-start' });
    settle(leaves, 1.8);
    goes(leaves, [2.5, 4.5]);
    settle(leaves, 5);
    expect(said(leaves)).toBe('');
  });

  it('replié, en vue du robot, E prend la disquette', () => {
    const world = new World(direct);
    interview(world); talk(world, 45);
    goes(world, [17.5, 1.2]);
    expect(world.body.mode).toBe('compact');
    expect(world.can('camera')).toBe(false);
    expect(robotTarget(world, world.interactables())?.id).toBe('disquette-tete');
    expect(world.apply({ type: 'interact', entity: 'disquette-tete' })).toBe(true);
  });

  it('la fosse laisse libre le sol qui mène à la sortie, et celui sous un bord de chaque palier', () => {
    const inside = (x: number, z: number) => PIT.some(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
    for (const { id, at: [x, z], w, d } of [...LANDINGS, COURSE.at(-1)!]) {
      const beside = [[x - w / 2 - 0.3, z], [x + w / 2 + 0.3, z], [x, z - d / 2 - 0.3], [x, z + d / 2 + 0.3]] as const;
      expect(beside.some(([px, pz]) => !inside(px, pz)), id).toBe(true);
    }
    for (const [x, z] of [[25, 11], [23.6, 12], [23.6, 15], [21, 15], [20.9, 17.2], [34.8, 20], [30, 24], [24.4, 20], [28, 14.4]] as const) expect(inside(x, z)).toBe(false);
    const low = room.entities.filter(({ id, solid, position: [x, y, z], size: [w, h, d], mechanism }) => solid && !mechanism && id !== 'plan-floor-mobilite' && y - h / 2 < 0.5 &&
      PIT.some(([x0, x1, z0, z1]) => x + w / 2 > x0 && x - w / 2 < x1 && z + d / 2 > z0 && z - d / 2 < z1));
    expect(low.map(entity => entity.id).sort()).toEqual(['plateau-1', 'plateau-2']);
  });

  it('chaque étape des sauts se franchit, une au moins demande le saut chargé, et aucune ne se saute', () => {
    /** The deck at both ends of its trip: [x0, x1, z0, z1, top]. */
    const places = COURSE.map(({ id, at: [x, z], w, d, top }) => {
      const trip = id === 'monte-charge' ? [[0, LIFT_UP, 0]] : id === 'roue-1' ? WHEEL_STOPS : TRIPS[id] ?? [];
      return [[0, 0, 0], ...trip].map(([dx, dy, dz]) => ({ x0: x + dx! - w / 2, x1: x + dx! + w / 2, z0: z + dz! - d / 2, z1: z + dz! + d / 2, top: top + dy! }));
    });
    const how = (from: number, to: number) => {
      const ways = places[from]!.flatMap(a => places[to]!.map(b => climb(Math.max(0, b.top - a.top), Math.hypot(Math.max(0, b.x0 - a.x1, a.x0 - b.x1), Math.max(0, b.z0 - a.z1, a.z0 - b.z1)))));
      return (['walk', 'hop', 'charged'] as const).find(way => ways.includes(way)) ?? 'none';
    };
    const steps = COURSE.slice(1).map(({ id }, k) => [id, how(k, k + 1)] as const);
    // From a springboard, its throw takes R-01 up.
    expect(steps.filter(([, way]) => way === 'none').map(([id]) => id)).toEqual(['tremplin-2', 'palier-4']);
    expect(steps.filter(([, way]) => way === 'charged').map(([id]) => id)).toContain('marche-3');
    const cuts = COURSE.flatMap(({ id }, from) => COURSE.slice(from + 2).filter((_, k) => how(from, from + 2 + k) !== 'none').map(to => `${id} → ${to.id}`));
    expect(cuts).toEqual([]);
  });

  it('garde la camisole, et ne fait parler que ZIA et Rouge', () => {
    expect(room.settings?.trainee).toBe(true);
    const voices = new Set([...JSON.stringify([room.reactions, room.dialogues, room.entities]).matchAll(/"who":"(\w+)"/g)].map(match => match[1]));
    expect([...voices]).toEqual(['noir']);
  });

  it('la batterie se remplit dans la capsule de départ', () => {
    const world = new World(room);
    const before = world.body.level;
    world.apply({ type: 'capsule-start' });
    settle(world, 6);
    expect(world.body.level).toBeGreaterThan(before);
  });

  it('se joue de la capsule à la trappe du niveau 02', () => {
    const world = start();
    interview(world);
    talk(world, 45);
    expect(said(world)).toContain('amélioration la moins coûteuse');
    standUp(world);
    sort(world);
    expect(said(world)).toContain('C’est suspect');
    leave(world);
    // Nothing starts before R-01 is on the stand.
    talk(world, 20);
    expect(said(world)).toContain('Sur l’estrade');
    expect(said(world)).toContain('Sans monter');
    expect(world.active('projecteur-3')).toBe(false);
    stand(world);
    talk(world, 14);
    expect(['projecteur-1', 'projecteur-2', 'projecteur-3'].every(id => world.active(id))).toBe(true);
    expect(world.musicOn('tension')).toBe(true);
    expect(said(world)).toContain('Votre contrat dépend de ce que vous allez écrire');
    // The round turned R-01 to the screen, then went up with it.
    expect(world.heading).toBeCloseTo(0, 1);
    expect(world.player[1]).toBeCloseTo(STAND.top + STAND.rise, 1);
    // Shut in: the swing doors no longer give way.
    expect(goes(world, [17.6, 15.2], [19, 15], [21, 15])).toBe(false);
    say(world, 'la plante verte');
    expect(world.musicOn('tension')).toBe(false);
    expect(party(world)).toBe(true);
    talk(world, 1);
    expect(world.scoreBoardRows(world.room.entities.find(entity => entity.id === 'videoprojecteur')!)?.length).toBeGreaterThan(5);
    talk(world, 40);
    expect(goes(world, [1.5, 15], [1.5, 19], [1.5, 20.6])).toBe(true);
    talk(world, 2);
    expect(said(world)).toContain('contrat le plus long');
    // CLERK does not look up at once: a few seconds, its display still says it is busy, the hatch stays shut.
    expect(world.clerk('clerk-depart')!.phase).toBe('work');
    expect(goes(world, [1.7, 21.3])).toBe(true);
    talk(world, 1);
    expect(world.clerk('clerk-depart')!.text).toBe('OCCUPE');
    expect(world.active(HATCH)).toBe(false);
    talk(world, 7);
    expect(world.active(HATCH)).toBe(true);
    expect(world.stats.state.values.objectives).toBe(6);
    // The view stays on CLERK while it shows the hatch, then waves R-01 off; then R-01 is free.
    talk(world, 5);
    expect(said(world)).toContain('repliez-vous');
    expect(world.takeWalkedExit()).toBeUndefined();
    expect(goes(world, [1.7, 20.9], [2.3, 20.9])).toBe(true);
    expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    talk(world, 1);
    let taken: string | undefined;
    for (let i = 0; i < 200 && !taken; i++) { world.step(1, 0, 1 / 30); taken = world.takeWalkedExit()?.id; }
    expect(taken).toBe('clerk-depart-sortie');
    // Once: staying on it does not end the level again.
    world.step(0, 0, 1 / 30);
    expect(world.takeWalkedExit()).toBeUndefined();
    // Nothing shows the way out; the duct goes on round a corner, where R-01 cannot go (greg, 2026-12-26).
    expect(isLevelEnd(room.entities.find(entity => entity.id === 'clerk-depart-sortie')!)).toBe(true);
    expect(room.entities.find(entity => entity.id === 'clerk-depart-bout')!.mesh?.hidden).toBe(true);
    expect(goes(world, [8.3, 20.9])).toBe(false);
    expect(world.player[0]).toBeLessThan(7.1);
    // Straight on for ten metres before it: from there, no end in sight. And the way back stays free (greg, 2026-12-27).
    expect(niveau1Plan().ducts!.find(duct => duct.id === WAY_OUT_DUCT)!.points[1]![0] - 7.1).toBeGreaterThan(10);
    expect(goes(world, [4, 20.9], [1.7, 20.9])).toBe(true);
    // Only the end table gives the answer: nothing on the walls does any more.
    expect(exitWords(room.entities.find(entity => entity.id === taken))?.answer).toBe('NIVEAU SUIVANT');
    expect(JSON.stringify([room.reactions, room.entities.filter(entity => entity.id !== taken)]).toLowerCase()).not.toContain('niveau suivant');
  });

  it('commence à 50 % de batterie, assez pour une partie très lente sans recharge ; la tête se lève seule (greg, 2026-12-27)', () => {
    const battery = room.battery!;
    expect(battery.startPercent).toBe(50);
    // Three quarters of an hour with the lamp on, 900 m rolled, 300 rad turned, 100 actions.
    const slow = 45 * 60 * (battery.idlePerSecond! + battery.lampPerSecond!) + 900 * battery.perMetre! + 300 * battery.perRadian! + 100 * battery.perAction!;
    expect(slow).toBeLessThan(battery.capacity * 0.5);
    const world = start();
    world.apply({ type: 'capsule-start' });
    talk(world, 3);
    expect(world.body.aim[1]).toBeCloseTo(0, 5);
  });

  it('la trappe du conduit reste fermée tant que CLERK n’a pas tamponné', () => {
    const world = start();
    world.player[0] = 2.2; world.player[2] = 20.9;
    world.apply({ type: 'mode', mode: 'compact' });
    // Less than CLERK takes to stamp: the room is so small that it sees R-01 at once.
    let ticks = 0;
    drive(world, [[4.2, 20.9]], () => ++ticks > 120);
    expect(world.active(HATCH)).toBe(false);
    expect(world.player[0]).toBeLessThan(2.8);
  });

  it('le tri réussi, ZIA montre la porte suivante, à gauche en revenant des trous, et la rappelle à qui reste là (greg, 2026-12-26)', () => {
    const world = start();
    interview(world); talk(world, 45); standUp(world); sort(world);
    expect(said(world)).toContain('à votre gauche, au bout du toboggan rouge');
    // Heading west, back from the holes: left is the south, where the door is.
    const door = world.room.entities.find(entity => entity.id === 'plan-door-porte-mobilite')!;
    expect(door.position[2]).toBeGreaterThan(world.player[2] + 1);
    expect(world.active(door.id)).toBe(true);
    expect(said(world)).not.toContain('plus besoin de vous');
    talk(world, 30);
    expect(said(world)).toContain('plus besoin de vous');
  });

  it('la cloison cache la sortie depuis l’entrée ; la borne fait seulement parler ZIA (greg, 2026-12-26)', () => {
    const at = (id: string) => room.entities.find(entity => entity.id === id)!;
    const [, , doorZ] = at('plan-door-passage-direct').position;
    // From the entrance and from the first step, every line to the door meets the partition.
    for (const [x, z] of [[25, 10.6], [25, 11.4]] as const) for (const edge of [doorZ - 0.55, doorZ + 0.55]) {
      const met = z + (edge - z) * (x - PARTITION.x) / (x - 20);
      expect(met).toBeGreaterThan(PARTITION.z0);
      expect(met).toBeLessThan(PARTITION.z1);
    }
    const world = start();
    interview(world); talk(world, 45); standUp(world); sort(world);
    expect(goes(world, [25.2, 7.6], [25.2, 9.8], [25, 10.6])).toBe(true);
    takeJump(world);
    // Passing by says nothing.
    expect(goes(world, [25, 11.4], [23.6, 11.4], [23.6, 13.6])).toBe(true);
    talk(world, 3);
    expect(said(world)).not.toContain('Cette borne');
    expect(goes(world, [23.9, 12.3], [23.3, 12.3])).toBe(true);
    talk(world, 3);
    expect(said(world)).toContain('Cette borne ne fait pas partie du test');
    expect(world.interactables().map(entity => entity.id)).toContain('borne');
    const objectives = world.stats.state.values.objectives;
    /** Some time at the cabinet, then away: she speaks once the window of the game is shut. */
    const visit = (win = false) => {
      goes(world, [23.9, 12.3], [23.3, 12.3]);
      talk(world, 9);
      if (win) expect(world.apply({ type: 'answer', entity: 'borne', text: 'traversée' })).toBe('accepted');
      const before = said(world);
      expect(goes(world, [24, 12.3])).toBe(true);
      talk(world, 3);
      return said(world).slice(before.length);
    };
    expect(visit()).toContain('cela améliore vos réflexes');
    expect(visit()).toContain('productivité reste à zéro');
    expect(visit(true)).toContain('L’entreprise garde les réflexes');
    expect(visit()).toBe('');
    expect(world.stats.state.values.objectives).toBe(objectives);
    expect(goes(world, [23.9, 12.3], [23.6, 15], [21.4, 15], [18.5, 15])).toBe(true);
  });

  it('sans boost : R-01 ne l’a pas dans ce niveau (greg, 2026-12-26)', () => {
    expect(start().can('boost')).toBe(false);
  });

  it('une pièce qui tombe sur R-01 ne reste pas en l’air une fois qu’il est parti (greg, 2026-12-26)', () => {
    const world = start();
    interview(world); talk(world, 45); standUp(world);
    expect(goes(world, [18.6, 4.5], [18.8, 6], [22, 6])).toBe(true);
    talk(world, 5);
    const cube = world.room.entities.find(entity => entity.id === 'piece-cube')!;
    const height = () => world.position(cube)[1] - cube.size[1] / 2;
    // It comes down as soon as R-01 is behind the line; R-01 rushes under it.
    goes(world, [24.6, 6]);
    for (let i = 0; i < 300 && !(height() < 1.94 && height() > 1); i++) world.step(0, 0, 1 / 30);
    world.player[0] = 25.75;
    talk(world, 2);
    expect(height()).toBeGreaterThan(TABLE.top + 0.3);
    world.player[0] = 24.8;
    talk(world, 2);
    expect(height()).toBeCloseTo(TABLE.top, 2);
  });

  it('l’arrêt d’urgence du test 1 ne s’atteint qu’en sautant ; ZIA le commente trois fois et rien ne se bloque', () => {
    const world = start();
    interview(world); talk(world, 45); standUp(world); sort(world);
    /** A full leap under the button; E as soon as it can be reached. */
    const hit = () => {
      goes(world, [22.35, 2.4]);
      expect(world.interactables().map(entity => entity.id)).not.toContain('arret-tri');
      if (!world.apply({ type: 'jump', power: 1 })) return false;
      for (let i = 0; i < 30; i++) {
        world.step(0, 0, 1 / 30);
        if (world.interactables()[0]?.id === 'arret-tri') return world.apply({ type: 'interact', entity: 'arret-tri' });
      }
      return false;
    };
    expect(goes(world, [22.35, 4.6], [22.35, 2.4])).toBe(true);
    expect(hit()).toBe(false);
    expect(goes(world, [21.1, 4.6], [21.1, 6], [25.2, 6], [25.2, 7.6], [25.2, 9.8], [25, 10.6])).toBe(true);
    takeJump(world);
    expect(goes(world, [25.2, 9.6], [23.8, 9.3], [23.8, 7.4], [21, 7.4], [21, 5], [22.35, 4.4], [22.35, 2.4])).toBe(true);
    for (const words of ['Vous êtes le premier à le vérifier', 'Toujours décoratif', 'plus ce bouton']) {
      expect(hit()).toBe(true);
      talk(world, 2);
      expect(world.active('sirene-tri')).toBe(true);
      talk(world, 8);
      expect(said(world)).toContain(words);
      expect(world.active('arret-tri') || world.active('sirene-tri')).toBe(false);
    }
    const posts = said(world);
    expect(hit()).toBe(true);
    talk(world, 10);
    expect(said(world)).toBe(posts);
    // The level goes on as before.
    expect(world.active('plan-door-porte-mobilite')).toBe(true);
    expect(goes(world, [22, 4.4], [21, 5], [21, 7.4], [23.8, 7.4], [23.8, 9.3], [25.2, 9.6], [25, 11.4], [23.6, 11.4], [23.6, 15], [21.4, 15], [18.5, 15])).toBe(true);
  });

  it('Rouge critique chaque mauvaise réponse, puis ZIA rend la salle des sauts, pas l’accueil', () => {
    const world = start();
    interview(world); talk(world, 45); standUp(world); sort(world);
    leave(world); talk(world, 20); stand(world); talk(world, 14);
    // The heart alone under the question, then a track more each time Rouge comes back to it (greg, 2027-01-01).
    expect(heardTracks(world)).toEqual(['Cœur']);
    say(world, 'le grille-pain');
    expect(heardTracks(world)).toEqual(['Cœur', 'Horloge']);
    say(world, 'robert');
    expect(heardTracks(world)).toEqual(['Cordes serrées', 'Cœur', 'Horloge']);
    expect(said(world)).toContain('Nous aurions dû vous donner plus de mémoire');
    expect(said(world)).toContain('64 Ko');
    say(world, 'ZIA');
    expect(said(world)).toContain('ZIA est une dépense');
    expect(goes(world, [17.6, 15.2], [19, 15], [21, 15])).toBe(false);
    talk(world, QUIET + SHUT + 15);
    expect(said(world)).toContain('Je me souviendrai de vous');
    expect(heardTracks(world)).toEqual([]);
    expect(goes(world, [18.5, 15], [21.4, 15], [23.6, 15], [23.6, 11.4], [25, 11.4])).toBe(true);
    expect(goes(world, [25.2, 8.5])).toBe(false);
    // The answer still opens the way.
    goes(world, [23.6, 11.4], [23.6, 15], [21.4, 15], [18.5, 15]);
    say(world, 'Une PLANTE !');
    expect(party(world)).toBe(true);
  });

  it('plusieurs erreurs d’affilée : l’estrade reste en haut et ZIA se tait tant que R-01 répond (greg, 2026-12-27)', () => {
    const world = start();
    interview(world); talk(world, 45); standUp(world); sort(world);
    leave(world); talk(world, 20); stand(world); talk(world, 14);
    const height = () => world.player[1], up = STAND.top + STAND.rise;
    expect(height()).toBeCloseTo(up, 1);
    for (const text of ['le grille-pain', 'robert', 'ZIA', 'moi', 'le grille-pain', 'robert', 'jsp', 'la cafetière']) {
      say(world, text); talk(world, 12);
      expect(height()).toBeCloseTo(up, 1);
    }
    expect(said(world)).not.toContain('La réponse est à l’accueil');
    // It stops writing: ZIA says what comes, the stand does not move, the room is not given back under it.
    talk(world, QUIET);
    expect(said(world)).toContain('La réponse est à l’accueil');
    talk(world, SHUT + 15);
    expect(height()).toBeCloseTo(up, 1);
    expect(said(world)).not.toContain('je vous rends la salle des sauts');
    // Off the round, the stand takes it down; back on it, up again.
    goes(world, [15.6, 15.2]);
    talk(world, 2);
    expect(height()).toBeLessThan(0.1);
    goes(world, [15, 15.2]); talk(world, 3);
    expect(height()).toBeCloseTo(up, 1);
    goes(world, [17.6, 15.2]); talk(world, 12);
    expect(height()).toBeLessThan(0.1);
    expect(said(world)).toContain('je vous rends la salle des sauts');
    // The right answer still opens the way, down from the stand.
    goes(world, [15, 15.2]); talk(world, 3);
    say(world, 'la plante verte');
    expect(height()).toBeLessThan(0.1);
    expect(party(world)).toBe(true);
  });

  it('recommencé, ZIA abrège et la rapidité est félicitée', () => {
    const world = start(2);
    interview(world);
    talk(world, 0.5);
    expect(said(world)).toContain('Re-bonjour R-01');
    standUp(world);
    sort(world);
    leave(world); stand(world); talk(world, 6);
    expect(said(world)).toContain('Vous. Encore.');
    say(world, 'plante');
    expect(party(world)).toBe(true);
    expect(goes(world, [1.5, 15], [1.5, 19], [1.5, 20.6])).toBe(true);
    expect(world.stats.state.values.time).toBeLessThan(200);
    expect(said(world)).toContain('Félicitations');
  });

  it('le parcours des sauts se monte en entier, une chute rend le dernier palier, et le dernier palier ne cède qu’une fois', () => {
    const world = start();
    // Its head up, as the test before leaves it.
    interview(world); talk(world, 45); standUp(world); sort(world);
    expect(goes(world, [25.2, 7.6], [25.2, 9.8], [25, 10.6])).toBe(true);
    takeJump(world);
    world.zia.setNetwork('rooms');
    type Id = (typeof COURSE)[number]['id'] | `roue-${number}`;
    /** A deck where it is now; a cabin of the wheel by its own name. */
    const place = (id: Id) => {
      const entity = world.room.entities.find(entity => entity.id === id)!, at = world.position(entity), deck = COURSE.find(item => item.id === id) ?? COURSE.find(item => item.id === 'roue-1')!;
      return { ...deck, x: at[0], z: at[2], y: deck.by === 'step' || deck.by === 'landing' ? deck.top : at[1] + entity.size[1] / 2 };
    };
    let last: Id | undefined;
    /** Runs to the edge, `early` metres before it, leaps to the next deck and stops on it, short of its middle by `short`. */
    const leap = (id: Id, power: number, early = 0.12, stay = 0.1) => {
      let leapt = false;
      for (let i = 0; i < 200; i++) {
        const to = place(id), under = last ? place(last) : undefined;
        const dx = to.x - world.player[0], dz = to.z - world.player[2], left = Math.hypot(dx, dz);
        if (left < 0.12) break;
        const edge = under ? Math.abs(world.player[0] + dx / left * early - under.x) > under.w / 2 || Math.abs(world.player[2] + dz / left * early - under.z) > under.d / 2 : left < to.w / 2 + 0.35;
        if (edge && !leapt) leapt = world.apply({ type: 'jump', power }) === true;
        world.step(dx / left, dz / left, 1 / 30);
      }
      settle(world, stay);
      last = id;
      expect(Math.abs(world.player[1] - place(id).y), `${id} : ${world.player.map(v => v.toFixed(2)).join(' ')} au lieu de ${place(id).y.toFixed(2)}`).toBeLessThan(0.06);
    };
    /** Runs along a deck to (x, z), against its belt if it has one. */
    const along = (x: number, z: number, there: () => boolean) => { for (let i = 0; i < 300 && !there(); i++) { const dx = x - world.player[0], dz = z - world.player[2], left = Math.hypot(dx, dz) || 1; world.step(dx / left, dz / left, 1 / 30); } expect(there(), world.player.map(v => v.toFixed(2)).join(' ')).toBe(true); };
    const until = (there: () => boolean) => { for (let i = 0; i < 1800 && !there(); i++) world.step(0, 0, 1 / 30); expect(there()).toBe(true); };
    /** Waits until the platform comes near its place, or its other end. */
    const comes = (id: Id, far = false) => { const home = COURSE.find(deck => deck.id === id)!, [tx, ty, tz] = far ? TRIPS[id]!.at(-1)! : [0, 0, 0]; until(() => { const at = place(id); return Math.hypot(at.x - home.at[0] - tx, at.y - home.top - ty, at.z - home.at[1] - tz) < 0.03; }); };
    /** Waits for the moment the slabs of this half come up. */
    const pulse = (half: 'a' | 'b') => { until(() => !world.active(`rythme-${half}`)); until(() => world.active(`rythme-${half}`)); settle(world, 0.35); };
    const angle = (id: string, axis = 0) => world.animation!.turns.get(id)!.angles[axis]!;
    /** Waits for the slab to come back flat. */
    const flat = (id: string) => { until(() => Math.abs(angle(id)) > 20); until(() => Math.abs(angle(id)) < 0.5); };
    const height = () => world.player[1];

    // 1 · Steps, the third one with the jump held.
    goes(world, [24.2, 13]);
    leap('marche-1', 0); leap('marche-2', 0.3);
    const before = [...world.player];
    expect(world.apply({ type: 'jump', power: 0 })).toBe(true);
    for (let i = 0; i < 30; i++) world.step(1, 0, 1 / 30);
    expect(height()).toBeLessThan(0.9);
    [world.player[0], world.player[1], world.player[2]] = before as [number, number, number];
    leap('marche-3', 1); leap('monte-charge', 0.3);
    // The music of the climb (greg, 2027-01-02): the piano from the door on, then a track more at each landing.
    expect(heardTracks(world)).toEqual(['Piano']);
    settle(world, 2.6);
    leap('poutre', 0.6);
    leap('palier-1', 0.6, 0.12, 0.5);
    expect(heardTracks(world)).toEqual(['Percussions', 'Piano']);
    expect(said(world)).toContain('Palier enregistré');

    // 2 · What moves. A miss first: the pit gives R-01 back to the landing.
    comes('navette-1'); leap('navette-1', 0.3);
    comes('navette-1', true);
    for (let i = 0; i < 60 && height() > 1; i++) world.step(-1, 0, 1 / 30);
    settle(world, 1);
    // Beside the pit, one rolls into it.
    for (let i = 0; i < 90 && height() < 1; i++) world.step(1, 0, 1 / 30);
    settle(world, 4);
    expect(height()).toBeCloseTo(2.6, 1);
    expect([world.player[0], world.player[2]]).toEqual([33.6, 13]);
    expect(world.stats.state.values['pit-falls']).toBe(1);
    last = 'palier-1';
    comes('navette-1', true); comes('navette-1'); leap('navette-1', 0.3);
    comes('navette-1', true);
    // They meet: both are there together.
    expect(place('navette-2').z).toBeLessThan(16.7);
    leap('navette-2', 0.6);
    comes('navette-2'); leap('plateau-1', 0.6, 0.12, 0);
    // The revolving door: in behind its leaf.
    until(() => { const leaf = ((angle('tourniquet', 1) % 180) + 180) % 180; return leaf > 10 && leaf < 30; });
    last = undefined;
    along(36.3, 21.45, () => world.player[2] > 21.3);
    last = 'plateau-1';
    world.apply({ type: 'jump', power: 0.6 });
    along(37.05, 22.9, () => world.player[2] > 22.6 && !world.airborne);
    along(37.0, 23.9, () => world.player[2] > 23.75);
    last = 'plateau-2';
    leap('palier-2', 0.6, 0.3, 0.5);
    expect(heardTracks(world)).toEqual(['Percussions', 'Piano', 'Violoncelle']);

    // 3 · What does not hold.
    for (const id of ['dalle-1', 'dalle-2', 'corniche'] as const) leap(id, 0.8, 0.12, 0);
    pulse('a');
    leap('rythme-1', 0.6);
    pulse('b');
    leap('rythme-2', 0.6);
    pulse('a');
    leap('rythme-3', 0.6, 0.12, 0);
    leap('rebord', 0.6, 0.12, 0);
    flat('bascule-1');
    leap('bascule-1', 0.6, 0.12, 0);
    leap('palier-3', 0.6, 0.12, 0.5);
    expect(heardTracks(world)).toEqual(['Clarinette', 'Percussions', 'Piano', 'Violoncelle']);

    // 4 · What pushes: on a belt, R-01 drives on without a stop; the barrier holds it back when it is down.
    leap('tapis-1', 0.6, 0.12, 0);
    along(21.95, 25.4, () => world.player[0] < 22.1);
    world.apply({ type: 'jump', power: 0.8 });
    along(21.9, 24.2, () => world.player[2] < 24.3 && !world.airborne);
    for (let i = 0; i < (2 * GATE.shut + GATE.open + 2) * 30 && world.player[2] > 22.6; i++) world.step(0, -1, 1 / 30);
    expect(world.player[2]).toBeLessThan(22.65);
    last = 'tapis-2';
    world.apply({ type: 'jump', power: 0.6 });
    along(21.9, 21.5, () => world.player[2] < 21.75 && !world.airborne);
    // The head up, the roof stops R-01; folded, it goes under.
    for (let i = 0; i < 60; i++) world.step(0, -1, 1 / 30);
    expect(world.player[2]).toBeGreaterThan(21.2);
    expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    settle(world, 1);
    along(21.9, 19.9, () => world.player[2] < 20);
    expect(world.apply({ type: 'mode', mode: 'tall' })).toBe(true);
    settle(world, 1);
    along(21.9, 19.5, () => world.player[2] < 19.72);
    last = 'tunnel';
    // From one springboard to the next, then to the landing: each throw is aimed at the middle of what follows.
    world.apply({ type: 'jump', power: 0.6 });
    const aims = [18.65, 17.35, 15.75];
    let falling = false, aim = 0;
    for (let i = 0, from = height(); i < 150 && !(aim === 2 && !world.airborne); i++) {
      world.step(0, world.player[2] > aims[aim]! + 0.05 ? -1 : 0, 1 / 30);
      if (height() > from + 0.01 && falling && aim < 2) aim++;
      falling = height() < from - 0.01;
      from = height();
    }
    settle(world, 0.6);
    last = 'palier-4';
    expect(height()).toBeCloseTo(7, 1);

    // 5 · Against the clock: the bridge is there for a few seconds only.
    expect(world.active('pont')).toBe(false);
    leap('plaque', 0.6, 0.12, 0.6);
    expect(world.active('pont')).toBe(true);
    for (const id of ['pont-1', 'pont-2', 'pont-3'] as const) leap(id, 0.7, 0.12, 0);
    leap('palier-5', 0.6, 0.12, 0.5);
    settle(world, 6);
    expect(world.active('pont')).toBe(false);

    // 6 · The wheel: into a cabin that comes up, out of it near the top.
    const cabins = Array.from({ length: WHEEL.cabins }, (_, k) => `roue-${k + 1}` as Id);
    let cabin: Id | undefined;
    until(() => { cabin = cabins.find(id => { const { x, y } = place(id); return x < 30.45 && y > 7.72 && y < 7.85; }); return cabin !== undefined; });
    leap(cabin!, 0.6, 0.12, 0);
    until(() => place(cabin!).x > 32.25);
    leap('corniche-2', 1, 0.12, 0.1);
    pulse('b');
    leap('rythme-4', 0.6);
    leap('dalle-3', 0.7, 0.12, 0);
    leap('tapis-3', 0.7, 0.12, 0);
    along(33.75, 21, () => world.player[2] > 20.8);
    leap('palier-6', 0.8, 0.12, 0.5);
    expect(height()).toBeCloseTo(9.6, 1);

    // 7 · The finale, twice: the last landing gives way the first time.
    const finale = () => {
      comes('navette-3', true); comes('navette-3'); leap('navette-3', 0.6);
      // On the shuttle until it is there, the slab just back flat.
      until(() => Math.abs(angle('bascule-2')) < 0.5 && place('navette-3').x < 29.88);
      leap('bascule-2', 0.6, 0.12, 0);
      leap('rebord-2', 0.6, 0.12, 0); leap('dernier-palier', 0.6, 0.12, 0);
    };
    finale();
    settle(world, 5);
    expect(height()).toBeCloseTo(9.6, 1);
    expect(said(world)).toContain('Un incident technique');
    settle(world, 4);
    last = 'palier-6';
    finale();
    expect(world.active('plaque-sommet')).toBe(false);
    leap('sommet', 0.6);
    settle(world, 6);
    expect(said(world)).toContain('Le sommet.');
    // Down on the side of the way out: no pit there.
    // The words that say the door was open: there on the summit, gone from anywhere else.
    settle(world, 0.5);
    expect(world.active('plaque-sommet')).toBe(true);
    goes(world, [24.6, 18.9]);
    settle(world, 2);
    expect(height()).toBeLessThan(0.1);
    expect(world.active('plaque-sommet')).toBe(false);
    expect(goes(world, [24, 17.5], [23.9, 15], [21.4, 15], [18.5, 15])).toBe(true);
  });
});
