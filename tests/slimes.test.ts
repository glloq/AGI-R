import { describe, expect, it } from 'vitest';
import { slime, slimeRoom } from '../src/content/maps/essai-slime';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity } from '../src/content/room';
import { World } from '../src/runtime/world';

const box = (id: string, position: [number, number, number], size: [number, number, number]) => ({ id, label: id, shape: 'box', position, size, color: '#888888', solid: true }) as Entity;
/** The ground of the study with these slimes and objects only, no reaction. */
function world(...entities: Entity[]) {
  const room = slimeRoom();
  return new World(roomSchema.parse({ ...room, reactions: [], entities: [...room.entities.filter(entity => !entity.slime), ...entities] }));
}
const put = (w: World, x: number, z: number, y = 0) => { w.player[0] = x; w.player[1] = y; w.player[2] = z; };
const run = (w: World, seconds: number) => { for (let i = 0; i < seconds * 30; i++) w.step(0, 0, 1 / 30); };
const first = (w: World) => w.slimes!.actors[0]!;

describe('Slimes dans le monde (essai, docs/147)', () => {
  it('le chasseur va toucher R-01, le curieux s’arrête avant, aucun n’entre dans R-01', () => {
    for (const temper of ['hunter', 'curious'] as const) {
      const w = world(slime('s', 's', [5, 5.5], temper));
      put(w, 1.5, 5.5);
      run(w, 6);
      expect(first(w).contact).toBe(temper === 'hunter');
      expect(first(w).at[0] - 1.5).toBeGreaterThanOrEqual(0.55 - 1e-6);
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
    run(door, 8);
    expect(first(door).contact).toBe(true);
    const ramp = world(slime('s', 's', [6, 5.5], 'hunter'),
      { ...box('r', [3.5, 0.3, 5.5], [2, 0.6, 1.5]), shape: 'ramp', slope: '-x', solid: false }, box('haut', [1.5, 0.3, 5.5], [2, 0.6, 1.5]));
    put(ramp, 1, 5.5, 0.6);
    run(ramp, 8);
    expect(first(ramp).contact).toBe(true);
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
});
