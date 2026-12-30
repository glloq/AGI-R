// docs/240: what the level cannot end without, and the player may lose for good.
import { describe, expect, it } from 'vitest';
import { demoRoom } from '../src/content/demos/demo-kit';
import { floorPlanSchema } from '../src/content/room';
import { stairsShape, storeyElevation } from '../src/content/floor-plan-storeys';
import { labCatalog } from '../src/content/lab-catalog';
import { CARRIED_MAX, levelLosses } from '../src/content/level-losses';
import { levelReview } from '../src/content/level-review';
import { readRoom } from '../src/content/room-migrations';
import { INVENTORY_CAPACITY, World } from '../src/runtime/world';
import { door, goal, lever, row, thing } from './fixtures/journey-room';

type Extra = Record<string, unknown>;
const key = (id: string, x: number) => thing(id, x, { type: 'item' });
const socket = (id: string, x: number, item: string) => thing(id, x, { type: 'socket', item });
const crate = (id: string, x: number, more: Extra = {}) => ({ id, label: 'Caisse', position: [x, 0.2, 2.7], size: [0.4, 0.4, 0.4], color: '#996633', solid: true, mechanism: { type: 'push-block', weight: 5 }, ...more });
const plate = (x: number, threshold = 5) => ({ id: 'balance', label: 'Balance', position: [x, 0.02, 0.7], size: [0.6, 0.04, 0.6], color: '#888888', solid: false, mechanism: { type: 'weight-plate', threshold } });
const hole = (x: number, size: readonly [number, number]) => ({ id: 'trou', label: 'Trou noir', position: [x, 0.05, 2], size: [size[0], 0.1, size[1]], color: '#000000', solid: false, mechanism: { type: 'zone', pit: true } });
const deck = (x: number) => ({ id: 'pont', label: 'Pont', position: [x, 0.035, 2], size: [0.7, 0.07, 0.8], color: '#888888', solid: true });
const lost = (room: Parameters<typeof levelLosses>[0]) => levelLosses(room).map(item => item.entity);

describe('une caisse et un trou noir', () => {
  /** The crate opens the door to the exit; the hole is in its room, « a ». */
  const make = (entities: Extra[], more: Extra = {}) => row(['a', 'b'], { entities: [plate(3.4), goal(6), ...entities], links: [{ from: 'balance', to: door('b') }], ...more });

  it('un grand trou la garde : dit, sur la caisse, dans « À vérifier »', () => {
    const room = make([crate('caisse', 0.5), hole(1.6, [2.6, 2.6])]);
    expect(lost(room)).toEqual(['caisse']);
    const line = levelReview(room).find(item => item.entity === 'caisse')!;
    expect(line.text).toContain('« Caisse » peut finir dans « Trou noir »');
    expect(line.text).toContain('Remettre à sa place');
  });

  it('dans le jeu, R-01 la perd bien : elle glisse sur le trou, hors de portée de E', () => {
    const base = make([crate('caisse', 1.6, { position: [1.6, 0.2, 0.9] }), hole(1.6, [2.6, 2.6])]);
    const world = new World(readRoom({ ...base, spawn: [1.6, 0, 0.35], spawnHeading: 180 }));
    const block = world.room.entities.find(entity => entity.id === 'caisse')!;
    for (let i = 0; i < 400 && world.interact('caisse'); i++) world.drive(0, 0, 1 / 30);
    expect(world.falls).toBe(0);
    expect(world.interact('caisse')).toBe(false);
    expect(world.position(block)[2]).toBeGreaterThan(1.05);
  });

  it('un petit trou, un pont au milieu, un bouton de remise en place, une autre caisse : rien à dire', () => {
    const big = hole(1.6, [2.6, 2.6]);
    expect(lost(make([crate('caisse', 0.5), hole(1.6, [1.2, 1.2])]))).toEqual([]);
    expect(lost(make([crate('caisse', 0.5), big, deck(1.6)]))).toEqual([]);
    expect(lost(make([crate('caisse', 0.5), crate('autre', 0.5, { position: [0.5, 0.2, 3.5] }), big]))).toEqual([]);
    expect(lost(make([crate('caisse', 0.5), big, lever('retour', 3)], { reactions: [{ id: 'r', label: 'Remettre', when: [{ on: 'activated', entity: 'retour' }], do: [{ do: 'place-block', entity: 'caisse' }] }] }))).toEqual([]);
  });

  it('un trou du sol la fait tomber à l’étage du dessous, sa balance est au-dessus ; une rambarde la retient', () => {
    const make = (rail: boolean) => {
      const base = row(['a', 'b']);
      const plan = base.floorPlan!;
      const up = floorPlanSchema.parse({ ...plan, storeys: [{ label: 'Bas' }, { label: 'Étage' }], rooms: [...plan.rooms.map(item => ({ ...item, storey: 1 })), { ...plan.rooms[0]!, id: 'cave', label: 'Cave' }],
        doors: plan.doors.map(item => ({ ...item, storey: 1 })), wells: [{ id: 'puits', storey: 1, x: 1.2, z: 2.6, width: 1, depth: 1, ...(rail ? { rail: true } : {}) }] });
      const floor = storeyElevation(up, 1);
      const raise = (entity: Extra) => ({ ...entity, position: (entity.position as number[]).map((value, axis) => (axis === 1 ? value + floor : value)) });
      const room = demoRoom(up as never, 'puits', 'Puits', { spawn: [2, floor, 1], entities: () => [] } as never);
      return readRoom({ ...room, entities: [...room.entities, ...[crate('caisse', 2.4), plate(3.4), goal(6)].map(raise)], links: [...room.links, { from: 'balance', to: door('b') }] });
    };
    expect(levelLosses(make(false)).map(item => item.text)).toEqual([expect.stringContaining('tomber à l’étage du dessous')]);
    expect(lost(make(true))).toEqual([]);
  });

  /** Two storeys, one long room on each, joined by stairs; the crate, its plate and the exit upstairs. */
  const stairway = (steps: 'robot' | 'human', more: Extra = {}, plateUp = true) => {
    const plan = row(['a', 'b']).floorPlan!;
    const long = (id: string, storey?: number) => ({ ...plan.rooms[0]!, id, label: id, width: 12, ...(storey ? { storey } : {}) });
    const up = floorPlanSchema.parse({ ...plan, storeys: [{ label: 'Bas' }, { label: 'Haut' }], rooms: [long('bas'), long('haut', 1)], doors: [], stairs: [{ id: 'e', x: 2.5, z: 2, direction: '+x', steps, width: 1.4 }] });
    const { top: [x], rise } = stairsShape(up, up.stairs[0]!);
    const room = demoRoom(up as never, 'marches', 'Marches', { spawn: [x + 1.3, rise, 2], entities: () => [] } as never);
    const raise = (entity: Extra, by = rise) => ({ ...entity, position: (entity.position as number[]).map((value, axis) => (axis === 1 ? value + by : value)) });
    return readRoom({ ...room, spawnHeading: 90, entities: [...room.entities, raise(crate('caisse', 0, { position: [x + 0.6, 0.2, 2], ...more })), raise(plate(11.4), plateUp ? rise : 0), raise(goal(11, true))], links: [...room.links, { from: 'balance', to: 'fin' }] });
  };

  it('un escalier : la caisse y tombe et n’en remonte pas ; dans le jeu aussi', () => {
    for (const steps of ['robot', 'human'] as const) {
      const room = stairway(steps);
      expect(levelLosses(room).map(item => item.text), steps).toEqual([expect.stringContaining('tomber à l’étage du dessous')]);
      const drive = (world: World) => { for (let i = 0; i < 600; i++) world.drive(1, 0, 1 / 30); return world.position(world.room.entities.find(entity => entity.id === 'caisse')!)[1]; };
      expect(drive(new World(room)), steps).toBeCloseTo(0.2, 2);
      const below = { ...room, spawn: [1.2, 0, 2], spawnHeading: -90, entities: room.entities.map(entity => entity.id === 'caisse' ? { ...entity, position: [1.9, 0.2, 2] } : entity) };
      expect(drive(new World(readRoom(below))), steps).toBeCloseTo(0.2, 2);
    }
  });

  it('un escalier, sans alerte : caisse qui se porte ou se traîne, qui glisse sur les pentes, balance en bas', () => {
    expect(lost(stairway('robot', { grippable: true }))).toEqual([]);
    expect(lost(stairway('robot', { hold: { how: 'drag' } }))).toEqual([]);
    expect(lost(stairway('robot', { physics: { mass: 8, gravity: true, slide: true } }))).toEqual([]);
    expect(lost(stairway('robot', {}, false))).toEqual([]);
  });

  it('une porte trop étroite pour la caisse : dite ; assez large, ou un autre passage : rien', () => {
    const make = (width: number, size: number, ...others: Extra[]) => row(['a', 'b'], { doors: { b: { auto: true, width } }, entities: [crate('caisse', 1.5, { position: [1.5, size / 2, 2.7], size: [size, size, size] }), plate(7), goal(6, true), ...others], links: [{ from: 'balance', to: 'fin' }] });
    expect(levelLosses(make(0.8, 1)).map(item => item.text)).toEqual([expect.stringContaining('« Caisse » (100 cm) est trop large')]);
    expect(lost(make(1.2, 1))).toEqual([]);
    expect(lost(make(0.8, 0.4))).toEqual([]);
    expect(lost(make(0.8, 1, { id: 'remplacante', label: 'Autre', position: [5, 0.2, 3], size: [0.4, 0.4, 0.4], color: '#996633', solid: true, mechanism: { type: 'push-block', weight: 5 } }))).toEqual([]);
  });

  it('une caisse dont le niveau se passe, ou déjà sur sa balance : rien à dire', () => {
    const big = hole(1.6, [2.6, 2.6]);
    expect(lost(row(['a', 'b'], { entities: [plate(3.4), goal(2), crate('caisse', 0.5), big], links: [{ from: 'balance', to: door('b') }] }))).toEqual([]);
    expect(lost(make([crate('caisse', 3.4, { position: [3.4, 0.24, 0.7] }), big]))).toEqual([]);
  });
});

describe('une clé', () => {
  it('quatre objets inutiles peuvent remplir les mains ; trois, jamais', () => {
    expect(CARRIED_MAX).toBe(INVENTORY_CAPACITY);
    const make = (count: number) => row(['a', 'b'], { entities: [key('cle', 1), socket('serrure', 3, 'cle'), goal(6), ...Array.from({ length: count }, (_, k) => key(`bibelot-${k}`, 1.5))], links: [{ from: 'serrure', to: door('b') }] });
    expect(lost(make(3))).toEqual([]);
    expect(lost(make(4))).toEqual(['cle']);
  });

  /** « c » is only entered by a teleport that never brings back. */
  const oneWay = (entities: Extra[], doors: Extra = {}) => row(['a', 'b', 'c'], {
    entities: [thing('saut', 3, { type: 'teleport', target: [10, 0, 2], axis: 'x', direction: 1, turn: 0 }), key('cle', 1), socket('serrure', 9, 'cle'), goal(11, true), ...entities],
    links: [{ from: 'serrure', to: 'fin' }], doors: { b: { auto: true }, ...doors },
  });

  it('laissée derrière un passage sans retour : dite', () => {
    const room = oneWay([]);
    expect(lost(room)).toEqual(['cle']);
    expect(levelLosses(room)[0]!.text).toContain('peut rester derrière');
  });

  it('un retour existe, ou la clé est après le passage : rien à dire', () => {
    expect(lost(oneWay([], { c: { auto: true } }))).toEqual([]);
    expect(lost(oneWay([thing('retour', 9.5, { type: 'teleport', target: [2, 0, 2], axis: 'x', direction: 1, turn: 0 })]))).toEqual([]);
    const after = oneWay([]);
    expect(lost({ ...after, entities: after.entities.map(entity => entity.id === 'cle' ? { ...entity, position: [9.5, 0.5, 1] } : entity) } as typeof after)).toEqual([]);
  });
});

it('cartes d’exemple : aucune alerte', async () => {
  for (const scene of labCatalog) expect(levelLosses(readRoom(await scene.load())), scene.key).toEqual([]);
});
