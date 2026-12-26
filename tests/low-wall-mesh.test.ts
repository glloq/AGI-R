import { describe, expect, it, vi } from 'vitest';
import { MeshStandardMaterial } from 'three';
import { barrierSchema, type Barrier } from '../src/content/route-schema';
import { buildFloorLines, disposeFloorLines } from '../src/rendering/floor-lines';
import { finishedWalls, isFinishedWall, type FinishedWall } from '../src/rendering/low-wall-mesh';
import { stairSteps } from '../src/runtime/terrain';

const wall = (values: Record<string, unknown>) => barrierSchema.parse({ id: 'm', profile: 'barrier', kind: 'low-wall', height: 1, radius: 0.1, finish: { material: 'brick' }, ...values }) as FinishedWall;
type V3 = [number, number, number];
const read = (list: ArrayLike<number>, at: number): V3 => [list[at * 3]!, list[at * 3 + 1]!, list[at * 3 + 2]!];

/** The triangles of a wall: corners, normal, area. */
function triangles(route: FinishedWall) {
  const { geometry } = finishedWalls([route])[0]!;
  const position = geometry.getAttribute('position').array, normal = geometry.getAttribute('normal').array;
  return Array.from({ length: position.length / 9 }, (_, index) => {
    const [a, b, c] = [0, 1, 2].map(k => read(position, index * 3 + k)) as [V3, V3, V3];
    const u = b.map((value, k) => value - a[k]!) as V3, v = c.map((value, k) => value - a[k]!) as V3;
    const cross: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    return { corners: [a, b, c], normal: read(normal, index * 3), cross, area: Math.hypot(...cross) / 2 };
  });
}

describe('muret avec une matière de mur (MURET-2)', () => {
  it('chaque face est tournée vers l’extérieur, droit, en angle ou en biais', () => {
    for (const points of [[[0, 0, 0], [2, 0, 0]], [[0, 0, 0], [2, 0, 0], [2, 0, 2]], [[0, 0, 0], [2, 0, 0], [2, 0, -2]], [[0, 0, 0], [1, 0, 1], [3, 0, 0.5]]]) {
      for (const { normal, cross } of triangles(wall({ points }))) {
        const size = Math.hypot(...cross);
        expect(cross.reduce((sum, value, k) => sum + value / size * normal[k]!, 0)).toBeCloseTo(1, 4);
      }
    }
  });

  it('un angle se ferme en onglet : le dessus ne se recouvre pas', () => {
    const top = triangles(wall({ points: [[0, 0, 0], [2, 0, 0], [2, 0, 2]] })).filter(item => item.normal[1] > 0.5);
    // Two arms 20 cm wide: 2.1 m to the outer corner, 1.9 m to the inner one, each.
    expect(top.reduce((sum, item) => sum + item.area, 0)).toBeCloseTo(2 * 2 * 0.2, 4);
    const room = triangles(wall({ points: [[0, 0, 0], [2, 0, 0], [2, 0, 2], [0, 0, 2], [0, 0, 0]] }));
    // Closed on itself: no end, 6 triangles a part.
    expect(room).toHaveLength(24);
    expect(room.filter(item => item.normal[1] > 0.5).reduce((sum, item) => sum + item.area, 0)).toBeCloseTo(4 * 2 * 0.2, 4);
  });

  it('le motif suit les mètres du niveau, comme celui des murs, à la taille choisie', () => {
    const uv = finishedWalls([wall({ finish: { material: 'brick', scale: 2 }, points: [[4, 0, 1], [6, 0, 1]] })])[0]!.geometry.getAttribute('uv').array;
    const u = Array.from({ length: 6 }, (_, k) => uv[k * 2]!), v = Array.from({ length: 6 }, (_, k) => uv[k * 2 + 1]!);
    expect([Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)]).toEqual([2, 3, 0, 0.5]);
  });

  it('un maillage par matière, avec le matériau des murs, jamais libéré avec les tracés', () => {
    const lent = new Map<string, MeshStandardMaterial>();
    const surface = (key: string) => {
      if (!lent.has(key)) lent.set(key, new MeshStandardMaterial());
      return lent.get(key)!;
    };
    const routes: Barrier[] = [
      wall({ id: 'a', points: [[0, 0, 0], [2, 0, 0]] }), wall({ id: 'b', points: [[0, 0, 1], [2, 0, 1]] }),
      wall({ id: 'c', finish: { material: 'wood', tint: '#ff0000' }, points: [[0, 0, 2], [2, 0, 2]] }), wall({ id: 'd', finish: undefined, points: [[0, 0, 3], [2, 0, 3]] }),
    ];
    expect(routes.filter(isFinishedWall).map(route => route.id)).toEqual(['a', 'b', 'c']);
    const rules = { BASE_FLOOR: 0, STEP_HEIGHT: 0.2, isSlope: () => false, stairSteps, surfaceUnder: () => undefined } as unknown as Parameters<typeof buildFloorLines>[2];
    const lines = buildFloorLines(routes, [], rules, undefined, undefined, undefined, surface)!;
    expect(lines.meshes.map(mesh => mesh.name)).toEqual(['low-walls', 'low-walls:brick', 'low-walls:wood']);
    expect(lines.meshes.every(mesh => mesh.castShadow && mesh.receiveShadow)).toBe(true);
    const freed = vi.fn();
    for (const material of lent.values()) material.addEventListener('dispose', freed);
    disposeFloorLines(lines);
    expect(freed).not.toHaveBeenCalled();
  });

  it('une matière inconnue ou une clé de trop est refusée', () => {
    expect(barrierSchema.safeParse({ id: 'm', profile: 'barrier', kind: 'low-wall', points: [[0, 0, 0], [1, 0, 0]], finish: { material: 'brick', brillant: 1 } }).success).toBe(false);
  });
});
