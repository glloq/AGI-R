import { describe, expect, it } from 'vitest';
import { slime, slimeRoom } from './essai-slime';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity } from '../src/content/room';
import { SLIME_JUMPS } from '../src/content/slime-jump';
import { EQUIPMENT, equipmentOf } from '../src/content/equipment';
import { World } from '../src/runtime/world';

const box = (id: string, position: [number, number, number], size: [number, number, number]) => ({ id, label: id, shape: 'box', position, size, color: '#888888', solid: true }) as Entity;
const small = (at: readonly [number, number], temper: 'curious' | 'hunter', more: object = {}): Entity => ({ ...slime('s', 'Slime', at, temper, more), position: [at[0], 0.12, at[1]], size: [0.24, 0.24, 0.24] });
const room = (reactions: object[], ...entities: Entity[]) => {
  const base = slimeRoom();
  return roomSchema.parse({ ...base, reactions, entities: [...base.entities.filter(entity => !entity.slime), ...entities] });
};
const world = (...entities: Entity[]) => new World(room([], ...entities));
const put = (w: World, x: number, z: number, y = 0) => { w.player.splice(0, 3, x, y, z); };
const run = (w: World, seconds: number, each?: () => void) => { for (let i = 0; i < seconds * 30; i++) { w.step(0, 0, 1 / 30); each?.(); } };
const first = (w: World) => w.slimes!.actors[0]!;
const feet = (w: World) => first(w).at[1] - first(w).entity.size[1] / 2;
const heard = (w: World) => w.slimeCues.map(cue => cue.event);
const hole = (id: string, x: number, z: number, width: number, depth: number) => ({ ...box(id, [x, 0.05, z], [width, 0.1, depth]), solid: false, mechanism: { type: 'zone', pit: true } }) as Entity;
const sizes = [['24 cm', small], ['70 cm', (at: readonly [number, number], temper: 'curious' | 'hunter', more: object = {}) => slime('s', 'Slime', at, temper, more)]] as const;

describe('Le slime trouve son chemin (SLIME-3)', () => {
  it.each(sizes)('fait le tour d’un trou et d’une palissade basse (%s)', (_, make) => {
    // R-01 stays in sight over both.
    const pit = world(make([6, 5.5], 'hunter'), hole('t', 3.5, 5.8, 1, 2.2));
    put(pit, 1, 5.5);
    run(pit, 15, () => expect(Math.abs(first(pit).at[0] - 3.5) < 0.5 && Math.abs(first(pit).at[2] - 5.8) < 1.1).toBe(false));
    expect(heard(pit)).toContain('touches');
    // A pocket open on its side: straight ahead, it is a dead end.
    const pocket = world(make([5, 5.5], 'hunter', { sight: 8 }), box('fond', [3, 0.05, 5.5], [0.2, 0.1, 1.8]), box('cote-a', [3.6, 0.05, 4.7], [1.2, 0.1, 0.2]), box('cote-b', [3.6, 0.05, 6.3], [1.2, 0.1, 0.2]));
    put(pocket, 1, 5.5);
    run(pocket, 20);
    expect(heard(pocket)).toContain('touches');
  });

  it('sans aucun passage, il attend sans danser ni traverser', () => {
    const w = world(small([5, 5.5], 'hunter', { sight: 8 }), box('barre', [3, 0.06, 3.5], [0.2, 0.12, 7]));
    put(w, 1, 5.5);
    run(w, 8);
    expect(heard(w)).toContain('sees');
    const at = [...first(w).at];
    run(w, 4);
    expect(first(w).at[0]).toBeGreaterThan(3.2);
    expect(Math.hypot(first(w).at[0] - at[0]!, first(w).at[2] - at[2]!)).toBeLessThan(0.3);
    expect(heard(w)).not.toContain('touches');
  });

  it.each(sizes)('R-01 passe la porte et tourne derrière le mur : il le retrouve (%s)', (_, make) => {
    const w = world(make([6, 3.5], 'hunter', { sight: 6 }));
    put(w, 7.5, 3.5);
    run(w, 1);
    expect(heard(w)).toEqual(['sees']);
    // Through the passage, then along the wall of the store, out of its sight.
    for (let i = 0; i < 90; i++) { put(w, 7.5 + i * 0.03, 3.5); w.step(0, 0, 1 / 30); }
    for (let i = 0; i < 60; i++) { put(w, 10.2, 3.5 + i * 0.04); w.step(0, 0, 1 / 30); }
    put(w, 10.2, 5.9);
    run(w, 12);
    expect(heard(w)).toContain('touches');
  });

  it('ne le trouvant pas, il renonce en une douzaine de secondes et reprend sa patrouille', () => {
    const w = world(small([5, 5.5], 'curious', { sight: 5, patrol: { points: [[-2, 0]] } }));
    put(w, 3, 5.5);
    run(w, 2);
    put(w, 14, 1);
    let away = 0;
    run(w, 16, () => { if (first(w).hunt) away++; });
    expect(heard(w).filter(event => event === 'loses')).toHaveLength(1);
    expect(away).toBeGreaterThan(0);
    expect(away).toBeLessThan(330);
    expect(first(w).hunt).toBeUndefined();
    run(w, 8);
    expect(Math.abs(first(w).at[2] - 5.5)).toBeLessThan(0.6);
  });

  it('une sauvegarde prise en chemin, en recherche ou en plein saut donne la même suite', () => {
    const w = world(small([6, 5.5], 'hunter', { jump: 'random', sight: 8 }), hole('t', 3.5, 5.8, 1, 2.2));
    put(w, 1, 5.5);
    const met = new Set<string>();
    for (let i = 0; i < 600; i++) {
      if (i === 330) put(w, 14, 1);
      w.step(0, 0, 1 / 30);
      const { hop, hunt, route } = first(w);
      const what = hop ? hop.phase : hunt ? 'hunt' : route ? 'route' : '';
      if (!what || met.has(what)) continue;
      met.add(what);
      const a = World.restore(w.room, JSON.parse(JSON.stringify(w.snapshot())))!, b = World.restore(w.room, w.snapshot())!;
      run(a, 3); run(b, 3);
      expect(a.slimes!.snapshot()).toEqual(b.slimes!.snapshot());
    }
    expect([...met].sort()).toEqual(['air', 'charge', 'hunt', 'land', 'route']);
  });
});

describe('Outils › Personnages (SLIME-3, FINITION-9)', () => {
  it('range le slime dans son outil, plus dans Industrie', () => {
    const one = room([], small([5, 5.5], 'hunter', { asleep: true }));
    expect(equipmentOf(one, 'enemy').map(({ id, detail }) => [id, detail])).toEqual([['s', 'Chasseur, endormi']]);
    expect(equipmentOf(one, 'industry')).toEqual([]);
    expect(EQUIPMENT.enemy.models.map(model => model.value)).toEqual(['z-pet', 'kit:quadruped', 'clerk', 'slime', 'kit:robot-vacuum', 'kit:drone', 'kit:agv', 'kit:pallet-agv', 'kit:pallet-truck']);
  });
});

describe('Les sauts du slime (SLIME-3)', () => {
  it('deux hauteurs, tirées au hasard, à la bonne altitude, et retour au sol', () => {
    const w = world(small([5, 5.5], 'curious', { sight: 1, jump: 'random', patrol: { points: [[-3.5, 0]] } }));
    put(w, 14, 1);
    const tops: number[] = [];
    let top = 0;
    run(w, 60, () => { const { hop } = first(w); if (hop) top = Math.max(top, feet(w)); else if (top) { tops.push(top); top = 0; expect(feet(w)).toBeCloseTo(0, 6); } });
    const low = tops.filter(value => Math.abs(value - SLIME_JUMPS.small.height) < 0.01), high = tops.filter(value => Math.abs(value - SLIME_JUMPS.big.height) < 0.01);
    expect(low.length + high.length).toBe(tops.length);
    expect(low.length).toBeGreaterThan(high.length);
    expect(high.length).toBeGreaterThan(0);
    expect(heard(w)).toContain('jumps');
  });

  it('le petit saut monte une marche de 15 cm, le grand passe une barrière de 60 cm ; sans saut, ni l’un ni l’autre', () => {
    for (const [jump, reached] of [['low', true], [undefined, false]] as const) {
      const w = world(small([5, 5.5], 'hunter', { ...(jump ? { jump } : {}) }), box('m', [1.5, 0.075, 3.5], [3, 0.15, 7]));
      put(w, 1, 5.5, 0.15);
      run(w, 8);
      expect(heard(w).includes('touches')).toBe(reached);
    }
    for (const [jump, reached] of [['high', true], ['low', false]] as const) {
      // A barrier hides R-01 from something this small: it crosses it on patrol.
      const w = world(small([5, 5.5], 'hunter', { jump, patrol: { points: [[-3.5, 0]] } }), box('b', [3, 0.3, 3.5], [0.2, 0.6, 7]));
      put(w, 14, 1);
      let least = 9;
      run(w, 15, () => { least = Math.min(least, first(w).at[0]); });
      expect(least < 1.8).toBe(reached);
    }
  });

  it('jamais à travers un plafond, un mur ni R-01, jamais dans un trou', () => {
    const w = world(small([6, 5.5], 'hunter', { jump: 'random', sight: 8 }), hole('t', 3.5, 5.8, 1, 2.2), box('dalle', [6, 0.9, 5.5], [2, 0.2, 3]), box('mur', [5, 0.5, 4], [0.1, 1, 1]));
    put(w, 1, 5.5);
    const inside = (body: Entity, size: number) => body.position.every((value, axis) => Math.abs(first(w).at[axis]! - value) < (body.size[axis]! + size) / 2 - 0.071);
    run(w, 60, () => {
      for (const id of ['dalle', 'mur']) expect(inside(w.room.entities.find(entity => entity.id === id)!, 0.24)).toBe(false);
      if (!first(w).hop) expect(Math.abs(first(w).at[0] - 3.5) < 0.5 && Math.abs(first(w).at[2] - 5.8) < 1.1).toBe(false);
      const [x, y, z] = first(w).at, p = w.player;
      expect(Math.abs(x - p[0]) < 0.3 && Math.abs(z - p[2]) < 0.3 && y - 0.12 < p[1] + 0.2).toBe(false);
    });
    expect(heard(w)).toContain('touches');
  });

  it('retombé sur R-01, il rebondit en arrière et l’a touché', () => {
    const w = world(small([5, 5.5], 'hunter'));
    put(w, 14, 1);
    w.slimes!.order('s', 'leap');
    run(w, 0.7);
    expect(first(w).hop?.phase).toBe('air');
    put(w, 5, 5.5);
    run(w, 3);
    expect(heard(w)).toContain('touches');
    expect(feet(w)).toBeCloseTo(0, 6);
    expect(Math.hypot(first(w).at[0] - 5, first(w).at[2] - 5.5)).toBeGreaterThan(0.3);
  });

  it('une réaction le fait sauter sur place, même endormi, et son saut en déclenche une autre', () => {
    const w = new World(room([
      { id: 'a', label: 'A', when: [{ on: 'level-starts' }], do: [{ do: 'slime', entity: 's', order: 'leap' }] },
      { id: 'b', label: 'B', when: [{ on: 'slime', entity: 's', event: 'jumps' }], do: [{ do: 'lose', text: 'Il a sauté' }] },
    ], small([5, 5.5], 'curious', { asleep: true })));
    put(w, 14, 1);
    let top = 0;
    run(w, 3, () => { top = Math.max(top, feet(w)); });
    expect(top).toBeGreaterThan(0.1);
    expect(w.snapshot()).toMatchObject({ failure: 'Il a sauté' });
    expect([first(w).at[0], first(w).at[2]]).toEqual([5, 5.5]);
  });
});
