// Docs/238: what a character plays at each stage of its route.
import { describe, expect, it } from 'vitest';
import { clipStarters } from '../src/content/animation/clip-starters';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { complexeAccueilRoom } from './fixtures/maps/complexe-valides-accueil';
import { DETOUR_TEST } from './fixtures/maps/complexe-valides-accueil/99-robot-detour';
import { momentChoice, setMoment, type MomentActor } from '../src/content/clerk-moments';
import { copyEntities } from '../src/content/room-edit';
import { roomSchema } from '../src/content/room-migrations';
import { routeStep, setRouteStep } from '../src/content/route-steps';
import { REST } from '../src/rendering/kit/mobile-robot';
import { QuadrupedBody } from '../src/rendering/kit/quadruped';
import { World } from '../src/runtime/world';

const clip = (id: string, duration: number, loop = 'none') => ({ id, label: id, duration, loop, tracks: [{ type: 'keys', id: 'k', targets: ['agv'], property: 'transform.scale', keys: [{ t: 0, v: [1, 1, 1] }, { t: duration, v: [1, 1.2, 1] }] }] });
const hall = (route: object = {}) => roomSchema.parse({
  schemaVersion: complexeAccueilRoom().schemaVersion, id: 'pas', title: 'Pas', spawn: [0, 0, 2.5], links: [],
  entities: [{ id: 'sol', label: 'sol', solid: true, color: '#333333', position: [0, -0.1, 0], size: [12, 0.2, 6] },
    { id: 'agv', label: 'AGV', solid: true, color: '#333333', position: [-3, 0.1, 0], size: [0.6, 0.2, 0.6], model: 'agv', route: { points: [[2, 0, 0], [4, 0, 0]], mode: 'cycle', speed: 1, dwell: 1, ...route } }],
  animations: { clips: [clip('roule', 0.5, 'loop'), clip('salue', 1.2), clip('part', 0.4)] },
});
const agv = (room: ReturnType<typeof hall>) => room.entities.find(({ id }) => id === 'agv')!;

describe('ce qu’un personnage joue pendant son trajet (docs/238)', () => {
  it('à son départ, en avançant, puis à chaque point où il s’arrête le temps du mouvement', () => {
    let room = setRouteStep(setRouteStep(setRouteStep(hall(), 'agv', 'home', 'part'), 'agv', 'move', 'roule'), 'agv', 0, 'salue');
    expect(roomSchema.safeParse(room).success).toBe(true);
    const { route } = agv(room);
    expect([routeStep(route!, 'home'), routeStep(route!, 'move'), routeStep(route!, 0), routeStep(route!, 1)]).toEqual(['part', 'roule', 'salue', undefined]);
    expect(route!.legs).toEqual([{ play: 'salue', wait: 1.2 }]);
    const world = new World(room);
    const playing = (id: string) => world.animation?.snapshot()?.clips[id]?.s === 'playing';
    const seen: string[] = [];
    let far = false;
    for (let tick = 0; tick < 30 * 8 && !far; tick++) {
      world.step(0, 0, 1 / 30);
      const now = ['part', 'roule', 'salue'].filter(playing).join('+');
      if (now && now !== seen.at(-1)) seen.push(now);
      const x = world.position(agv(room))[0];
      if (playing('salue')) expect(x).toBeCloseTo(-1, 1);
      far = x > 0.95;
    }
    expect(far).toBe(true);
    expect(seen).toEqual(['part', 'roule', 'salue', 'roule']);
    // Nothing chosen any more: the point keeps the wait of its author.
    room = setRouteStep(room, 'agv', 0, undefined);
    expect(agv(room).route!.legs).toEqual([{ wait: 1.2 }]);
  });

  it('commandé par un objet, il ne joue rien ; une copie ne joue pas les mouvements de l’original', () => {
    const world = new World(hall({ mode: 'auto', move: 'roule' }));
    for (let tick = 0; tick < 60; tick++) world.step(0, 0, 1 / 30);
    expect(world.animation?.snapshot()?.clips.roule?.s).not.toBe('playing');
    const made = copyEntities([agv(hall({ move: 'roule', play: 'part', legs: [{ wait: 2, play: 'salue' }] }))], new Set(['agv']), 1).copies[0]!;
    expect(made.route).toMatchObject({ legs: [{ wait: 2 }] });
    expect(JSON.stringify(made.route)).not.toMatch(/play|move/);
  });

  it('se lit dans la logique du niveau et dans Animer', () => {
    const room = complexeAccueilRoom();
    expect(clipStarters(room).get(DETOUR_TEST.shake)).toMatchObject([{ kind: 'route', id: DETOUR_TEST.vacuum }]);
    expect(builtinBehaviours(room.entities, id => id).find(({ entity }) => entity === DETOUR_TEST.vacuum)!.sentences).toContain(`Au point 2 : joue « ${DETOUR_TEST.shake} »`);
  });

  it('un robot porteur ou un slime joue un mouvement selon ce qu’il fait : une réaction', () => {
    const actor: MomentActor = { id: 'courier', name: 'Porteur', gestures: {}, moments: [], voiced: false };
    const made = setMoment(hall(), 'agv', 'takes', 'c:salue', actor);
    expect(made.reactions).toMatchObject([{ when: [{ on: 'courier', entity: 'agv', event: 'takes' }], do: [{ do: 'play', clip: 'salue' }] }]);
    expect(momentChoice(made, 'agv', 'takes', actor)).toBe('c:salue');
    expect(setMoment(made, 'agv', 'takes', undefined, actor).reactions).toBeUndefined();
  });

  it('un degré de liberté borne la pièce quoi qui la bouge : animation, geste, repos', () => {
    const free = new QuadrupedBody(), held = new QuadrupedBody(undefined, () => ({ 'tete-penche': [-5, 12], 'corps-monte': [0, 0.05] }));
    for (const body of [free, held]) { body.drive('tete-penche', 1); body.drive('corps-monte', 0); body.update(REST, 0, undefined, undefined); }
    expect([free.value('tete-penche'), held.value('tete-penche')]).toEqual([30, 12]);
    expect([free.value('corps-monte'), held.value('corps-monte')]).toEqual([-0.2, 0]);
    for (const body of [free, held]) { body.drive('tete-penche'); body.drive('corps-monte'); }
    const most = (body: QuadrupedBody) => Math.max(...Array.from({ length: 40 }, (_, k) => Math.abs(body.at('shake', k / 20)[1]!)));
    expect(most(new QuadrupedBody(undefined, () => ({ 'corps-cabre': [-1, 1] })))).toBeLessThanOrEqual(1);
  });
});
