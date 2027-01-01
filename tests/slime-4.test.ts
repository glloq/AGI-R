import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { slime, slimeRoom } from './essai-slime';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity } from '../src/content/room';
import { objectTriggers } from '../src/content/reaction-words';
import { cuesOf, usageOf } from '../src/apps/sound-editor/source-kind';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { familiesOf } from '../src/runtime/families';
import { GUN } from '../src/runtime/slimes';
import { World } from '../src/runtime/world';
import { SlimeCannons } from '../src/rendering/slime/cannons';

const box = (id: string, position: [number, number, number], size: [number, number, number]) => ({ id, label: id, shape: 'box', position, size, color: '#888888', solid: true }) as Entity;
const armed = (laser: 'stun' | 'deadly' | undefined, more: object = {}): Entity => ({ ...slime('s', 'Slime', [5, 5.5], 'curious', { ...(laser ? { laser } : {}), ...more }), position: [5, 0.12, 5.5], size: [0.24, 0.24, 0.24] });
const room = (reactions: object[], ...entities: Entity[]) => {
  const base = slimeRoom();
  return roomSchema.parse({ ...base, reactions, entities: [...base.entities.filter(entity => !entity.slime), ...entities] });
};
const put = (w: World, x: number, z: number) => { w.player.splice(0, 3, x, 0, z); };
const run = (w: World, seconds: number, each?: () => void) => { for (let i = 0; i < seconds * 30; i++) { w.step(0, 0, 1 / 30); each?.(); } };
const gun = (w: World) => w.slimes!.actors[0]!.gun!;
const heard = (w: World) => w.slimeCues.map(cue => cue.event);
/** Runs until its shot is fixed: the last moment to move. */
const untilFixed = (w: World) => { for (let i = 0; i < 300 && gun(w).charge < GUN.charge - GUN.fixed; i++) w.step(0, 0, 1 / 30); };

describe('Les canons laser du slime (SLIME-4)', () => {
  it('ouvre ses flancs, vise sans bouger, tire deux rayons, et R-01 immobile est sonné', () => {
    const w = new World(room([], armed('stun')));
    put(w, 2.5, 5.5);
    untilFixed(w);
    expect(gun(w).open).toBe(GUN.open);
    expect(heard(w)).toEqual(['sees', 'aims']);
    const at = [...w.slimes!.actors[0]!.at];
    for (let i = 0; i < 60 && !heard(w).includes('fires'); i++) { expect(w.motion.lost).toBe(false); w.step(0, 0, 1 / 30); }
    expect(w.slimes!.actors[0]!.at).toEqual(at);
    expect(w.lasers!.shots).toHaveLength(2);
    expect(w.lasers!.shots.every(shot => shot.shooter === 's' && shot.ends[0]!.robot)).toBe(true);
    expect(heard(w)).toContain('hits');
    const { heading } = w;
    w.drive(0, 0, 1 / 30);
    expect(w.motion.lost).toBe(true);
    for (let i = 0; i < 20; i++) w.drive(0, 0, 1 / 30);
    expect(Math.abs(w.heading - heading)).toBeGreaterThan(0.5);
    expect(w.failure).toBeUndefined();
    // Then it rests: no second shot for two seconds and a half.
    const { length } = heard(w).filter(event => event === 'fires');
    run(w, 2.4);
    expect(heard(w).filter(event => event === 'fires')).toHaveLength(length);
    run(w, 6);
    expect(heard(w).filter(event => event === 'fires').length).toBeGreaterThan(length);
  });

  it('chaque tir reçu prend sa part de batterie, sans perdre la partie avant qu’elle soit vide', () => {
    const level = (it: Entity) => new World({ ...room([], it), battery: { capacity: 200, perMetre: 0, perRadian: 0, lampPerSecond: 0, perAction: 0, idlePerSecond: 0 } });
    const hits = (w: World) => heard(w).filter(event => event === 'hits').length;
    for (const [it, share] of [[armed('stun'), 0.05], [armed('deadly'), 0.05], [armed('stun', { damage: 40 }), 0.4], [armed('deadly', { damage: 0 }), 0]] as const) {
      const w = level(it);
      put(w, 2.5, 5.5);
      for (let i = 0; i < 300 && !hits(w); i++) w.step(0, 0, 1 / 30);
      expect(hits(w)).toBe(1);
      // Both cannons, one hit; the form of R-01 does not count.
      expect(w.body.level).toBeCloseTo(1 - share);
      expect(w.body.blows).toBeCloseTo(share);
      expect(w.failure).toBeUndefined();
      expect(World.restore(w.room, JSON.parse(JSON.stringify(w.snapshot())))!.body.level).toBeCloseTo(1 - share);
    }
    const w = level(armed('stun', { damage: 25 }));
    const left: number[] = [];
    w.body.lamp = true;
    for (let i = 0; i < 1500 && !w.body.empty; i++) {
      put(w, 2.5, 5.5);
      w.step(0, 0, 1 / 30);
      if (left.at(-1) !== w.body.level) left.push(w.body.level);
    }
    expect(left.map(value => Math.round(value * 100))).toEqual([100, 75, 50, 25, 0]);
    expect(w.body.lamp).toBe(false);
    expect(w.apply({ type: 'lamp', on: true } as never)).toBe(false);
  });

  it('sans batterie dans le niveau, un tir sonne seulement', () => {
    const w = new World(room([], armed('deadly')));
    put(w, 2.5, 5.5);
    run(w, 5);
    expect(heard(w)).toContain('hits');
    expect(w.failure).toBeUndefined();
    expect(w.body.empty).toBe(false);
  });

  it('se déplacer au dernier moment fait rater le tir ; se cacher avant l’annule', () => {
    const dodge = new World(room([], armed('deadly')));
    put(dodge, 2.5, 5.5);
    untilFixed(dodge);
    // At R-01's own speed, across the shot.
    for (let i = 0; i < 12; i++) { put(dodge, 2.5, 5.5 - 0.043 * (i + 1)); dodge.step(0, 0, 1 / 30); }
    expect(heard(dodge)).toContain('fires');
    expect(heard(dodge)).not.toContain('hits');
    const hide = new World(room([], armed('deadly')));
    put(hide, 2.5, 5.5);
    for (let i = 0; i < 300 && gun(hide).charge < 10; i++) hide.step(0, 0, 1 / 30);
    put(hide, 14, 1);
    run(hide, 5);
    expect(heard(hide)).not.toContain('fires');
    expect(gun(hide)).toMatchObject({ open: 0, charge: 0 });
  });

  it('un mur arrête le tir, endormi il ne tire pas, sans l’option non plus', () => {
    const wall = new World(room([], armed('deadly'), box('mur', [3.5, 1, 5.5], [0.2, 2, 3])));
    put(wall, 2.5, 5.5);
    run(wall, 8);
    expect(heard(wall)).toEqual([]);
    for (const it of [armed('deadly', { asleep: true }), armed(undefined)]) {
      const w = new World(room([], it));
      put(w, 2.5, 5.5);
      run(w, 8);
      expect(heard(w)).not.toContain('fires');
    }
  });

  it('une sauvegarde prise pendant la visée donne la même suite, une ancienne se reprend', () => {
    const w = new World(room([], armed('stun', { jump: 'random' })));
    put(w, 2.5, 5.5);
    for (let i = 0; i < 300 && gun(w).charge < 20; i++) w.step(0, 0, 1 / 30);
    const saved = JSON.parse(JSON.stringify(w.snapshot()));
    const again = World.restore(w.room, saved)!;
    run(w, 4); run(again, 4);
    expect(again.slimes!.snapshot()).toEqual(w.slimes!.snapshot());
    expect(again.player).toEqual(w.player);
    delete saved.slimes.actors.s.gun;
    expect(gun(World.restore(w.room, saved)!)).toMatchObject({ open: 0, charge: 0 });
  });

  it('Orchestrer, Sons et les comportements n’en parlent que s’il a ses canons', () => {
    const labels = (it: Entity) => objectTriggers(it).map(choice => choice.label);
    expect(labels(armed('stun')).slice(-3)).toEqual(['vise R-01', 'tire au laser', 'touche R-01 au laser']);
    expect(labels(armed(undefined))).not.toContain('tire au laser');
    expect(cuesOf(armed('stun')).map(cue => usageOf(armed('stun'), cue)).slice(-2)).toEqual(['Quand il vise R-01', 'Quand il tire']);
    expect(cuesOf(armed(undefined))).toHaveLength(4);
    expect(builtinBehaviours([armed('deadly')], id => id)[0]!.sentences.join()).toContain('perd 5 % de batterie');
    expect(familiesOf({ entities: [armed('stun')] })).toContain('laser');
    expect(familiesOf({ entities: [armed(undefined)] })).not.toContain('laser');
    const w = new World(room([{ id: 'r', label: 'R', when: [{ on: 'slime', entity: 's', event: 'hits' }], do: [{ do: 'lose', text: 'Touché' }] }], armed('stun')));
    put(w, 2.5, 5.5);
    run(w, 5);
    expect(w.failure).toBe('Touché');
  });

  it('deux dessins pour tous les canons, rien quand aucun n’est visible', () => {
    const root = new T.Group(), cannons = new SlimeCannons(root);
    const pose = (id: string, visible: boolean) => ({ id, lod: 0 as const, x: 0, y: 0.12, z: 0, yaw: 0, lean: 0, sx: 1, sy: 1, phase: 0, gazeX: 0, gazeY: 0, blink: 1, visible, radius: 0.12 });
    cannons.begin();
    expect(cannons.pose(pose('a', true), 1, 0)).toBe(true);
    cannons.pose(pose('b', true), 0, 0);
    cannons.end();
    expect(root.children.map(mesh => (mesh as T.InstancedMesh).count)).toEqual([16, 4]);
    cannons.begin();
    expect(cannons.pose(pose('a', true), 1, 0)).toBe(false);
    cannons.pose(pose('a', false), 1, 0);
    cannons.end();
    expect(root.children.map(mesh => mesh.visible)).toEqual([true, true]);
    cannons.begin();
    cannons.end();
    expect(root.children.some(mesh => mesh.visible)).toBe(false);
    cannons.dispose();
    expect(root.children).toHaveLength(0);
  });
});
