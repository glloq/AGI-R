import { describe, expect, it } from 'vitest';
import { BARRIER_KIND_STYLES, barrierSchema, glowSchema, routeIssues, routesOf, type Barrier } from '../src/content/route-schema';
import { barrierBodies, withSolidBodies } from '../src/content/tube-solid';
import { BARRIER_PRESETS, GLOW_PRESETS, LOW_WALL_PRESETS } from '../src/content/route-presets';
import { BARRIER, GLOW, glowDots, glowMesh, tubesMesh, tubeTriangles } from '../src/rendering/tube-mesh';
import { moveRoom, rebuiltByPlan } from '../src/content/floor-plan';
import { n1Room } from '../src/content/maps/une-piece';
import type { Room } from '../src/content/room';
import { buildFloorLines, disposeFloorLines } from '../src/rendering/floor-lines';
import { BASE_FLOOR, STEP_HEIGHT, isSlope, stairSteps, surfaceUnder } from '../src/runtime/terrain';
import { DOT_TRIANGLES, glowDotsGeometry } from '../src/rendering/glow-dots';

const barrier = (input: Partial<Barrier> & Pick<Barrier, 'points'>): Barrier => barrierSchema.parse({ id: 'bordure-1', profile: 'barrier', ...input });

/** Lowest and highest y of a mesh. */
const span = (mesh: ReturnType<typeof tubesMesh>) => {
  let low = Infinity;
  let high = -Infinity;
  for (let i = 1; i < mesh.positions.length; i += 3) {
    low = Math.min(low, mesh.positions[i]!);
    high = Math.max(high, mesh.positions[i]!);
  }
  return [low, high] as const;
};

describe('bordures (v71, docs/60 § 6, lot TR-2)', () => {
  it('schéma : valeurs par défaut, sortes et couleurs fermées, hauteur bornée', () => {
    expect(barrier({ points: [[0, 0, 0, 3], [2, 0, 0, 3]] })).toMatchObject({ kind: 'railing', color: 'metal', height: 1, radius: 0.02 });
    expect(barrierSchema.safeParse({ id: 'b', profile: 'barrier', kind: 'fence', points: [[0, 0, 0], [1, 0, 0]] }).success).toBe(false);
    expect(barrierSchema.safeParse({ id: 'b', profile: 'barrier', height: 3, points: [[0, 0, 0], [1, 0, 0]] }).success).toBe(false);
    const routes = [{ id: 'rambarde', profile: 'barrier', points: [[0, 0, 0, 3], [1, 0, 0, 3]] }, { id: 'cable', profile: 'cable', points: [[0, 1, 0], [0, 1, 1]] }];
    expect(routeIssues(routes)).toEqual([]);
    expect(routesOf(routes).map(route => route.profile)).toEqual(['barrier', 'cable']);
  });

  it('rambarde : des poteaux au plus tous les mètres, jusqu’à sa hauteur, dans le maillage des tubes', () => {
    const short = tubesMesh([barrier({ points: [[0, 0, 0, 3], [1, 0, 0, 3]] })]).triangles;
    const long = tubesMesh([barrier({ points: [[0, 0, 0, 3], [3, 0, 0, 3]] })]);
    // Two more posts for two more metres, and longer rails (no more rings).
    expect(long.triangles).toBeGreaterThan(short);
    const [low, high] = span(long);
    expect(low).toBeCloseTo(0, 3);
    expect(high).toBeGreaterThan(1);
    expect(high).toBeLessThan(1.05);
    expect(long.triangles).toBeLessThan(400);
  });

  it('plinthe : une bande de sa hauteur, posée à une épaisseur d’un mur', () => {
    const plinth = barrier({ kind: 'plinth', height: 0.08, radius: 0.008, points: [[0, 0, 0, 5], [2, 0, 0, 5]] });
    const mesh = tubesMesh([plinth]);
    const [low, high] = span(mesh);
    expect(low).toBeCloseTo(0, 4);
    expect(high).toBeCloseTo(0.08, 4);
    let minZ = Infinity;
    for (let i = 2; i < mesh.positions.length; i += 3) minZ = Math.min(minZ, mesh.positions[i]!);
    expect(minZ).toBeGreaterThanOrEqual(-1e-6);
    expect(mesh.triangles).toBeLessThan(40);
  });

  it('muret (MURET-1) : un mur bas plein, 12 triangles par partie droite, solide de toute son épaisseur', () => {
    const wall = barrier({ kind: 'low-wall', height: 1.5, radius: 0.1, solid: true, points: [[0, 0, 0, 3], [2, 0, 0, 3]] });
    const mesh = tubesMesh([wall]);
    expect(mesh.triangles).toBe(12);
    expect(span(mesh)[1]).toBeCloseTo(1.5, 4);
    expect(barrierBodies(wall)).toEqual([{ position: [1, 0.75, 0], size: [2.2, 1.5, 0.2] }]);
  });

  it('muret : son maillage à part projette une ombre, les autres tracés non', () => {
    const lines = buildFloorLines([
      barrier({ id: 'muret', kind: 'low-wall', points: [[0, 0, 0, 3], [2, 0, 0, 3]] }), barrier({ points: [[0, 0, 1, 3], [2, 0, 1, 3]] }),
    ], [], { BASE_FLOOR, STEP_HEIGHT, isSlope, stairSteps, surfaceUnder })!;
    expect(lines.meshes.map(mesh => [mesh.name, mesh.castShadow])).toEqual([['tubes', false], ['low-walls', true]]);
    disposeFloorLines(lines);
  });

  it('muret : il suit sa pièce déplacée, les autres tracés restent', () => {
    const room = n1Room();
    const routes = [barrier({ id: 'muret', kind: 'low-wall', points: [[2, 0, 2, 3], [4, 0, 3, 3]] }), barrier({ id: 'rambarde', points: [[2, 0, 4, 3], [4, 0, 4, 3]] })];
    const moved = rebuiltByPlan({ ...room, routes } as Room, moveRoom(room.floorPlan!, room.floorPlan!.rooms[0]!.id, 1.5, -1));
    expect(moved.routes!.map(route => route.points)).toEqual([[[3.5, 0, 1, 3], [5.5, 0, 2, 3]], routes[1]!.points]);
  });

  it('cordon : poteaux sur socle et corde qui pend entre eux ; main courante : barre décollée du mur sur pattes', () => {
    const cord = tubesMesh([barrier({ kind: 'cord', color: 'red', radius: 0.012, height: 0.9, points: [[0, 0, 0, 3], [1.5, 0, 0, 3]] })]);
    expect(span(cord)[1]).toBeLessThan(0.91);
    expect(cord.triangles).toBeGreaterThan(0);
    const rail = tubesMesh([barrier({ kind: 'handrail', color: 'wood', points: [[0, 0.9, 0, 5], [3, 0.9, 0, 5]] })]);
    let maxZ = -Infinity;
    for (let i = 2; i < rail.positions.length; i += 3) maxZ = Math.max(maxZ, rail.positions[i]!);
    expect(maxZ).toBeCloseTo(BARRIER.gap + 2 * 0.02, 2);
  });

  it('boîtes de collision : une par partie droite, du sol à la hauteur ; le Studio les tient à jour', () => {
    const railing = barrier({ points: [[0, 0, 0, 3], [2, 0, 0, 3], [2, 0, 1, 3]], solid: true });
    const bodies = barrierBodies(railing);
    expect(bodies).toHaveLength(2);
    expect(bodies[0]).toEqual({ position: [1, 0.5, 0], size: [2.04, 1, 0.04] });
    const slanted = barrierBodies(barrier({ points: [[0, 0, 0, 3], [1, 0, 1, 3]] }));
    expect(slanted.length).toBeGreaterThan(4);
    const room = withSolidBodies({ routes: [{ ...railing }] });
    expect(room.routes![0]!.bodies).toHaveLength(2);
    const plain = withSolidBodies({ routes: [{ ...barrier({ kind: 'plinth', points: [[0, 0, 0, 3], [1, 0, 0, 3]] }) }] });
    expect(plain.routes![0]!.bodies).toBeUndefined();
    // A handrail on a wall (choice of greg, 2026-12-09): from the floor up to its rail, as deep as its brackets.
    const rail = barrierBodies(barrier({ kind: 'handrail', radius: 0.02, points: [[0, 0.9, 0, 5], [2, 0.9, 0, 5]] }));
    expect(rail).toEqual([{ position: [1, 0.46, 0], size: [2.18, 0.92, 0.18] }]);
  });

  it('les modèles du catalogue sont valides, et tous solides (choix du 2026-12-09)', () => {
    for (const preset of [...BARRIER_PRESETS, ...LOW_WALL_PRESETS]) expect(barrierSchema.safeParse({ id: 'b', profile: 'barrier', ...preset.settings, points: [[0, 0, 0], [1, 0, 0]] }).success).toBe(true);
    expect(LOW_WALL_PRESETS.every(preset => preset.settings.kind === 'low-wall' && preset.settings.solid === true)).toBe(true);
    expect(BARRIER_PRESETS.every(preset => preset.settings.solid === true)).toBe(true);
  });
});

describe('styles de bordures (v79, docs/67, lot TR-8)', () => {
  const points: Barrier['points'] = [[0, 0, 0, 3], [3, 0, 0, 3]];

  it('chaque style de chaque sorte se construit, reste bon marché, et change le maillage', () => {
    const kinds = { railing: BARRIER_KIND_STYLES.railing, cord: BARRIER_KIND_STYLES.cord, handrail: BARRIER_KIND_STYLES.handrail } as const;
    for (const [kind, styles] of Object.entries(kinds)) {
      const plain = tubesMesh([barrier({ kind: kind as Barrier['kind'], points })]);
      for (const style of styles) {
        const mesh = tubesMesh([barrier({ kind: kind as Barrier['kind'], style, points })]);
        expect(mesh.triangles, `${kind}/${style}`).toBeGreaterThan(0);
        // 3 m of any style: under 800 triangles (bars are the dearest).
        expect(mesh.triangles, `${kind}/${style}`).toBeLessThan(800);
        expect([...mesh.positions].join(), `${kind}/${style}`).not.toBe([...plain.positions].join());
      }
    }
    expect(BARRIER_KIND_STYLES.railing).toHaveLength(8);
  });

  it('vitre : teintée quelle que soit la couleur ; un style hors de sa sorte est refusé par l’interface, pas par le schéma', () => {
    const glass = tubesMesh([barrier({ style: 'glass', color: 'red', points })]);
    const red = tubesMesh([barrier({ color: 'red', points })]);
    const colours = (mesh: ReturnType<typeof tubesMesh>) => new Set(Array.from({ length: mesh.colors.length / 3 }, (_, i) => [...mesh.colors.slice(i * 3, i * 3 + 3)].map(value => value.toFixed(3)).join()));
    expect(colours(glass).size).toBeGreaterThan(colours(red).size);
    expect(barrierSchema.safeParse({ id: 'b', profile: 'barrier', style: 'fence', points: [[0, 0, 0], [1, 0, 0]] }).success).toBe(false);
  });

  it('rail anti-choc (greg) : bande contre le mur autour de 30 cm, boîte du sol à son bord haut', () => {
    const wall: Barrier['points'] = [[0, 0.3, 0, 5], [2, 0.3, 0, 5]];
    const bumper = barrier({ kind: 'bumper', height: 0.12, radius: 0.02, points: wall });
    const [low, high] = span(tubesMesh([bumper]));
    expect(low).toBeCloseTo(0.24, 2);
    expect(high).toBeCloseTo(0.36, 2);
    expect(barrierBodies(bumper)).toEqual([{ position: [1, 0.18, 0], size: [2.16, 0.36, 0.16] }]);
    const preset = BARRIER_PRESETS.find(item => item.id === 'anti-choc')!;
    expect(preset.rule).toEqual({ kind: 'walls', height: 0.3 });
  });
});

describe('balisage lumineux (v71, docs/60 § 7, lot TR-3)', () => {
  const glow = (input: Record<string, unknown>) => glowSchema.parse({ id: 'balisage-1', profile: 'glow', ...input });

  it('veilleuses : une par espacement le long des points, un sprite chacune (LUMIERE-2, note 31)', () => {
    const one = glowDots([glow({ points: [[0, 0, 0, 3], [1, 0, 0, 3]], spacing: 1 })]);
    const four = glowDots([glow({ points: [[0, 0, 0, 3], [3, 0, 0, 3]], spacing: 1 })]);
    expect(one).toHaveLength(2);
    expect(four).toHaveLength(4);
    // Out of the meshes of tubes and strips: only their sprites.
    expect(glowMesh([glow({ points: [[0, 0, 0, 3], [3, 0, 0, 3]] })]).triangles).toBe(0);
    expect(tubesMesh([glow({ points: [[0, 0, 0, 3], [3, 0, 0, 3]] })]).triangles).toBe(0);
    expect(tubeTriangles(glow({ points: [[0, 0, 0, 3], [3, 0, 0, 3]], spacing: 1 }))).toBe(4 * DOT_TRIANGLES);
    // Off its wall where the top of the old cylinder was.
    expect(Math.hypot(...four[0]!.at)).toBeCloseTo(four[0]!.radius * GLOW.dot, 6);
    const geometry = glowDotsGeometry(four);
    expect(geometry.getAttribute('position').count).toBe(16);
    expect(geometry.getIndex()!.count / 3).toBe(4 * DOT_TRIANGLES);
    // The bounds hold the whole disc, not only the centres.
    expect(geometry.boundingBox!.min.x).toBeLessThan(-four[0]!.radius + 1e-6);
  });

  it('bandeau : une bande à plat sur sa surface, quelques triangles par partie ; faces vers l’extérieur', () => {
    const strip = glowMesh([glow({ kind: 'strip', radius: 0.01, points: [[0, 2, 0, 5], [3, 2, 0, 5], [3, 2.5, 0, 5]] })]);
    expect(strip.triangles).toBe(2 * 3 * 2);
    let maxZ = -Infinity;
    for (let i = 2; i < strip.positions.length; i += 3) maxZ = Math.max(maxZ, strip.positions[i]!);
    expect(maxZ).toBeCloseTo(0.01 * GLOW.strip, 5);
  });

  it('schéma : sortes et couleurs fermées ; les modèles du catalogue sont valides', () => {
    expect(glow({ points: [[0, 0, 0], [1, 0, 0]] })).toMatchObject({ kind: 'dots', color: 'warm', spacing: 0.5 });
    expect(glowSchema.safeParse({ id: 'g', profile: 'glow', color: 'pink', points: [[0, 0, 0], [1, 0, 0]] }).success).toBe(false);
    for (const preset of GLOW_PRESETS) expect(glowSchema.safeParse({ id: 'g', profile: 'glow', ...preset.settings, points: [[0, 0, 0], [1, 0, 0]] }).success).toBe(true);
  });
});

describe('balisage de signal (lot TR-4)', () => {
  it('compte avec les câbles de signal : au plus 8 par salle', () => {
    const routes = Array.from({ length: 9 }, (_, index) => index < 5
      ? { id: `cable-${index}`, profile: 'cable', signal: 'porte', points: [[0, 1, index], [1, 1, index]] }
      : { id: `balisage-${index}`, profile: 'glow', signal: 'porte', points: [[0, 0, index], [1, 0, index]] });
    expect(routeIssues(routes).map(issue => issue.message)).toEqual(['Un niveau a au plus 8 câbles ou balisages de signal.']);
    expect(routeIssues(routes.slice(0, 8))).toEqual([]);
  });
});
