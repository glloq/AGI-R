import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { checkFloorPlan } from '../src/content/floor-plan';
import { niveau1Room } from '../src/content/maps/niveau-1';
import { niveau1Plan } from '../src/content/maps/niveau-1/commun';
import { COURSE } from '../src/content/maps/niveau-1/03-mobilite';
import { SHUT } from '../src/content/maps/niveau-1/04-observation';
import { freshHistory } from '../src/content/player-history';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { hasRoomSight } from '../src/content/room-sight-rule';
import { routeSchema } from '../src/content/route-schema';
import { withRobotStart } from '../src/apps/robot-settings';
import type { WorldAction } from '../src/runtime/world-snapshot';
import { World } from '../src/runtime/world';
import { drive, settle } from './complexe-kit';

/** Level 1 (docs/183): its document, then the level played from the store to the hatch of level 02. */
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
/** Pushes the piece of the day straight on, `z` the opening aimed at, and comes back round. */
const push = (world: World, aim = 6) => {
  if (aim === 6) goes(world, [22.4, 6], [28.1, 6], [27, 6]);
  goes(world, [26, 7.3], [22.4, 7.3], [22.4, 6]);
  talk(world, 1);
};
const sort = (world: World) => {
  expect(goes(world, [18.6, 4.5], [18.8, 6], [22, 6])).toBe(true);
  talk(world, 5);
  for (let piece = 0; piece < 3; piece++) push(world);
  talk(world, 5);
};

describe('Niveau 01 · Recrutement', { timeout: 30_000 }, () => {
  it('a un plan sans défaut, des tracés valides et des pièces dessinées à la demande', () => {
    expect(checkFloorPlan(floorPlanSchema.parse(niveau1Plan()))).toEqual([]);
    for (const route of room.routes ?? []) expect(routeSchema.safeParse(route).success, route.id).toBe(true);
    expect(hasRoomSight(room)).toBe(true);
    expect(room.entities.length).toBeLessThan(500);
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
    expect(goes(world, [25, 7], [25, 11.4], [25, 14.2], [22, 14.3], [21, 15], [16, 15])).toBe(true);
    talk(world, 16);
    expect(said(world)).toContain('Vous avez pris la porte ouverte');
    // Shut in: neither way opens.
    expect(goes(world, [19, 15], [21, 15])).toBe(false);
    goes(world, [16, 15]);
    say(world, 'la plante verte');
    expect(goes(world, [11, 15], [6, 15])).toBe(true);
    talk(world, 40);
    expect(goes(world, [1.5, 15], [1.5, 19], [1.5, 21.3])).toBe(true);
    talk(world, 3);
    expect(said(world)).toContain('contrat le plus long');
    expect(world.stats.state.values.objectives).toBe(6);
  });

  it('Rouge critique chaque mauvaise réponse, puis ZIA rend la salle des sauts, pas l’accueil', () => {
    const world = start();
    interview(world); talk(world, 45); standUp(world); sort(world);
    goes(world, [25, 7], [25, 11.4], [25, 14.2], [22, 14.3], [21, 15], [16, 15]);
    talk(world, 16);
    for (const text of ['le grille-pain', 'robert']) say(world, text);
    expect(said(world)).toContain('Nous aurions dû vous donner plus de mémoire');
    expect(said(world)).toContain('64 Ko');
    say(world, 'ZIA');
    expect(said(world)).toContain('ZIA est une dépense');
    expect(goes(world, [19, 15], [21, 15])).toBe(false);
    goes(world, [16, 15]);
    talk(world, SHUT + 15);
    expect(said(world)).toContain('Je me souviendrai de vous');
    expect(goes(world, [19, 15], [21, 15], [22, 14.3], [25, 14.2], [25, 11])).toBe(true);
    expect(goes(world, [25, 8.5])).toBe(false);
    // The answer still opens the way.
    goes(world, [25, 14.2], [22, 14.3], [21, 15], [16, 15]);
    say(world, 'Une PLANTE !');
    expect(goes(world, [11, 15], [6, 15])).toBe(true);
  });

  it('recommencé, ZIA abrège et la rapidité est félicitée', () => {
    const world = start(2);
    interview(world);
    talk(world, 0.5);
    expect(said(world)).toContain('Re-bonjour R-01');
    standUp(world);
    sort(world);
    goes(world, [25, 7], [25, 11.4], [25, 14.2], [22, 14.3], [21, 15], [16, 15]);
    talk(world, 6);
    expect(said(world)).toContain('Vous. Encore.');
    say(world, 'plante');
    expect(goes(world, [11, 15], [6, 15], [1.5, 15], [1.5, 19], [1.5, 21.3])).toBe(true);
    expect(world.stats.state.values.time).toBeLessThan(200);
    expect(said(world)).toContain('Félicitations');
  });

  it('le parcours des sauts se monte en entier, et le dernier palier ne cède qu’une fois', () => {
    const world = start();
    world.player[0] = 25; world.player[2] = 11.4;
    talk(world, 3);
    const top = (id: string) => { const item = COURSE.find(deck => deck.id === id)!; const at = world.position(world.room.entities.find(entity => entity.id === id)!); return { ...item, at: [at[0], at[2]] as const }; };
    let last = '';
    /** Runs to the edge, `early` metres before it, and leaps to the next deck. */
    const leap = (id: string, power: number, early = 0.3) => {
      let leapt = false;
      for (let i = 0; i < 300; i++) {
        const to = top(id), under = last ? top(last) : undefined;
        const dx = to.at[0] - world.player[0], dz = to.at[1] - world.player[2], left = Math.hypot(dx, dz);
        if (left < 0.1) break;
        const edge = under ? Math.abs(world.player[0] + dx / left * early - under.at[0]) > under.w / 2 || Math.abs(world.player[2] + dz / left * early - under.at[1]) > under.d / 2 : left < to.w / 2 + 0.35;
        if (edge && !leapt) leapt = world.apply({ type: 'jump', power }) === true;
        world.step(dx / left, dz / left, 1 / 30);
      }
      settle(world, 0.1);
      last = id;
      return world.player[1];
    };
    const shuttle = (there: (x: number) => boolean) => { for (let i = 0; i < 600 && !there(top('navette').at[0]); i++) world.step(0, 0, 1 / 30); };
    const climb = () => {
      last = '';
      goes(world, [27.4, 11.4]);
      expect(leap('marche-1', 0)).toBeCloseTo(0.12, 1);
      expect(leap('marche-2', 0.6)).toBeCloseTo(0.38, 1);
      expect(leap('monte-charge', 0)).toBeGreaterThan(0.4);
      settle(world, 2.6);
      expect(leap('passerelle-1', 0)).toBeCloseTo(1.5, 1);
      expect(leap('passerelle-2', 0.6)).toBeCloseTo(1.6, 1);
      expect(leap('plot-1', 1, 0.05)).toBeCloseTo(1.85, 1);
      shuttle(x => x < 28.8); shuttle(x => x > 29.15);
      expect(leap('navette', 0.2)).toBeCloseTo(1.85, 1);
      shuttle(x => x < 26.55);
      expect(leap('plot-2', 1, 0.05)).toBeCloseTo(2, 1);
      for (const id of ['dalle-1', 'dalle-2', 'dalle-3', 'dernier-palier']) expect(leap(id, 1, 0.15), id).toBeCloseTo(top(id).top, 1);
    };
    climb();
    settle(world, 3);
    expect(world.player[1]).toBeLessThan(0.1);
    settle(world, 6);
    goes(world, [24.4, 17.6], [24.4, 14.4], [25.5, 12]);
    climb();
    expect(leap('sommet', 1, 0.15)).toBeCloseTo(2.95, 1);
  });
});
