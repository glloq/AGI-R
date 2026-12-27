import { describe, expect, it } from 'vitest';
import { slime, slimeRoom } from './essai-slime';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity } from '../src/content/room';
import type { Reaction } from '../src/content/reactions';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { soundsForPlay } from '../src/content/sound-export';
import { actionKey, objectActions, objectTriggers, reactionObjects, reactionSentence } from '../src/content/reaction-words';
import { cuesOf, isSoundSource, usageOf } from '../src/apps/sound-editor/source-kind';
import { at, directValides, settle } from './complexe-kit';
import { inspectorProfile } from '../src/content/inspector-profile';
import { World } from '../src/runtime/world';

const room = (reactions: object[], ...entities: Entity[]) => {
  const base = slimeRoom();
  return roomSchema.parse({ ...base, reactions, entities: [...base.entities.filter(entity => !entity.slime), ...entities] });
};
const put = (w: World, x: number, z: number) => { w.player[0] = x; w.player[1] = 0; w.player[2] = z; };
const run = (w: World, seconds: number, each?: () => void) => { for (let i = 0; i < seconds * 30; i++) { w.step(0, 0, 1 / 30); each?.(); } };
const first = (w: World) => w.slimes!.actors[0]!;
const heard = (w: World) => w.slimeCues.map(cue => cue.event);
const hunter = (more: object = {}) => slime('s', 'Slime', [5, 5.5], 'hunter', more);

describe('Ordres au slime (SLIME-2)', () => {
  it('endormi, il ne bouge pas et ne touche pas R-01 ; réveillé, il le poursuit', () => {
    const w = new World(room([], hunter({ asleep: true })));
    put(w, 3, 5.5);
    run(w, 4);
    expect(first(w).at).toEqual([5, 0.35, 5.5]);
    expect(heard(w)).toEqual([]);
    w.slimes!.order('s', 'wake');
    run(w, 4);
    expect(heard(w).slice(0, 2)).toEqual(['sees', 'touches']);
    w.slimes!.order('s', 'sleep');
    run(w, 3);
    const still = [...first(w).at];
    run(w, 3);
    expect(first(w).at).toEqual(still);
  });

  it('renvoyé chez lui, il ignore R-01 en chemin, le dit en arrivant, puis guette de nouveau', () => {
    const w = new World(room([], hunter()));
    put(w, 1.5, 5.5);
    run(w, 3);
    expect(first(w).at[0]).toBeLessThan(3);
    w.slimeCues.length = 0;
    w.slimes!.order('s', 'home');
    let arrived = -1;
    for (let i = 0; i < 300 && arrived < 0; i++) { w.step(0, 0, 1 / 30); if (heard(w).includes('home')) arrived = i; }
    expect(arrived).toBeGreaterThan(0);
    expect(heard(w)).toEqual(['loses', 'home']);
    expect(Math.hypot(first(w).at[0] - 5, first(w).at[2] - 5.5)).toBeLessThan(0.2);
    run(w, 4);
    expect(heard(w)).toContain('touches');
  });

  it('enfermé, il renonce à rentrer au bout de quelques secondes, sans dire qu’il y est', () => {
    const w = new World(room([], hunter()));
    put(w, 14, 1);
    w.slimes!.actors[0]!.at.splice(0, 3, 11.5, 0.35, 5.5);
    w.slimes!.order('s', 'home');
    // A crate across the only way back.
    const wall = new World(room([], hunter(), { id: 'mur', label: 'mur', shape: 'box', position: [9, 1, 3.5], size: [0.4, 2, 1.4], color: '#888888', solid: true } as Entity));
    put(wall, 14, 1);
    wall.slimes!.actors[0]!.at.splice(0, 3, 11.5, 0.35, 5.5);
    wall.slimes!.order('s', 'home');
    run(wall, 30);
    expect(heard(wall)).not.toContain('home');
    expect(first(wall).order).toBe('free');
  });

  it('patrouille aller-retour ou en boucle, part après R-01, puis reprend', () => {
    for (const closed of [false, true]) {
      const w = new World(room([], slime('s', 'Slime', [5, 5.5], 'curious', { sight: 2, patrol: { points: [[-2, 0], [-2, -1.5]], ...(closed ? { closed: true } : {}) } })));
      put(w, 14, 1);
      const seen = new Set<string>();
      const near = (x: number, z: number) => Math.hypot(first(w).at[0] - x, first(w).at[2] - z) < 0.2;
      const order: string[] = [];
      run(w, 40, () => { for (const [name, x, z] of [['chez lui', 5, 5.5], ['1', 3, 5.5], ['2', 3, 4]] as const) if (near(x, z) && order.at(-1) !== name) { order.push(name); seen.add(name); } });
      expect(order.slice(0, 5)).toEqual(closed ? ['chez lui', '1', '2', 'chez lui', '1'] : ['chez lui', '1', '2', '1', 'chez lui']);
      put(w, first(w).at[0] + 1.5, 5.5);
      run(w, 2);
      expect(heard(w)).toContain('sees');
      put(w, 14, 1);
      run(w, 20);
      expect(heard(w).at(-1)).toBe('loses');
      const from = [...first(w).at];
      run(w, 3);
      expect(first(w).at).not.toEqual(from);
    }
  });

  it('une réaction le commande, et la sauvegarde garde son ordre et sa marche', () => {
    const reactions = [{ id: 'fuite', label: 'Fuite', when: [{ on: 'slime', entity: 's', event: 'touches' }], do: [{ do: 'slime', entity: 's', order: 'home' }] }];
    const source = room(reactions, hunter({ patrol: { points: [[0, -2]] } }));
    const w = new World(source);
    put(w, 2.5, 5.5);
    for (let i = 0; i < 300 && first(w).order !== 'home'; i++) w.step(0, 0, 1 / 30);
    expect(first(w).order).toBe('home');
    run(w, 1.5);
    const saved = JSON.parse(JSON.stringify(w.snapshot()));
    const again = World.restore(source, saved)!;
    expect(first(again).order).toBe('home');
    run(w, 3); run(again, 3);
    expect(first(again).at).toEqual(first(w).at);
    // A save of SLIME-1 knows nothing of it.
    const old = JSON.parse(JSON.stringify(saved));
    for (const actor of Object.values(old.slimes.actors) as Record<string, unknown>[]) for (const key of ['order', 'way', 'stop', 'back', 'near', 'stuck']) delete actor[key];
    expect(World.restore(source, old)).toBeDefined();
  });

  it('Orchestrer le propose dans « Quand » et « Faire », refuse un autre objet, et dit sa patrouille', () => {
    const one = room([], hunter({ asleep: true, patrol: { points: [[0, -2]] } }));
    const it = one.entities.find(entity => entity.slime)!;
    expect(reactionObjects(one)).toContain(it);
    expect(inspectorProfile(it).signals).toBe(true);
    expect(objectTriggers(it).map(choice => choice.label)).toEqual(['voit R-01', 'perd R-01 de vue', 'touche R-01', 'est rentré chez lui', 'saute']);
    const actions = objectActions(one, it);
    expect(actions.map(choice => choice.label)).toEqual(['Endormir', 'Réveiller', 'Renvoyer chez lui', 'Petit saut', 'Grand saut']);
    for (const choice of actions) expect(actionKey(choice.make())).toBe(choice.value);
    const reaction = { id: 'r', label: 'R', when: [objectTriggers(it)[2]!.make()], do: [actions[0]!.make()], rerun: 'ignore' } as Reaction;
    expect(reactionSentence(one, reaction)).toBe('Quand « Slime » touche R-01 : Endormir « Slime ».');
    expect(builtinBehaviours(one.entities, id => id).find(line => line.entity === 's')!.sentences.join(' ')).toMatch(/patrouille, aller-retour, 1 point.*endormi/);
    expect(() => room([{ id: 'r', label: 'R', when: [{ on: 'level-starts' }], do: [{ do: 'slime', entity: 'caisse-1', order: 'wake' }] }], hunter())).toThrow(/slime absent/);
  });

  it('Sons liste ses sons, et l’export pour le jeu garde ceux que l’auteur a changés', () => {
    const it = { ...hunter(), soundCues: { thud: 'click' } } as Entity;
    expect(isSoundSource(it)).toBe(true);
    expect(cuesOf(it).map(cue => usageOf(it, cue))).toEqual(['Quand il voit R-01', 'Quand il touche R-01', 'Quand il est rentré chez lui', 'Quand il saute']);
    expect(JSON.stringify(soundsForPlay(room([], it)).room)).toContain('"soundCues":{"thud":"click"}');
  });

  it('Complexe : la porte sombre réveille le slime, sa fermeture le renvoie dormir', () => {
    const w = new World(directValides());
    const it = () => w.slimes!.actor('slime-sombre')!;
    at(w, 8.55, 4.35, -Math.PI / 2);
    settle(w);
    expect(it().order).toBe('asleep');
    expect(w.apply({ type: 'interact', entity: 'bouton-sombre' })).toBeTruthy();
    run(w, 1);
    expect(it().order).toBe('free');
    run(w, 6);
    expect(Math.hypot(it().at[0] - 11.3, it().at[2] - 4.2)).toBeGreaterThan(0.3);
    expect(w.apply({ type: 'interact', entity: 'bouton-sombre' })).toBeTruthy();
    run(w, 15);
    expect(it().order).toBe('asleep');
  });
});
