import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { prefabLibrary as prefabs } from '../src/content/prefabs';
import { EQUIPMENT } from '../src/content/equipment';
import { JACK_LOW, reachedAngle, type Jacks } from '../src/content/jacks';
import type { Entity } from '../src/content/room';
import type { RobotModeId } from '../src/content/robot-modes';
import { World } from '../src/runtime/world';

const shell = () => createClosedRoom('t', 'T', { width: 8, depth: 8, height: 3.2 });
const deckOf = (jacks: Partial<Jacks> = {}, extra: Partial<Entity> = {}) => {
  const made = prefabs['platform-jacks-6']!.entities[0]!;
  return { ...made, id: 'plateau', jacks: { ...made.jacks, ...jacks }, ...extra } as Entity;
};
const room = (entities: Entity[], mode: RobotModeId = 'tall', settings: object = {}) => roomSchema.parse({ ...shell(), spawn: [-2, 0, 0],
  settings: { robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: mode }, ...settings }, entities: [...shell().entities, ...entities] });
/** R-01 on the deck at rest, `x` off its middle. */
const aboard = (jacks: Partial<Jacks>, mode: RobotModeId = 'tall', settings: object = {}, x = 0) => {
  const world = new World(room([deckOf(jacks)], mode, settings));
  world.player.splice(0, 3, x, JACK_LOW, 0);
  return world;
};
const stand = (world: World, seconds: number) => { for (let i = 0; i < Math.round(seconds * 60); i++) world.drive(0, 0, 1 / 60); };
const lean = (world: World) => Math.acos(world.deckNormal?.[1] ?? 1) * 180 / Math.PI;

describe('plateforme à vérins (lot VERINS-1, docs/195)', () => {
  it('le schéma n’accepte que la plateforme carrée volante, sans rambarde ni autre mouvement', () => {
    expect(() => room([deckOf()])).not.toThrow();
    expect(() => room([deckOf({}, { trap: { kind: 'collapse', after: 1, back: 4 } } as Partial<Entity>)])).toThrow(/vérins/);
    expect(() => room([deckOf({}, { spring: { height: 1 } })])).toThrow(/vérins/);
    const form = deckOf().form!;
    for (const params of [{ kind: 1 }, { mount: 0 }, { edge: 1 }] as Record<string, number>[]) expect(() => room([deckOf({}, { form: { ...form, params: { ...form.params, ...params } } } as Partial<Entity>)])).toThrow(/vérins/);
    expect(() => room([deckOf({ mode: 'signal' })])).toThrow(/commande/);
    expect(() => room([deckOf({ dials: { angle: 'absent' } })])).toThrow(/réglage/);
  });

  it('au repos elle est basse et à plat ; R-01 y monte en roulant, elle se lève puis penche, et se repose après lui', () => {
    const world = new World(room([deckOf({ motion: 'still', angle: 15 })]));
    world.player.splice(0, 3, 0, 0, 1.4);
    world.heading = 0;
    for (let i = 0; i < 600 && world.player[2] > 0; i++) world.drive(1, 0, 1 / 60);
    expect(world.player[1]).toBeCloseTo(JACK_LOW, 3);
    stand(world, 6);
    expect(world.player[1]).toBeCloseTo(0.6, 1);
    expect(lean(world)).toBeCloseTo(15, 1);
    world.player.splice(0, 3, -2.5, 0, 0);
    stand(world, 6);
    expect(world.jacks!.pose('plateau')).toMatchObject({ gx: 0, gz: 0 });
    expect(world.jacks!.pose('plateau')!.y).toBeCloseTo(JACK_LOW, 3);
  });

  it('le côté qui descend suit le réglage', () => {
    for (const [toward, axis, sign] of [[0, 2, -1], [90, 0, 1], [180, 2, 1], [270, 0, -1]] as const) {
      const world = aboard({ motion: 'still', angle: 10, toward });
      stand(world, 6);
      expect(Math.sign(world.deckNormal![axis]), `${toward}°`).toBe(sign);
    }
  });

  it('l’angle ne dépasse pas ce que la hauteur permet : aucun coin ne touche le sol', () => {
    const [w, , d] = deckOf().size, h = deckOf().form!.params.h!;
    expect(reachedAngle(w, d, h)).toBeGreaterThan(35);
    expect(reachedAngle(w, d, 0.3)).toBeLessThan(20);
    for (const motion of ['swirl', 'all', 'jolts'] as const) {
      const world = aboard({ motion, angle: 35, period: 1.6 }, 'compact');
      for (let i = 0; i < 1200; i++) {
        world.drive(0, 0, 1 / 60);
        const { y, gx, gz } = world.jacks!.pose('plateau')!;
        expect(y - 0.06 - Math.abs(gx) * w / 2 - Math.abs(gz) * d / 2).toBeGreaterThan(-0.03);
      }
    }
  });

  it('chaque forme a son équilibre : l’humanoïde trébuche le premier, puis le tank debout ; le compact tient', () => {
    const losses = (mode: RobotModeId, angle: number) => { const world = aboard({ motion: 'still', angle }, mode); stand(world, 10); return world.controlLosses; };
    expect([10, 20, 25, 35].map(angle => losses('compact', angle) > 0)).toEqual([false, false, false, false]);
    expect([10, 20, 25].map(angle => losses('tall', angle) > 0)).toEqual([false, false, true]);
    expect([10, 20, 25].map(angle => losses('humanoid', angle) > 0)).toEqual([false, true, true]);
  });

  it('déséquilibré sur une forte pente, il glisse et tombe ; sans la réaction (réglage du robot), il tient', () => {
    const steep = { motion: 'still', angle: 35 } as const;
    const falls = aboard(steep, 'humanoid');
    stand(falls, 8);
    expect(falls.player[1]).toBeCloseTo(0, 2);
    expect(Math.abs(falls.player[2])).toBeGreaterThan(0.7);
    const steady = aboard(steep, 'humanoid', { deckBalance: false });
    stand(steady, 8);
    expect(steady.controlLosses).toBe(0);
    expect(steady.player[1]).toBeCloseTo(0.6, 1);
  });

  it('la vitesse compte : la même pente, atteinte par secousses, le fait trébucher', () => {
    const count = (motion: Jacks['motion']) => { const world = aboard({ motion, angle: 15, period: 1.6 }, 'tall'); stand(world, 20); return world.controlLosses; };
    expect(count('swirl')).toBe(0);
    expect(count('jolts')).toBeGreaterThan(0);
  });

  it('six vérins la font aussi glisser et tourner sous R-01, qui suit ; trois non', () => {
    const run = (count: 3 | 6) => { const world = aboard({ count, motion: 'all', angle: 8 }); stand(world, 8); return world; };
    expect(Math.hypot(run(6).player[0], run(6).player[2])).toBeGreaterThan(0.01);
    expect(run(3).player[0]).toBe(0);
  });

  it('des boutons à crans choisissent mouvement, angle et vitesse en jeu', () => {
    const button = (id: string, x: number, count: number) => ({ id, label: id, position: [x, 0.4, 3], size: [0.14, 0.2, 0.07], color: '#58d8a0', solid: false, mechanism: { type: 'step-button', count } }) as Entity;
    const world = new World(room([deckOf({ motion: 'all', angle: 30, dials: { motion: 'm', angle: 'a' } }), button('m', 0, 7), button('a', 1, 7)], 'compact'));
    const press = (id: string, x: number) => { world.player.splice(0, 3, x, 0, 2.7); world.heading = Math.PI; expect(world.interact(id)).toBe(true); };
    press('a', 1);
    press('a', 1);
    world.player.splice(0, 3, 0, JACK_LOW, 0);
    stand(world, 6);
    // First notch of the motion: a fixed lean; third of the angle: 15°.
    expect(lean(world)).toBeCloseTo(15, 1);
  });

  it('une partie reprise continue au même point', () => {
    const world = aboard({ motion: 'all', angle: 20 }, 'humanoid', {}, 0.2);
    stand(world, 4.3);
    const saved = world.snapshot(), before = world.controlLosses;
    const again = World.restore(world.room, structuredClone(saved))!;
    stand(world, 3);
    stand(again, 3);
    expect(again.player).toEqual(world.player);
    expect(again.jacks!.pose('plateau')).toEqual(world.jacks!.pose('plateau'));
    expect(again.controlLosses).toBe(world.controlLosses - before);
  });

  it('un niveau sans vérins n’en porte rien ; les deux cartes sont dans Plateformes', () => {
    expect(new World(room([])).jacks).toBeUndefined();
    expect(EQUIPMENT.platform.models.map(model => model.value)).toEqual(expect.arrayContaining(['prefab:platform-jacks-3', 'prefab:platform-jacks-6']));
  });
});
