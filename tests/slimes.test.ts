import { describe, expect, it } from 'vitest';
import { slime, slimeRoom } from './essai-slime';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity } from '../src/content/room';
import { createPiece } from '../src/content/pieces';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { familiesOf } from '../src/runtime/families';
import { World } from '../src/runtime/world';
import { slimePlace } from '../src/rendering/slime/place';

const box = (id: string, position: [number, number, number], size: [number, number, number]) => ({ id, label: id, shape: 'box', position, size, color: '#888888', solid: true }) as Entity;
/** The ground of the study with these slimes and objects only, no reaction. */
function world(...entities: Entity[]) {
  const room = slimeRoom();
  return new World(roomSchema.parse({ ...room, reactions: [], entities: [...room.entities.filter(entity => !entity.slime), ...entities] }));
}
const put = (w: World, x: number, z: number, y = 0) => { w.player[0] = x; w.player[1] = y; w.player[2] = z; };
const run = (w: World, seconds: number) => { for (let i = 0; i < seconds * 30; i++) w.step(0, 0, 1 / 30); };
const touches = (w: World, seconds: number) => {
  for (let i = 0; i < seconds * 30; i++) {
    w.step(0, 0, 1 / 30);
    if (first(w).contact) return true;
  }
  return false;
};
const first = (w: World) => w.slimes!.actors[0]!;

describe('Slimes dans le monde (docs/147)', () => {
  it('un slime animé est dessiné sur son corps, où qu’il soit allé, à la hauteur que donne l’animation', () => {
    expect(slimePlace([9, 0.35, 5], [2, 0.35, 5.5], [9.4, 0.6, 5])).toEqual([2, 0.6, 5.5]);
    expect(slimePlace([9, 0.35, 5], [2, 0.35, 5.5], undefined)).toEqual([2, 0.35, 5.5]);
  });

  it('le chasseur va toucher R-01, le curieux s’arrête avant, aucun n’entre dans R-01', () => {
    for (const temper of ['hunter', 'curious'] as const) {
      const w = world(slime('s', 's', [5, 5.5], temper));
      put(w, 1.5, 5.5);
      let touched = false;
      for (let i = 0; i < 180; i++) {
        w.step(0, 0, 1 / 30);
        touched ||= first(w).contact;
        expect(first(w).at[0] - 1.5).toBeGreaterThanOrEqual(0.55 - 1e-6);
      }
      expect(touched).toBe(temper === 'hunter');
    }
  });

  it('un mur cache R-01 : il ne bouge pas', () => {
    const w = world(slime('s', 's', [7, 5.5], 'hunter'));
    put(w, 11, 5.5);
    run(w, 5);
    expect(first(w).at).toEqual([7, 0.35, 5.5]);
  });

  it('passe un passage de 75 cm et monte une rampe', () => {
    const door = world(slime('s', 's', [5, 5], 'hunter'), box('a', [3, 1, 4.125], [0.2, 2, 2]), box('b', [3, 1, 6.375], [0.2, 2, 1]));
    put(door, 1.2, 5.5);
    expect(touches(door, 8)).toBe(true);
    const ramp = world(slime('s', 's', [6, 5.5], 'hunter'),
      { ...box('r', [3.5, 0.3, 5.5], [2, 0.6, 1.5]), shape: 'ramp', slope: '-x', solid: false }, box('haut', [1.5, 0.3, 5.5], [2, 0.6, 1.5]));
    put(ramp, 1, 5.5, 0.6);
    expect(touches(ramp, 8)).toBe(true);
    expect(first(ramp).at[1]).toBeCloseTo(0.95, 2);
  });

  it('ne tombe pas dans un trou et ne monte pas une marche de 15 cm (limites connues)', () => {
    const pit = world(slime('s', 's', [6, 5.5], 'hunter'),
      { ...box('t', [3.5, 0.05, 5.8], [1, 0.1, 2.2]), solid: false, mechanism: { type: 'zone', pit: true } } as Entity);
    put(pit, 1, 5.5);
    run(pit, 8);
    expect(first(pit).at[0]).toBeGreaterThan(4.35 - 0.01);
    const step = world(slime('s', 's', [5, 5.5], 'hunter'), box('m', [1.5, 0.075, 5.5], [3, 0.15, 1.8]));
    put(step, 1, 5.5, 0.15);
    run(step, 8);
    expect(first(step).at[1]).toBeCloseTo(0.35, 5);
  });

  it('« touche R-01 » déclenche une réaction : la partie est perdue', () => {
    const w = new World(slimeRoom());
    put(w, 11, 5.5);
    run(w, 6);
    expect(w.snapshot()).toMatchObject({ failure: 'Attrapé par le slime' });
  });

  it('après avoir touché R-01, il recule, puis revient', () => {
    const w = world(slime('s', 's', [5, 5.5], 'hunter'));
    put(w, 1.5, 5.5);
    expect(touches(w, 6)).toBe(true);
    const x = first(w).at[0];
    run(w, 1.5);
    expect(first(w).at[0] - x).toBeGreaterThan(0.8);
    expect(touches(w, 4)).toBe(true);
  });

  it('deux chasseurs n’enferment pas R-01 dans un coin', () => {
    const w = world(slime('a', 'a', [5, 5.5], 'hunter'), slime('b', 'b', [5, 4.5], 'hunter'));
    put(w, 0.4, 6.6);
    run(w, 8);
    for (let i = 0; i < 300 && w.player[0] < 3; i++) w.step(1, 0, 1 / 30);
    expect(w.player[0]).toBeGreaterThanOrEqual(3);
  });

  it('une sauvegarde le reprend où il est, et la suite est la même', () => {
    const w = world(slime('s', 's', [5, 5.5], 'hunter'));
    put(w, 1.5, 5.5);
    for (const seconds of [1, 2.9, 3.5]) {
      run(w, seconds);
      const back = World.restore(w.room, JSON.parse(JSON.stringify(w.snapshot())))!;
      expect(back).toBeDefined();
      expect(back.slimes!.snapshot()).toEqual(w.slimes!.snapshot());
      run(back, 2);
      const twin = World.restore(w.room, w.snapshot())!;
      run(twin, 2);
      expect(back.slimes!.snapshot()).toEqual(twin.slimes!.snapshot());
    }
  });

  it('une sauvegarde d’avant le slime se reprend, un slime inconnu est refusé', () => {
    const w = world(slime('s', 's', [5, 5.5], 'hunter'));
    const { slimes, ...old } = w.snapshot();
    expect(World.restore(w.room, old)).toBeDefined();
    expect(World.restore(w.room, { ...old, slimes: { ...slimes!, actors: { autre: slimes!.actors.s! } } })).toBeUndefined();
  });

  it('se pose depuis le catalogue ; son code n’est demandé que par un niveau qui en a', () => {
    const piece = createPiece({ entities: [] }, 'slime', 2, 3);
    expect(piece.slime).toEqual({ temper: 'curious', jump: 'random' });
    expect(piece.position).toEqual([2, 0.12, 3]);
    expect(familiesOf({ entities: [piece] })).toContain('slimes');
    expect(familiesOf({ entities: [box('b', [0, 0, 0], [1, 1, 1])] })).not.toContain('slimes');
    expect(builtinBehaviours([piece], id => id)[0]!.sentences.join()).toContain('voit R-01');
  });

  it('refuse un slime qui a déjà un autre rôle', () => {
    const room = slimeRoom();
    const bad = { ...slime('s', 's', [5, 5.5], 'hunter'), route: { points: [[1, 0, 0]] } };
    expect(roomSchema.safeParse({ ...room, reactions: [], entities: [...room.entities.filter(entity => !entity.slime), bad] }).success).toBe(false);
  });
});
