import * as T from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { slime, slimeRoom } from './essai-slime';
import { modelOf } from '../src/apps/animation-editor/step-pictures';
import { playable } from '../src/apps/character-editor/life';
import { removeClip, renameClip } from '../src/content/animation/edit';
import { clipStarters } from '../src/content/animation/clip-starters';
import { addVariant } from '../src/content/built-moves';
import { lifeAbilities } from '../src/content/character-life';
import { CAST, personnagesRoom } from '../src/content/maps/personnages';
import { lifeIn } from '../src/content/own-moves';
import type { Entity, Room } from '../src/content/room';
import { copyEntities } from '../src/content/room-edit';
import { roomSchema } from '../src/content/room-migrations';
import { SlimeLot } from '../src/rendering/slime/lot';
import { World } from '../src/runtime/world';

const clip = (id: string, entity: string) => ({ id, label: id, duration: 1, speed: 1, loop: 'none', end: 'reset', tracks: [{ id: 'p', type: 'keys', targets: [entity], property: 'model.part', part: 'tete-penche', keys: [{ t: 0, v: 0 }, { t: 1, v: 0.5 }] }] });
const room = (entity: Entity, clips: readonly string[], more: object = {}): Room => {
  const base = slimeRoom();
  return roomSchema.parse({ ...base, reactions: [], ...more, animations: { clips: clips.map(id => clip(id, entity.id)) }, entities: [...base.entities.filter(item => !item.slime), entity] });
};
const dog = (more: object = {}): Entity => ({ id: 'chien', label: 'Chien', shape: 'box', position: [3, 0.3, 5.5], size: [0.6, 0.6, 0.6], color: '#888888', solid: true, model: 'quadruped', companion: { range: 1 }, ...more }) as Entity;
/** What plays, tick by tick. */
function played(level: Room, seconds: number, at: readonly [number, number] = [8, 1]) {
  const w = new World(level), seen: string[] = [];
  w.player[0] = at[0]; w.player[2] = at[1];
  let last = '';
  for (let k = 0; k < seconds * 30; k++) {
    w.step(0, 0, 1 / 30);
    const now = [...level.animations!.clips.filter(({ id }) => w.animation!.status(id) === 'playing').map(({ id }) => id), w.companions?.show('chien')?.gesture?.id ?? ''].filter(Boolean).join('+');
    if (now !== last && now) seen.push(now);
    last = now;
  }
  return seen;
}

describe('Regard, vie au repos et variantes (docs/238 § 4)', () => {
  it('au repos, un personnage fait de temps en temps un de ses petits mouvements, toujours les mêmes pour une même partie', () => {
    const level = room(dog({ life: { every: 4, plays: ['shake', 'oreille'] } }), ['oreille']);
    const seen = played(level, 60);
    expect(seen.length).toBeGreaterThan(6);
    expect(new Set(seen)).toEqual(new Set(['shake', 'oreille']));
    expect(played(level, 60)).toEqual(seen);
    expect(played(room(dog(), ['oreille']), 30)).toEqual([]);
  });

  it('un mouvement qui a des variantes les joue toutes, une à la fois', () => {
    const level = room(dog({ moves: { sit: 'assis' }, variants: { sit: ['assis-2', 'assis-3'] }, life: { every: 2, plays: ['sit'] } }), ['assis', 'assis-2', 'assis-3']);
    const seen = played(level, 60).flatMap(name => name.split('+')).filter(name => name.startsWith('assis'));
    expect(new Set(seen)).toEqual(new Set(['assis', 'assis-2', 'assis-3']));
  });

  it('quatre variantes au plus ; une animation renommée ou retirée est suivie partout', () => {
    let level = room(dog({ life: { plays: ['tic', 'shake'] } }), ['a', 'b', 'c', 'd', 'e', 'tic']);
    for (const id of ['a', 'b', 'c', 'd']) level = addVariant(level, 'chien', 'sit', id)!;
    expect(addVariant(level, 'chien', 'sit', 'e')).toBeUndefined();
    const of = (it: Room) => it.entities.find(({ id }) => id === 'chien')!;
    expect(clipStarters(level).get('a')).toMatchObject([{ kind: 'own', id: 'chien' }]);
    expect(clipStarters(level).get('tic')).toMatchObject([{ kind: 'own', id: 'chien' }]);
    expect(of(renameClip(level, 'b', 'z')).variants).toEqual({ sit: ['a', 'z', 'c', 'd'] });
    expect(of(removeClip(level, 'tic').room).life).toEqual({ plays: ['shake'] });
    for (const id of ['a', 'b', 'c', 'd']) level = removeClip(level, id).room;
    expect(of(level)).not.toHaveProperty('variants');
  });

  it('une copie garde son regard, pas les animations de l’original', () => {
    const level = room(dog({ life: { turn: 2, plays: ['tic'] }, variants: { sit: ['a'] } }), ['a', 'tic']);
    const [copy] = copyEntities(level.entities.filter(({ id }) => id === 'chien'), new Set(['chien']), 1).copies;
    expect(copy!.life).toEqual({ turn: 2 });
    expect(copy).not.toHaveProperty('variants');
  });

  it('une humeur change ce qu’elle dit, le reste vaut dans toutes', () => {
    expect(lifeIn({ life: { breath: 1, turn: 2 } }, { life: { breath: 3 } })).toEqual({ breath: 3, turn: 2 });
  });

  it('chacun n’a que ce que son corps sait montrer, et le niveau d’essai le montre', () => {
    const level = personnagesRoom(), of = (id: string) => level.entities.find(entity => entity.id === id)!;
    expect(lifeAbilities(of(CAST.vacuum)).watch).toBe(false);
    expect(lifeAbilities(of(CAST.boss)).blink).toBe(true);
    expect(playable(of(CAST.dog), level).map(([id]) => id)).toEqual(expect.arrayContaining(of(CAST.dog).life!.plays!));
    expect(of(CAST.slime).life).toEqual({ breath: 1, blink: true });
    // The picture of CLERK is that of the one at work, above its counter.
    expect(modelOf(of(CAST.clerk)).at[1]).toBeGreaterThan(of(CAST.clerk).position[1]);
  });

  it('un slime respire et cligne en jeu, reste immobile dans l’atelier, et regarde l’objet choisi', () => {
    const entity = slime('s', 's', [0, 0], 'curious'), object = new T.Object3D(), camera = new T.PerspectiveCamera();
    camera.position.set(0, 1, 4);
    camera.updateMatrixWorld();
    const shot = (life: Entity['life'], seconds: number, editing: boolean, goal?: readonly number[]) => {
      const lot = new SlimeLot(new T.Scene());
      lot.begin();
      lot.pose(entity, object, { yaw: 0, steering: { mode: 'follow' }, order: 'free', way: { speed: 0 }, travel: 0 } as never, [0, 0, 5], camera, 800, editing, undefined, undefined, life, seconds, goal);
      const [state] = (lot as unknown as { drawn: { sy: number; blink: number; gazeX: number }[] }).drawn, { sy, blink, gazeX } = state!;
      lot.dispose();
      return { sy, blink, gazeX };
    };
    const times = Array.from({ length: 200 }, (_, k) => k / 20), life = { breath: 2, blink: true as const };
    const heights = times.map(at => shot(life, at, false).sy);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.08);
    expect(Math.min(...times.map(at => shot(life, at, false).blink))).toBeLessThan(0.3);
    expect(new Set(times.map(at => shot(life, at, true).sy)).size).toBe(1);
    expect(shot({}, 0, false).gazeX).toBeCloseTo(0);
    expect(Math.abs(shot({}, 0, false, [5, 0, 0.1]).gazeX)).toBeGreaterThan(0.2);
    expect(shot({ reach: 0 }, 0, false, [5, 0, 0.1]).gazeX).toBeCloseTo(0);
  });

  it('un slime montre la rotation et la largeur que lui donne une animation, les pieds au sol, sans perdre sa direction', () => {
    const entity = { ...slimeRoom().entities.find(item => item.slime)!, position: [0, 0.25, 0], size: [0.5, 0.5, 0.5], yaw: 1 } as Entity;
    const camera = new T.PerspectiveCamera(50, 1, 0.1, 50);
    camera.position.set(0, 0.25, 4);
    camera.updateMatrixWorld();
    const shot = (turn: readonly [number, number, number], scale: readonly [number, number, number], yaw = Math.PI / 2) => {
      const object = new T.Object3D(), lot = new SlimeLot(new T.Scene());
      object.position.set(0, 0.25, 0);
      object.quaternion.setFromEuler(new T.Euler(...turn)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2));
      object.scale.set(...scale);
      lot.begin();
      lot.pose(entity, object, { yaw, steering: { mode: 'sleep' }, order: 'free', way: { speed: 0 }, travel: 0 } as never, [0, 0, 5], camera, 800, false);
      const { yaw: way, lean, pitch, sx, sy, y, radius } = (lot as unknown as { drawn: Record<'yaw' | 'lean' | 'pitch' | 'sx' | 'sy' | 'y' | 'radius', number>[] }).drawn[0]!;
      lot.dispose();
      return { yaw: way, lean, pitch, sx, sy, y, radius };
    };
    const still = shot([0, 0, 0], [1, 1, 1]);
    expect(shot([0, 1, 0], [1, 1, 1]).yaw).toBeCloseTo(still.yaw + 1);
    // It has gone another way since: turned as much from there.
    expect(shot([0, 1, 0], [1, 1, 1], 0.2).yaw).toBeCloseTo(1.2);
    // About the x of the room, its own side since it faces +x.
    expect(Math.abs(shot([0.5, 0, 0], [1, 1, 1]).lean - still.lean)).toBeCloseTo(0.5);
    const wide = shot([0, 0, 0], [1.6, 1, 1.6]), tall = shot([0, 0, 0], [1.5, 1.5, 1.5]);
    expect([wide.sx / still.sx, wide.sy / still.sy, wide.y - still.y]).toEqual([expect.closeTo(1.6), expect.closeTo(1), expect.closeTo(0)]);
    expect([tall.radius / still.radius, tall.sx / still.sx]).toEqual([expect.closeTo(1.5), expect.closeTo(1)]);
  });
});
