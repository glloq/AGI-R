import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { ROOM_SCHEMA_VERSION, type Entity } from '../src/content/room';
import { floorLineSchema as routeSchema, floorLinesOf, routeIssues, routesOf, type FloorLine as Route } from '../src/content/route-schema';
import { levelIssues } from '../src/content/level-checks';
import { roomSchema, migrateRoom } from '../src/content/room-migrations';
import { gameLevel } from '../src/content/game-export';
import { floorLinesMesh as generate, groundKey, isMover, LINE_LIFT, MAX_MOVERS, routeLength, routeShapes } from '../src/rendering/floor-line-mesh';
import * as terrain from '../src/runtime/terrain';
import { stairSteps } from '../src/runtime/terrain';

const floorLinesMesh = (routes: readonly Route[], entities: readonly Entity[]) => generate(routes, entities, terrain);

const route = (input: Partial<Route> & Pick<Route, 'points'>): Route => routeSchema.parse({ id: 'ligne', profile: 'floor-line', ...input });
const entity = (input: Record<string, unknown>) => ({ label: 'Objet', color: '#888888', ...input }) as unknown as Entity;

/** Heights of the vertices whose normal points up (painted on a tread or the floor). */
const heights = (mesh: ReturnType<typeof floorLinesMesh>) => {
  const values = new Set<number>();
  for (let i = 0; i < mesh.positions.length / 3; i++) if (mesh.normals[i * 3 + 1]! > 0.99) values.add(Math.round(mesh.positions[i * 3 + 1]! * 1e4) / 1e4);
  return [...values].sort((a, b) => a - b);
};
/** Upward area of the mesh (m²), from its triangles. */
const area = (mesh: ReturnType<typeof floorLinesMesh>) => {
  let total = 0;
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const [a, b, c] = [mesh.indices[i]!, mesh.indices[i + 1]!, mesh.indices[i + 2]!].map(index => [mesh.positions[index * 3]!, mesh.positions[index * 3 + 1]!, mesh.positions[index * 3 + 2]!]);
    const u = [b![0]! - a![0]!, b![1]! - a![1]!, b![2]! - a![2]!];
    const v = [c![0]! - a![0]!, c![1]! - a![1]!, c![2]! - a![2]!];
    // y of u × v: positive when the triangle faces up (wound towards its normal).
    total += (u[2]! * v[0]! - u[0]! * v[2]!) / 2;
  }
  return total;
};

describe('schéma des tracés (v55, v56)', () => {
  it('une salle v54 passe à la version courante sans autre changement que sa lumière (v62, ADR 0137)', () => {
    const shell = createClosedRoom('old', 'Ancienne', { width: 4, depth: 4, height: 2.4 });
    const old = { ...shell, schemaVersion: 54 };
    expect(ROOM_SCHEMA_VERSION).toBe(100);
    // The steps of the routes (v55 to v61) change nothing; v62 rewrites the light alone (tests/standard-light.test.ts); v63 (ducts), v64 (teleports) v65 (duct heights) v66 (raised ducts) v67 (raised floors) v68 (duct looks) v69 (room heights) v70 (duct levels), v71 (barriers, glows), v72 (room light modes) v73 (fans, dead ends), v74 (workshop capsule) and v75 (stone and brick ducts) and v76 (forms) and v77 (skirting boards) and v78 (chevron arrows), v79 (opening frames) and v80 (barrier styles, bumper rail) and v81 (outline taken off an object) and v82 (console face gestures), v83 (storeys), v84 (sprinklers, cable trays, painted bands) and v85 (retired console expressions, none in these documents) change nothing.
    const migrated = migrateRoom(old) as typeof old;
    expect({ ...migrated, lighting: old.lighting }).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION });
  });

  it('valeurs par défaut, palette fermée et limites', () => {
    const parsed = route({ points: [[0, 0], [1, 0]] });
    expect(parsed).toMatchObject({ color: 'yellow', width: 0.08, style: 'solid', arrows: 'none' });
    expect(routeSchema.safeParse({ id: 'x', profile: 'floor-line', color: 'pink', points: [[0, 0], [1, 0]] }).success).toBe(false);
    expect(routeSchema.safeParse({ id: 'x', profile: 'floor-line', points: [[0, 0]] }).success).toBe(false);
    expect(routeSchema.safeParse({ id: 'x', profile: 'floor-line', width: 0.5, points: [[0, 0], [1, 0]] }).success).toBe(false);
  });

  it('la salle ne vérifie que l’identifiant et le profil ; route-schema refuse le reste, sans le dessiner', () => {
    const shell = createClosedRoom('lines', 'Lignes', { width: 4, depth: 4, height: 2.4 });
    // The room's own schema: an id and a profile (ADR 0131), the rest is read later.
    expect(roomSchema.safeParse({ ...shell, routes: [{ id: 'a', profile: 'floor-line', color: 'pink' }] }).success).toBe(true);
    expect(roomSchema.safeParse({ ...shell, routes: [{ profile: 'floor-line' }] }).success).toBe(false);
    expect(roomSchema.safeParse({ ...shell, routes: [{ id: 'A b', profile: 'floor-line' }] }).success).toBe(false);
    // Two lines with one id: the second is wrong, and left out.
    const twice = [route({ points: [[0, 0], [1, 0]] }), route({ points: [[0, 1], [1, 1]] })];
    expect(routeIssues(twice).map(issue => issue.message).join()).toContain('identifiant');
    expect(routesOf(twice)).toHaveLength(1);
    const short = [route({ points: [[0, 0], [0.01, 0], [1, 0]] })];
    expect(routeIssues(short)[0]!.message).toContain('2 cm');
    expect(routesOf(short)).toEqual([]);
    const pink = [{ id: 'rose', profile: 'floor-line', color: 'pink', points: [[0, 0], [1, 0]] }];
    expect(routeIssues(pink)[0]!.message).toMatch(/^Cette ligne au sol n’est pas valide/);
    expect(routesOf(pink)).toEqual([]);
    // The level checks say it: an error, as for any other content.
    const room = roomSchema.parse({ ...shell, routes: pink });
    expect(levelIssues(room).some(issue => issue.severity === 'error' && issue.text.startsWith('Tracé 1'))).toBe(true);
  });

  it('l’export du jeu retire les ancres et l’évitement, garde le chemin', () => {
    const shell = createClosedRoom('lines', 'Lignes', { width: 4, depth: 4, height: 2.4 });
    const room = roomSchema.parse({ ...shell, routes: [route({ points: [[0, 0], [1, 0], [1, 1]], anchors: [[0, 0], [1, 1]], avoid: true, color: 'blue' })] });
    const exported = gameLevel(room).room;
    expect(exported.routes).toHaveLength(1);
    expect(exported.routes![0]).not.toHaveProperty('anchors');
    expect(exported.routes![0]).not.toHaveProperty('avoid');
    expect(exported.routes![0]!.points).toEqual([[0, 0], [1, 0], [1, 1]]);
    expect(roomSchema.parse(exported).routes![0]!.color).toBe('blue');
  });
});

describe('génération des rubans', () => {
  it('un trait plein droit : 2 triangles, la largeur et la longueur exactes, posé au-dessus du sol', () => {
    const mesh = floorLinesMesh([route({ points: [[0, 0], [2, 0]] })], []);
    expect(mesh.triangles).toBe(2);
    expect(area(mesh)).toBeCloseTo(2 * 0.08, 6);
    expect(heights(mesh)).toEqual([LINE_LIFT]);
  });

  it('un angle droit est raccordé en onglet : pas de triangle en plus, aire exacte', () => {
    const mesh = floorLinesMesh([route({ points: [[0, 0], [2, 0], [2, 3]], width: 0.1 })], []);
    expect(mesh.triangles).toBe(4);
    // Centre line 5 m long: the mitre gives as much band outside the corner as it takes inside.
    expect(area(mesh)).toBeCloseTo(5 * 0.1, 6);
  });

  it('les tirets commencent et finissent par un trait, au même rythme à travers les angles', () => {
    const line = route({ points: [[0, 0], [3, 0], [3, 2]], style: 'dashed' });
    const shapes = routeShapes(line);
    const starts = shapes.map(shape => Math.min(...shape.points.map(point => point[0])));
    const ends = shapes.map(shape => Math.max(...shape.points.map(point => point[0])));
    expect(Math.min(...starts)).toBe(0);
    expect(Math.max(...ends)).toBeCloseTo(routeLength(line), 9);
    expect(shapes).toHaveLength(Math.round((5 + 0.2) / 0.5));
    // A dash across the corner is cut in two pieces, nothing more.
    expect(floorLinesMesh([line], []).triangles).toBeLessThanOrEqual(shapes.length * 2 + 2);
  });

  it('double : deux bandes ; hachuré : bandes jaunes et noires alternées', () => {
    expect(floorLinesMesh([route({ points: [[0, 0], [2, 0]], style: 'double' })], []).triangles).toBe(4);
    const hazard = floorLinesMesh([route({ points: [[0, 0], [3, 0]], style: 'hazard', width: 0.1 })], []);
    expect(area(hazard)).toBeCloseTo(3 * 0.1, 6);
    const colours = new Set<string>();
    for (let i = 0; i < hazard.colors.length; i += 3) colours.add([...hazard.colors.slice(i, i + 3)].map(value => value.toFixed(3)).join());
    expect(colours.size).toBe(2);
  });

  it('les flèches interrompent la bande, restent hors des angles, et alternent dans les deux sens', () => {
    const forward = routeShapes(route({ points: [[0, 0], [6, 0]], arrows: 'forward' }));
    const arrows = forward.filter(shape => shape.points.length === 3);
    expect(arrows).toHaveLength(3);
    for (const arrow of arrows) expect(arrow.points[2]![0]).toBeGreaterThan(arrow.points[0]![0]);
    const both = routeShapes(route({ points: [[0, 0], [6, 0]], arrows: 'both' })).filter(shape => shape.points.length === 3);
    expect(both[1]!.points[2]![0]).toBeLessThan(both[1]!.points[0]![0]);
    // A corner at 2 m: the arrow due at 1 m stays before it, the one due at 3 m after it.
    const cornered = routeShapes(route({ points: [[0, 0], [1.1, 0], [1.1, 4]], arrows: 'forward' })).filter(shape => shape.points.length === 3);
    for (const arrow of cornered) {
      const s = arrow.points.map(point => point[0]);
      expect(Math.min(...s) >= 1.1 + 0.08 || Math.max(...s) <= 1.1 - 0.08).toBe(true);
    }
  });

  it('flèches en chevron (lot TR-7) : deux bras convexes par flèche, à la place du triangle', () => {
    const plain = routeShapes(route({ points: [[0, 0], [6, 0]], arrows: 'forward' }));
    const chevron = routeShapes(route({ points: [[0, 0], [6, 0]], arrows: 'forward', head: 'chevron' }));
    expect(chevron.filter(shape => shape.points.length === 3)).toHaveLength(0);
    expect(chevron.length).toBe(plain.length + 3);
    // Each arm ends on the axis at the tip, ahead of its base.
    const arms = chevron.slice(-6);
    for (const arm of arms) expect(Math.max(...arm.points.map(point => point[0]))).toBeGreaterThan(Math.min(...arm.points.map(point => point[0])));
  });

  it('déterministe, et bon marché : 12 lignes de 30 m de styles mêlés sous 2 000 triangles', () => {
    const lines = Array.from({ length: 12 }, (_, index) => route({
      id: `ligne-${index}`, points: [[0, index], [10, index], [10, index + 10], [20, index + 10]],
      style: (['solid', 'dashed', 'double', 'solid'] as const)[index % 4], arrows: index % 3 ? 'none' : 'forward',
    }));
    const mesh = floorLinesMesh(lines, []);
    expect(floorLinesMesh(lines, [])).toEqual(mesh);
    expect(mesh.triangles).toBeLessThan(2000);
    expect(mesh.indices).toBeInstanceOf(Uint16Array);
  });
});

describe('les lignes épousent le relief', () => {
  const ramp = entity({ id: 'rampe', position: [2, 0.25, 0], size: [2, 0.5, 1], shape: 'ramp', slope: '+x' });
  const landing = entity({ id: 'palier', position: [3.5, 0.25, 0], size: [1, 0.5, 1], solid: true });

  it('monte une rampe en suivant sa pente, sans marche', () => {
    const mesh = floorLinesMesh([route({ points: [[0, 0], [3, 0]] })], [ramp]);
    let top = 0;
    for (let i = 0; i < mesh.positions.length / 3; i++) {
      const x = mesh.positions[i * 3]!;
      const y = mesh.positions[i * 3 + 1]!;
      top = Math.max(top, y);
      // On the ramp (x from 1 to 3), the line is LINE_LIFT above its slope.
      if (x > 1 && x < 3) expect(y).toBeCloseTo((x - 1) / 2 * 0.5 + LINE_LIFT, 6);
      expect(mesh.normals[i * 3]!).toBeLessThanOrEqual(1e-9);
    }
    expect(top).toBeCloseTo(0.5 + LINE_LIFT, 6);
    // Floor, ramp: two pieces, no riser.
    expect(mesh.triangles).toBe(4);
  });

  it('traverse un palier en haut de la rampe : un trait continu, sans marche', () => {
    const mesh = floorLinesMesh([route({ points: [[0, 0], [3.9, 0]] })], [ramp, landing]);
    expect(heights(mesh)).toEqual([LINE_LIFT, 0.502]);
    expect(mesh.triangles).toBe(6);
  });

  it('gravit un escalier : une bande par marche et par contremarche', () => {
    const stairs = entity({ id: 'escalier', position: [1.5, 0.15, 0], size: [1, 0.3, 1], shape: 'stairs', slope: '+x' });
    const steps = stairSteps(0.3);
    const mesh = floorLinesMesh([route({ points: [[0, 0], [1.9, 0]] })], [stairs]);
    // Floor, then each tread at its height (the riser at the foot leads onto the first).
    expect(heights(mesh)).toEqual([LINE_LIFT, ...Array.from({ length: steps }, (_, k) => Math.round(((k + 1) * 0.3 / steps + LINE_LIFT) * 1e4) / 1e4)]);
    expect(mesh.triangles).toBe(2 * (steps + 1) + 2 * steps);
    // The risers face down the stairs (towards -x).
    let risers = 0;
    for (let i = 0; i < mesh.normals.length / 3; i++) if (mesh.normals[i * 3]! < -0.99) risers++;
    expect(risers).toBe(4 * steps);
  });

  it('descend aussi : les contremarches regardent vers le bas de l’escalier', () => {
    const stairs = entity({ id: 'escalier', position: [1.5, 0.15, 0], size: [1, 0.3, 1], shape: 'stairs', slope: '+x' });
    const down = floorLinesMesh([route({ points: [[1.9, 0], [0, 0]] })], [stairs]);
    const up = floorLinesMesh([route({ points: [[0, 0], [1.9, 0]] })], [stairs]);
    expect(down.triangles).toBe(up.triangles);
    let risers = 0;
    for (let i = 0; i < down.normals.length / 3; i++) if (down.normals[i * 3]! < -0.99) risers++;
    expect(risers).toBe(4 * stairSteps(0.3));
  });

  it('monte sur une marche basse, passe sous un meuble haut, un objet mobile ou une rampe prise de côté', () => {
    const step = entity({ id: 'marche', position: [1, 0.025, 0], size: [0.6, 0.05, 1], solid: true });
    const table = entity({ id: 'table', position: [2, 0.4, 0], size: [0.6, 0.8, 1], solid: true });
    const block = entity({ id: 'bloc', position: [3, 0.03, 0], size: [0.4, 0.06, 1], solid: true, mechanism: { type: 'push-block' } });
    const mesh = floorLinesMesh([route({ points: [[0, 0], [4, 0]] })], [step, table, block]);
    expect(heights(mesh)).toEqual([LINE_LIFT, 0.052]);
    // A ramp rising across the line (+z) is entered from its side: 0.5 m high there, the line stays down.
    const across = entity({ id: 'travers', position: [2, 0.25, 0], size: [1, 0.5, 2], shape: 'ramp', slope: '+z' });
    expect(Math.max(...heights(floorLinesMesh([route({ points: [[0, 0.8], [4, 0.8]] })], [across])))).toBeCloseTo(LINE_LIFT, 6);
  });

  it('une ligne qui part sur la rampe y reste posée', () => {
    const mesh = floorLinesMesh([route({ points: [[2, 0], [2.8, 0]] })], [ramp]);
    expect(Math.min(...heights(mesh).concat([...mesh.positions].filter((_, i) => i % 3 === 1)))).toBeGreaterThan(0.2);
  });
});

describe('scène de qualification « Lignes au sol »', () => {
  it('se valide, tient sous 4 000 triangles et se génère vite', async () => {
    const { floorLinesLabRoom } = await import('./fixtures/scenes/floor-lines-lab');
    const room = floorLinesLabRoom();
    expect(room.routes).toHaveLength(7);
    expect(new Set(room.routes!.map(item => item.color))).toEqual(new Set(['yellow', 'white', 'green', 'red', 'blue', 'orange']));
    const started = performance.now();
    const mesh = floorLinesMesh(floorLinesOf(room.routes), room.entities);
    const elapsed = performance.now() - started;
    expect(mesh.triangles).toBeGreaterThan(0);
    expect(mesh.triangles).toBeLessThan(4000);
    // Measured in Node, recorded in docs/STATUS.md; the bound only catches a runaway.
    expect(elapsed).toBeLessThan(50);
    // The yellow line goes up the ramp, over the landing and down the stairs.
    const yellow = floorLinesMesh([floorLinesOf(room.routes)[0]!], room.entities);
    expect(Math.max(...heights(yellow))).toBeCloseTo(0.3 + LINE_LIFT, 6);
  });
});

describe('supports mobiles : trappes (lot L3)', () => {
  const hatch = (id: string, x: number, extra: Partial<Entity> = {}): Entity => ({
    id, label: id, position: [x, 0.02, 0], size: [0.8, 0.04, 0.8], color: '#7d8790', solid: true, model: 'floor-hatch',
    mechanism: { type: 'door', travel: [0, 0, 0], swing: { hinge: '-z', toward: '+y' } }, ...extra,
  } as Entity);
  const line = (points: [number, number][]) => routeSchema.parse({ id: 'ligne', profile: 'floor-line', points });

  it('une trappe ou un couvercle plat posé au sol ; pas une porte, un bloc poussé, un objet saisissable ou tourné', () => {
    expect(isMover(hatch('t', 0), terrain)).toBe(true);
    expect(isMover(hatch('t', 0, { mechanism: { type: 'slider', travel: [0.8, 0, 0] } } as Partial<Entity>), terrain)).toBe(true);
    expect(isMover(hatch('porte', 0, { size: [1, 2, 0.05], position: [0, 1, 0] }), terrain)).toBe(false);
    expect(isMover(hatch('bloc', 0, { mechanism: { type: 'push-block' } } as Partial<Entity>), terrain)).toBe(false);
    expect(isMover(hatch('t', 0, { grippable: true }), terrain)).toBe(false);
    expect(isMover(hatch('t', 0, { angle: 30 }), terrain)).toBe(false);
    expect(isMover(hatch('haut', 0, { position: [0, 1.2, 0] }), terrain)).toBe(false);
  });

  it('la ligne est coupée sur le couvercle : ce morceau est à part, à sa hauteur, sans contremarche', () => {
    const route = line([[-2, 0], [2, 0]]);
    const alone = floorLinesMesh([route], []);
    const mesh = floorLinesMesh([route], [hatch('trappe', 0)]);
    expect(mesh.movers.map(item => item.id)).toEqual(['trappe']);
    const piece = mesh.movers[0]!.mesh;
    // Three bands instead of one: before, on, after the lid.
    expect(mesh.triangles + piece.triangles).toBe(alone.triangles + 4);
    for (let i = 0; i < piece.positions.length; i += 3) {
      expect(Math.abs(piece.positions[i]!)).toBeLessThanOrEqual(0.4 + 1e-6);
      expect(piece.positions[i + 1]).toBeCloseTo(0.04 + LINE_LIFT, 6);
    }
    // No vertical face: every normal of the level's mesh and of the piece looks up.
    for (const normals of [mesh.normals, piece.normals]) for (let i = 0; i < normals.length; i += 3) expect(normals[i + 1]).toBe(1);
    // A hatch no line crosses has no mesh.
    expect(floorLinesMesh([route], [hatch('loin', 5)]).movers).toEqual([]);
  });

  it(`au plus ${MAX_MOVERS} supports par niveau : au-delà, la ligne reste au sol, dessous`, () => {
    const hatches = [0, 1, 2, 3, 4].map(k => hatch(`t${k}`, -4 + 2 * k));
    const mesh = floorLinesMesh([line([[-5, 0], [5, 0]])], hatches);
    expect(mesh.movers.map(item => item.id)).toEqual(['t0', 't1', 't2', 't3']);
  });

  it('scène de qualification : la ligne jaune passe sur la trappe', async () => {
    const { floorLinesLabRoom } = await import('./fixtures/scenes/floor-lines-lab');
    const room = floorLinesLabRoom();
    const mesh = floorLinesMesh(floorLinesOf(room.routes), room.entities);
    expect(mesh.movers.map(item => [item.id, item.mesh.triangles])).toEqual([['trappe', 5]]);
    expect(mesh.triangles).toBe(178);
  });
});

describe('sol des tracés, dit en un mot (docs/236)', () => {
  const line = route({ points: [[-2, 0], [2, 0]] });
  const step = (x: number, z: number) => entity({ id: 'marche', position: [x, 0.025, z], size: [1, 0.05, 1], solid: true });
  const key = (...entities: Entity[]) => groundKey([line], entities, terrain);

  it('sans ligne au sol, rien ; le même sol, le même mot', () => {
    expect(groundKey([], [step(0, 0)], terrain)).toBe('');
    expect(key(step(0, 0))).toBe(key(step(0, 0)));
  });

  it('un objet qui bouge loin des lignes ne change rien ; sous une ligne, ou venu près d’elle, si', () => {
    expect(key(step(9, 9))).toBe(key(step(12, 9)));
    expect(key(step(9, 9))).toBe(key());
    expect(key(step(0, 0))).not.toBe(key(step(0.5, 0)));
    expect(key(step(9, 9))).not.toBe(key(step(0, 0.6)));
  });

  it('le mot change dès que le dessin change', () => {
    for (let z = 0; z <= 4; z += 0.25) {
      const [on, off] = [floorLinesMesh([line], [step(0, z)]), floorLinesMesh([line], [])];
      if (JSON.stringify([...on.positions]) !== JSON.stringify([...off.positions])) expect(key(step(0, z)), `marche à ${z} m`).not.toBe(key());
    }
    // The step does reach the line somewhere, or the loop above proves nothing.
    expect(heights(floorLinesMesh([line], [step(0, 0)])).length).toBeGreaterThan(1);
  });
});
