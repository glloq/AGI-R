import { describe, expect, it } from 'vitest';
import { avoidLeg, avoidRouter, clearAnchor, fieldOf, GROUND, isObstacle, reroute, routeCrossings, supportIds, type Field } from '../src/content/floor-line-avoid';
import { legsOf, withLegs, type P2 } from '../src/content/floor-line-route';
import { floorLinesLabRoom } from './fixtures/scenes/floor-lines-lab';
import { levelIssues } from '../src/content/level-checks';
import type { Entity } from '../src/content/room';
import { floorLineSchema as routeSchema, type FloorLine as Route } from '../src/content/route-schema';
import { terrainOf } from '../src/rendering/floor-line-mesh';
import * as terrain from '../src/runtime/terrain';

const box = (id: string, x: [number, number], z: [number, number], height = 1, extra: Partial<Entity> = {}): Entity => ({
  id, label: id, position: [(x[0] + x[1]) / 2, height / 2, (z[0] + z[1]) / 2], size: [x[1] - x[0], height, z[1] - z[0]], color: '#888888', solid: true, ...extra,
} as Entity);
const floor = (size: number): Entity => ({ ...box('sol', [-size / 2, size / 2], [-size / 2, size / 2], 0.15), position: [0, -0.075, 0], structure: 'floor' } as Entity);

/** Whether a path (from `from`) enters a rectangle grown by `grow`. */
function enters(from: P2, path: readonly P2[], rect: { minX: number; maxX: number; minZ: number; maxZ: number }, grow: number) {
  const points = [from, ...path];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    for (let t = 0; t <= 1; t += 0.01) {
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[1] + (b[1] - a[1]) * t;
      if (x > rect.minX - grow && x < rect.maxX + grow && z > rect.minZ - grow && z < rect.maxZ + grow) return true;
    }
  }
  return false;
}

const along = (from: P2, path: readonly P2[]) => [from, ...path].every((point, i, all) => i === 0 || point[0] === all[i - 1]![0] || point[1] === all[i - 1]![1]);

describe('obstacles', () => {
  it('reprennent les règles du robot (copies vérifiées) et les supports du relief des lignes', () => {
    expect(GROUND).toEqual({ floor: terrain.BASE_FLOOR, step: terrain.STEP_HEIGHT });
    const room = floorLinesLabRoom();
    const supports = supportIds(room.entities);
    expect([...supports].sort()).toEqual(terrainOf(room.entities, terrain).supports.map(entity => entity.id).sort());
    expect([...supports].sort()).toEqual(['escalier', 'palier', 'rampe']);
  });

  it('gros meubles et murs, pas les petits meubles, les objets mobiles, les sols ni les portes', () => {
    const none = new Set<string>();
    expect(isObstacle(box('etabli', [0, 1.6], [0, 0.7], 0.9), none)).toBe(true);
    expect(isObstacle(box('chaise', [0, 0.44], [0, 0.44], 0.85), none)).toBe(false);
    expect(isObstacle(box('caisse', [0, 1], [0, 1], 0.5, { grippable: true }), none)).toBe(false);
    expect(isObstacle(box('plaque', [0, 1], [0, 1], 0.5, { mechanism: { type: 'plate' } } as Partial<Entity>), none)).toBe(false);
    expect(isObstacle(box('mur', [0, 4], [0, 0.15], 2.6, { structure: 'wall' }), none)).toBe(true);
    expect(isObstacle(box('porte', [0, 1], [0, 0.1], 2, { structure: 'door' }), none)).toBe(false);
    expect(isObstacle({ ...box('etagere', [0, 1.6], [0, 0.7], 0.4), position: [0.8, 1.5, 0.35] } as Entity, none)).toBe(false);
    const room = floorLinesLabRoom();
    const field = fieldOf(room.entities);
    expect(field.obstacles.map(item => item.id).sort()).toEqual(['armoire', 'etabli', 'machine', ...room.entities.filter(e => e.structure === 'wall').map(e => e.id)].sort());
    expect(field.floors).toHaveLength(5);
  });
});

describe('itinéraire', () => {
  const field: Field = fieldOf([floor(10), box('meuble', [-1, 1], [-1, 1])]);

  it('contourne une boîte avec le moins de virages, le long des axes, à distance', () => {
    const path = avoidLeg(field, [-3, 0], [3, 0], 0.08)!;
    expect(path).toBeDefined();
    expect(path).toHaveLength(3);
    expect(path.at(-1)).toEqual([3, 0]);
    expect(along([-3, 0], path)).toBe(true);
    expect(enters([-3, 0], path, field.obstacles[0]!, 0.09)).toBe(false);
    // Clear: the straight leg.
    expect(avoidLeg(field, [-3, -3], [3, -3], 0.08)).toEqual([[3, -3]]);
    // Not aligned: an L, one corner.
    expect(avoidLeg(field, [-3, -3], [3, -2], 0.08)).toHaveLength(2);
  });

  it('continue dans l’axe d’arrivée plutôt que de tourner tout de suite', () => {
    const a = avoidLeg(field, [-3, -3], [3, -2], 0.08, 'x')!;
    expect(a[0]![1]).toBe(-3);
    const b = avoidLeg(field, [-3, -3], [3, -2], 0.08, 'z')!;
    expect(b[0]![0]).toBe(-3);
  });

  it('passe par la porte entre deux pièces, et seulement par elle', () => {
    const room = floorLinesLabRoom();
    const lab = fieldOf(room.entities);
    const from: P2 = [-1.5, 1];
    const path = avoidLeg(lab, from, [4, -1], 0.08)!;
    expect(path).toBeDefined();
    const points = [from, ...path];
    const crossing = points.findIndex((point, i) => i > 0 && (points[i - 1]![0] - 2) * (point[0] - 2) <= 0 && points[i - 1]![0] !== point[0]);
    expect(crossing).toBeGreaterThan(0);
    expect(Math.abs(points[crossing]![1])).toBeLessThan(0.6);
    for (const item of lab.obstacles) expect(enters(from, path, item, 0.04)).toBe(false);
  });

  it('aucun passage : rien (l’appelant garde le tronçon et le dit)', () => {
    const closed = fieldOf([floor(10), box('cloison', [-0.1, 0.1], [-5, 5], 2)]);
    expect(avoidLeg(closed, [-3, 0], [3, 0], 0.08)).toBeUndefined();
    // A gap of 14 cm is too narrow even for a fine line (5 cm, and 5 cm of clearance on each side);
    // one of 28 cm lets a fine line through, not one of 20 cm (30 cm with its clearance).
    const gap = fieldOf([floor(10), box('a', [-0.1, 0.1], [-5, -0.07], 2), box('b', [-0.1, 0.1], [0.07, 5], 2)]);
    expect(avoidLeg(gap, [-3, 0], [3, 0], 0.05)).toBeUndefined();
    const wide = fieldOf([floor(10), box('a', [-0.1, 0.1], [-5, -0.14], 2), box('b', [-0.1, 0.1], [0.14, 5], 2)]);
    expect(avoidLeg(wide, [-3, 0], [3, 0], 0.05)).toBeDefined();
    expect(avoidLeg(wide, [-3, 0], [3, 0], 0.2)).toBeUndefined();
  });

  it('reste sur le sol du plan : ne fait pas le tour par l’extérieur', () => {
    const room = floorLinesLabRoom();
    const lab = fieldOf(room.entities);
    const path = avoidLeg(lab, [-5, -2.5], [7, 2.5], 0.08)!;
    for (const [x, z] of path) {
      expect(x).toBeGreaterThanOrEqual(-6);
      expect(x).toBeLessThanOrEqual(8);
      expect(Math.abs(z)).toBeLessThanOrEqual(3);
    }
  });

  it('moins de 10 ms sur une salle de 20 × 20 m encombrée', () => {
    const entities = [floor(20)];
    for (let i = 0; i < 24; i++) {
      const x = -8 + (i % 6) * 3;
      const z = -8 + Math.floor(i / 6) * 4;
      entities.push(box(`m${i}`, [x, x + 1.5], [z, z + (i % 2 ? 2.5 : 0.8)]));
    }
    const crowded = fieldOf(entities);
    expect(avoidLeg(crowded, [-9.5, -9.5], [9.5, 9.5], 0.08)).toBeDefined();
    const times: number[] = [];
    for (let run = 0; run < 7; run++) {
      const start = performance.now();
      avoidLeg(crowded, [-9.5, -9.5], [9.5, 9.5], 0.08);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    console.info(`itinéraire 20 × 20 m : médiane ${times[3]!.toFixed(2)} ms`);
    expect(times[3]).toBeLessThan(10);
  });
});

describe('ancres', () => {
  const field = fieldOf([floor(10), box('meuble', [-1, 1], [-1, 1])]);
  it('dégagée : sur place ; près du bord : poussée dehors ; au fond du meuble : refusée', () => {
    expect(clearAnchor(field, [3, 3], 0.08)).toEqual({ point: [3, 3] });
    const pushed = clearAnchor(field, [0, 0.95], 0.08);
    expect(pushed.point![0]).toBe(0);
    expect(pushed.point![1]).toBeGreaterThan(1.09);
    expect(pushed.obstacle?.id).toBe('meuble');
    expect(clearAnchor(field, [0, 0], 0.08)).toEqual({ obstacle: expect.objectContaining({ id: 'meuble' }) });
  });
});

describe('plinthes et véhicules', () => {
  const line = routeSchema.parse({ id: 'ligne-1', profile: 'floor-line', points: [[-3, 0], [3, 0]] });
  // The skirting of a room: one entity as large as the room, whose pieces run along the walls.
  const skirting = (gap: boolean) => ({
    ...box('plinthes', [-4, 4], [-4, 4], 0.08), structure: 'wall',
    colliders: [{ min: [0, 0, 0], max: [1, 1, 0.002] }, { min: [0, 0, 0.998], max: [1, 1, 1] }, ...(gap ? [] : [{ min: [0.6, 0, 0], max: [0.602, 1, 1] }, { min: [0.7, 0, 0], max: [0.702, 1, 1] }])],
  } as Entity);

  it('les plinthes d’une pièce ne couvrent que le pied de ses murs', () => {
    expect(routeCrossings({ entities: [floor(10), skirting(true)], routes: [line] })).toEqual([]);
    expect(avoidRouter(fieldOf([floor(10), skirting(true)]), 0.1)([-3, 0], [3, 0])).toBeDefined();
    // Two of its pieces across the line: said once.
    expect(routeCrossings({ entities: [floor(10), skirting(false)], routes: [line] }).map(({ obstacle }) => obstacle.id)).toEqual(['plinthes']);
  });

  it('un véhicule qui fait sa ronde ne cache pas la ligne qu’il suit', () => {
    const truck = box('camion', [-1, 1], [-1, 1]);
    const round = { points: [[2, 0, 0]], mode: 'cycle' } as unknown as Entity['route'];
    expect(routeCrossings({ entities: [floor(10), truck], routes: [line] })).toHaveLength(1);
    expect(routeCrossings({ entities: [floor(10), { ...truck, route: round }], routes: [line] })).toEqual([]);
  });
});

describe('recalcul quand un meuble bouge', () => {
  const route = (input: Partial<Route>): Route => routeSchema.parse({ id: 'ligne-1', profile: 'floor-line', avoid: true, points: [[0, 0], [1, 0]], ...input });
  const entities = [floor(10), box('meuble', [-1, 1], [-1, 1])];
  const drawn = () => {
    const legs = { anchors: [[-3, 0], [3, 0]] as P2[], straight: [false] };
    return withLegs(route({}), legs, avoidRouter(fieldOf(entities), 0.08));
  };

  it('le tronçon évité se recalcule, dans la même modification ; un meuble loin ne change rien', () => {
    const line = drawn();
    expect(line.points).toHaveLength(4);
    const room = { schemaVersion: 55, entities, routes: [line] } as never;
    const moved = entities.map(entity => (entity.id === 'meuble' ? { ...entity, position: [0, 0.5, 3] as Entity['position'] } : entity));
    const next = reroute(room, { ...(room as object), entities: moved } as never);
    expect(next.routes![0]!.points).toEqual([[-3, 0], [3, 0]]);
    // The legs stay the same: two anchors, one leg, not straight.
    expect(legsOf(next.routes![0]! as unknown as Route)).toEqual({ anchors: [[-3, 0], [3, 0]], straight: [false] });
    const far = [...entities, box('loin', [20, 21], [20, 21])];
    const same = { ...(room as object), entities: far } as never;
    expect(reroute(room, same)).toBe(same);
  });

  it('un tronçon droit (Maj) ne bouge jamais ; une ligne sans évitement non plus', () => {
    const straight = route({ points: [[-3, 0.5], [3, -0.5]], anchors: [[-3, 0.5], [3, -0.5]] });
    const plain = route({ id: 'ligne-2', avoid: false, points: [[-3, 0], [3, 0]] });
    const room = { schemaVersion: 55, entities: [floor(10)], routes: [straight, plain] } as never;
    const next = reroute(room, { ...(room as object), entities } as never);
    expect(next.routes).toEqual([straight, plain]);
  });

  it('plus de passage : la ligne garde son tracé, la vérification du niveau la signale', () => {
    const line = drawn();
    const wall = box('cloison', [2, 2.2], [-5, 5], 2);
    const room = { schemaVersion: 55, entities, routes: [line] } as never;
    const next = reroute(room, { ...(room as object), entities: [...entities, wall] } as never);
    expect(next.routes![0]!.points).toEqual(line.points);
    expect(routeCrossings(next).map(({ route: item, obstacle }) => `${item.id}/${obstacle.id}`)).toEqual(['ligne-1/cloison']);
  });

  it('scène de qualification : aucune ligne sous un gros meuble ; une ligne sous la machine est signalée', () => {
    const room = floorLinesLabRoom();
    expect(routeCrossings(room)).toEqual([]);
    const under = { ...room, routes: [...room.routes!, routeSchema.parse({ id: 'sous-machine', profile: 'floor-line', points: [[3, 2], [7, 2]] })] };
    expect(levelIssues(under).filter(issue => issue.text.includes('passe sous'))).toEqual([
      { severity: 'warning', text: 'La ligne « sous-machine » passe sous « Machine » : déplacez un point de la ligne ou l’objet.', entity: 'machine' },
    ]);
  });
});
