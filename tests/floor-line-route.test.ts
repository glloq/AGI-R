import { describe, expect, it } from 'vitest';
import { anchorProblem, insertAnchor, LINE_LIMITS, legAt, legPoints, legsOf, moveAnchor, newRouteId, removeAnchor, routeAt, routeDistance, routePoints, withLegs } from '../src/content/floor-line-route';
import { ROUTE_COLORS, ROUTE_LIMITS, floorLineSchema as routeSchema, type FloorLine as Route } from '../src/content/route-schema';
import { ROUTE_HEX } from '../src/rendering/floor-line-mesh';

const route = (input: Partial<Route> & Pick<Route, 'points'>): Route => routeSchema.parse({ id: 'ligne-1', profile: 'floor-line', ...input });

describe('tronçons entre ancres', () => {
  it('en L par défaut, le long du plus grand côté ; droit avec Maj ou quand les ancres sont alignées', () => {
    expect(legPoints([0, 0], [3, 1], false)).toEqual([[3, 0], [3, 1]]);
    expect(legPoints([0, 0], [1, 3], false)).toEqual([[0, 3], [1, 3]]);
    expect(legPoints([0, 0], [3, 1], true)).toEqual([[3, 1]]);
    expect(legPoints([0, 0], [0, 2], false)).toEqual([[0, 2]]);
    // Arriving along z, the line goes on along z first: no U-turn.
    expect(legPoints([0, 0], [3, 1], false, 'z')).toEqual([[0, 1], [3, 1]]);
    // A corner 1 cm from an end would give a segment too short: straight instead.
    expect(legPoints([0, 0], [3, 0.01], false)).toEqual([[3, 0.01]]);
  });

  it('les points d’une ligne, arrondis au millimètre, et ses tronçons retrouvés depuis le fichier', () => {
    const legs = { anchors: [[0, 0], [2, 1.0004], [4, 1], [5, 3]] as const, straight: [false, false, true] };
    const points = routePoints(legs);
    expect(points).toEqual([[0, 0], [2, 0], [2, 1], [4, 1], [5, 3]]);
    const stored = withLegs(route({ points: [[0, 0], [1, 0]] }), legs);
    expect(stored.anchors).toEqual([[0, 0], [2, 1], [4, 1], [5, 3]]);
    expect(legsOf(stored).straight).toEqual([false, false, true]);
    expect(routeSchema.safeParse(stored).success).toBe(true);
    // A route written by hand: every point is an anchor.
    expect(legsOf(route({ points: [[0, 0], [2, 0], [3, 1]] }))).toEqual({ anchors: [[0, 0], [2, 0], [3, 1]], straight: [false, true] });
  });

  it('insérer, déplacer, retirer une ancre garde la nature des tronçons', () => {
    const legs = { anchors: [[0, 0], [4, 2], [6, 2]] as [number, number][], straight: [true, false] };
    const inserted = insertAnchor(legs, 0, [2, 1]);
    expect(inserted).toEqual({ anchors: [[0, 0], [2, 1], [4, 2], [6, 2]], straight: [true, true, false] });
    expect(moveAnchor(inserted, 3, [6, 4]).anchors.at(-1)).toEqual([6, 4]);
    expect(removeAnchor(inserted, 1)).toEqual(legs);
    expect(removeAnchor(inserted, 0)).toEqual({ anchors: [[2, 1], [4, 2], [6, 2]], straight: [true, false] });
    expect(removeAnchor(inserted, 3)).toEqual({ anchors: [[0, 0], [2, 1], [4, 2]], straight: [true, true] });
    expect(removeAnchor({ anchors: [[0, 0], [1, 0]], straight: [false] }, 0)).toBeUndefined();
  });

  it('refuse un point posé sur le précédent et une 17e ancre', () => {
    expect(anchorProblem([[0, 0]], [0.01, 0])).toContain('déjà');
    expect(anchorProblem(Array.from({ length: 16 }, (_, i) => [i, 0] as const), [20, 0])).toContain('16');
    expect(anchorProblem([[0, 0]], [1, 0])).toBeUndefined();
  });
});

describe('choisir une ligne au sol', () => {
  const lines = [
    route({ id: 'a', points: [[0, 0], [4, 0], [4, 3]], width: 0.1, anchors: [[0, 0], [4, 3]] }),
    route({ id: 'b', points: [[0, 1], [3, 1]] }),
  ];

  it('la distance à la bande, la ligne sous le pointeur, le tronçon le plus proche', () => {
    expect(routeDistance(lines[0]!, [2, 0.04])).toBe(0);
    expect(routeDistance(lines[0]!, [2, 0.25])).toBeCloseTo(0.2, 9);
    expect(routeAt(lines, [4.02, 1.5])?.id).toBe('a');
    expect(routeAt(lines, [2, 0.97])?.id).toBe('b');
    expect(routeAt(lines, [2, 0.5])).toBeUndefined();
    expect(legAt(lines[0]!, [4, 2])).toBe(0);
    const three = route({ points: [[0, 0], [2, 0], [2, 2], [5, 2]], anchors: [[0, 0], [2, 0], [5, 2]] });
    expect(legAt(three, [1, 0])).toBe(0);
    expect(legAt(three, [2, 1])).toBe(1);
    expect(legAt(three, [4, 2])).toBe(1);
  });

  it('un identifiant libre', () => {
    expect(newRouteId([])).toBe('ligne-1');
    expect(newRouteId([{ id: 'ligne-1' }, { id: 'ligne-3' }])).toBe('ligne-2');
  });
});

describe('copies locales de l’outil (le bloc « room » du jeu ne gagne aucun export)', () => {
  it('reprennent les limites et les couleurs du schéma', () => {
    expect(ROUTE_LIMITS).toMatchObject(LINE_LIMITS);
    for (const color of ROUTE_COLORS) expect(ROUTE_HEX[color]).toMatch(/^#/);
  });
});
