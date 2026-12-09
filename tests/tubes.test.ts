import { describe, expect, it } from 'vitest';
import { cableSchema, pipeSchema, routeIssues, routesOf, type Cable, type Pipe } from '../src/content/route-schema';
import { MAX_SAG_SEGMENTS, tubesMesh, tubeTriangles } from '../src/rendering/tube-mesh';

const cable = (input: Partial<Cable> & Pick<Cable, 'points'>): Cable => cableSchema.parse({ id: 'cable', profile: 'cable', ...input });
const pipe = (input: Partial<Pipe> & Pick<Pipe, 'points'>): Pipe => pipeSchema.parse({ id: 'tuyau', profile: 'pipe', ...input });

/** Face 5: the outward normal +z (a wall facing south, its surface at z = 0). */
const WALL = 5;

const vertices = (mesh: ReturnType<typeof tubesMesh>) => {
  const list: [number, number, number][] = [];
  for (let i = 0; i < mesh.positions.length; i += 3) list.push([mesh.positions[i]!, mesh.positions[i + 1]!, mesh.positions[i + 2]!]);
  return list;
};

describe('schéma des câbles et tuyaux (v56)', () => {
  it('valeurs par défaut, palettes fermées, rayons bornés, faces 1 à 6', () => {
    expect(cable({ points: [[0, 1, 0], [1, 1, 0]] })).toMatchObject({ color: 'black', radius: 0.012, sag: 0.15 });
    expect(pipe({ points: [[0, 1, 0], [1, 1, 0]] })).toMatchObject({ color: 'grey', radius: 0.04, clamps: false });
    expect(cableSchema.safeParse({ id: 'c', profile: 'cable', color: 'pink', points: [[0, 0, 0], [1, 0, 0]] }).success).toBe(false);
    expect(pipeSchema.safeParse({ id: 'p', profile: 'pipe', radius: 0.5, points: [[0, 0, 0], [1, 0, 0]] }).success).toBe(false);
    expect(cableSchema.safeParse({ id: 'c', profile: 'cable', points: [[0, 0, 0, 7], [1, 0, 0]] }).success).toBe(false);
    expect(cableSchema.safeParse({ id: 'c', profile: 'cable', points: Array.from({ length: 33 }, (_, i) => [i * 0.1, 0, 0]) }).success).toBe(false);
  });

  it('les tracés de profils différents vivent ensemble ; deux points à moins de 2 cm sont refusés en 3D', () => {
    const routes = [
      { id: 'ligne', profile: 'floor-line', points: [[0, 0], [1, 0]] },
      { id: 'cable', profile: 'cable', points: [[0, 1, 0], [0, 1, 1]] },
      { id: 'tuyau', profile: 'pipe', points: [[0, 1, 0], [0, 1.01, 0], [0, 2, 0]] },
    ];
    expect(routesOf(routes).map(route => route.id)).toEqual(['ligne', 'cable']);
    expect(routeIssues(routes)).toEqual([expect.objectContaining({ index: 2, message: expect.stringContaining('2 cm') })]);
  });
});

describe('génération des tubes', () => {
  it('un câble droit en l’air : 2 anneaux de 3 côtés et deux bouchons, 8 triangles', () => {
    expect(tubeTriangles(cable({ sag: 0, points: [[0, 1, 0], [2, 1, 0]] }))).toBe(8);
  });

  it('un câble plaqué au mur : une arête de 2 faces, 4 triangles, et un triangle à chaque bout', () => {
    const mesh = tubesMesh([cable({ points: [[0, 1, 0.012, WALL], [2, 1, 0.012, WALL]] })]);
    expect(mesh.triangles).toBe(6);
    // Nothing behind the wall, and the edges of the ridge on it.
    const z = vertices(mesh).map(vertex => vertex[2]);
    expect(Math.min(...z)).toBeCloseTo(0, 6);
    expect(Math.max(...z)).toBeCloseTo(0.024, 6);
  });

  it('un bout qui entre dans sa surface n’a pas de bouchon et la touche', () => {
    // Out of the wall straight towards the room, then along the ceiling.
    const mesh = tubesMesh([cable({ sag: 0, points: [[0, 1, 0.012, WALL], [0, 1, 1]] })]);
    expect(mesh.triangles).toBe(6 + 1);
    expect(Math.min(...vertices(mesh).map(vertex => vertex[2]))).toBeCloseTo(0, 3);
  });

  it('un câble qui pend : au plus 6 segments, son creux exact au milieu', () => {
    const tube = cable({ sag: 0.15, points: [[0, 2, 0], [2, 2, 0]] });
    const mesh = tubesMesh([tube]);
    expect(mesh.triangles).toBe(MAX_SAG_SEGMENTS * 6 + 2);
    const lowest = Math.min(...vertices(mesh).map(vertex => vertex[1]));
    // The dip is 15 % of 2 m at the centre line; a 3-sided tube's lowest face is half a radius under it.
    expect(lowest).toBeLessThan(2 - 0.3 - 0.012 * 0.4);
    expect(lowest).toBeGreaterThan(2 - 0.3 - 0.012 * 1.6);
    // A small dip needs fewer segments.
    expect(tubeTriangles(cable({ sag: 0.02, points: [[0, 2, 0], [1, 2, 0]] }))).toBe(3 * 6 + 2);
    // A vertical cable hangs straight.
    expect(tubeTriangles(cable({ sag: 0.5, points: [[0, 2, 0], [0, 0.5, 0]] }))).toBe(8);
  });

  it('un tuyau droit en l’air : 6 côtés, 12 triangles et deux bouchons de 4', () => {
    expect(tubeTriangles(pipe({ points: [[0, 1, 0], [3, 1, 0]] }))).toBe(20);
  });

  it('un tuyau en L : coude arrondi en 2 segments ; plaqué au mur, la moitié seulement', () => {
    const air = pipe({ points: [[0, 1, 0.5], [2, 1, 0.5], [2, 2.5, 0.5]] });
    expect(tubeTriangles(air)).toBe(4 * 12 + 2 * 4);
    const wall = pipe({ points: [[0, 1, 0.04, WALL], [2, 1, 0.04, WALL], [2, 2.5, 0.04, WALL]] });
    const mesh = tubesMesh([wall]);
    expect(mesh.triangles).toBe(4 * 6 + 2 * 2);
    // The half lies on the wall: nothing behind it, and the bend stays inside the corner.
    const points = vertices(mesh);
    expect(Math.min(...points.map(vertex => vertex[2]))).toBeGreaterThan(-1e-6);
    expect(Math.max(...points.map(vertex => vertex[0]))).toBeLessThan(2 + 0.04 * 1.6);
    expect(Math.max(...points.map(vertex => vertex[1]))).toBeLessThan(2.5 + 1e-6);
  });

  it('les colliers : un par mètre le long du mur, 4 triangles chacun', () => {
    const points: Pipe['points'] = [[0, 1, 0.04, WALL], [3, 1, 0.04, WALL]];
    expect(tubeTriangles(pipe({ points, clamps: true })) - tubeTriangles(pipe({ points }))).toBe(3 * 4);
  });

  it('normales unitaires, aucune valeur non finie, résultat déterministe', () => {
    const tubes = [
      cable({ color: 'earth', points: [[0, 2, 0.012, WALL], [1, 2, 0.012, WALL], [1, 2.4, 1], [2.5, 2.4, 1]] }),
      pipe({ clamps: true, color: 'metal', points: [[0, 0.5, 0.04, WALL], [3, 0.5, 0.04, WALL], [3, 0.5, 1.2], [3, 2.5, 1.2]] }),
    ];
    const mesh = tubesMesh(tubes);
    expect([...mesh.positions, ...mesh.normals, ...mesh.colors].every(Number.isFinite)).toBe(true);
    for (let i = 0; i < mesh.normals.length; i += 3) expect(Math.hypot(mesh.normals[i]!, mesh.normals[i + 1]!, mesh.normals[i + 2]!)).toBeCloseTo(1, 5);
    const again = tubesMesh(tubes);
    expect([...again.positions]).toEqual([...mesh.positions]);
    expect([...again.indices]).toEqual([...mesh.indices]);
  });
});

describe('aspects d’un câble : gaine et canalisation (lot T2)', () => {
  const along: Cable['points'] = [[0, 2, 0.025, WALL], [2, 2, 0.025, WALL]];
  it('une canalisation contre un mur : deux flancs, une face avant, deux bouts', () => {
    const mesh = tubesMesh([cable({ look: 'busbar', radius: 0.025, points: along })]);
    expect(mesh.triangles).toBe(10);
    // Never behind the wall, at most twice its thickness in front of it, twice as wide as thick.
    const all = vertices(mesh);
    expect(Math.min(...all.map(v => v[2]))).toBeGreaterThanOrEqual(-1e-6);
    expect(Math.max(...all.map(v => v[2]))).toBeCloseTo(0.05);
    expect(Math.max(...all.map(v => v[1])) - Math.min(...all.map(v => v[1]))).toBeCloseTo(0.1);
  });

  it('une canalisation en l’air : quatre faces planes, à plat', () => {
    const mesh = tubesMesh([cable({ look: 'busbar', radius: 0.025, points: [[0, 2, 1], [2, 2, 1]] })]);
    expect(mesh.triangles).toBe(12);
    const all = vertices(mesh);
    expect(Math.max(...all.map(v => v[1])) - Math.min(...all.map(v => v[1]))).toBeCloseTo(0.05);
    expect(Math.max(...all.map(v => v[2])) - Math.min(...all.map(v => v[2]))).toBeCloseTo(0.1);
    // Flat faces: each vertex normal is along an axis.
    for (let i = 0; i < mesh.normals.length; i += 3) expect(Math.max(...[0, 1, 2].map(k => Math.abs(mesh.normals[i + k]!)))).toBeCloseTo(1);
  });

  it('une canalisation qui tourne sur un mur garde son épaisseur (onglet dans le plan du mur)', () => {
    const mesh = tubesMesh([cable({ look: 'busbar', radius: 0.025, points: [[0, 2, 0.025, WALL], [2, 2, 0.025, WALL], [2, 0.5, 0.025, WALL]] })]);
    const all = vertices(mesh);
    expect(Math.min(...all.map(v => v[2]))).toBeGreaterThanOrEqual(-1e-6);
    expect(Math.max(...all.map(v => v[2]))).toBeCloseTo(0.05);
  });

  it('une gaine se courbe comme un tuyau, sans creux, avec ses 6 côtés', () => {
    const points: Cable['points'] = [[0, 2, 1], [2, 2, 1], [2, 0.5, 1]];
    const conduit = tubeTriangles(cable({ look: 'conduit', radius: 0.02, sag: 0.3, points }));
    expect(conduit).toBe(tubeTriangles(pipe({ radius: 0.02, points })));
    expect(conduit).toBeGreaterThan(tubeTriangles(cable({ radius: 0.02, sag: 0, points })));
  });
});

describe('scène de qualification « Câbles et tuyaux » (lot T0)', () => {
  it('17 câbles (dont une canalisation et une gaine) et 7 tuyaux valides (dont un solide) : 828 triangles, générés en quelques ms', async () => {
    const { tubesLabRoom } = await import('./fixtures/scenes/tubes-lab');
    const room = tubesLabRoom();
    expect(routeIssues(room.routes)).toEqual([]);
    const tubes = routesOf(room.routes);
    expect(tubes.filter(tube => tube.profile === 'cable')).toHaveLength(17);
    expect(tubes.filter(tube => tube.profile === 'pipe')).toHaveLength(7);
    const started = performance.now();
    const mesh = tubesMesh(tubes.filter(tube => tube.profile !== 'floor-line'));
    const elapsed = performance.now() - started;
    // Measured (docs/55 § 4.5): the study's loaded room (776), against about 6 000 without the half
    // tubes; then a busbar (10) and a conduit (28) in T2.
    expect(mesh.triangles).toBe(828);
    // Measured in Node, recorded in docs/STATUS.md; the bound only catches a runaway.
    expect(elapsed).toBeLessThan(50);
  });
});
