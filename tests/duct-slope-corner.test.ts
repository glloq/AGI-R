// greg 2026-12-22 : « en test jeu dans conduits qui monte, ça bloque le robot au changement
// d'angle ». Une pente juste après un coin commençait au bord du carré du coin, sous son toit plat :
// R-01 replié, l'arrière encore dessous, s'y coinçait en montant comme en descendant. Elle commence
// maintenant une longueur de R-01 plus loin, le toit relevé sur cette longueur.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { sideClimb } from '../src/content/floor-plan-ducts';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

type P = [number, number];
const cases: [string, P[], number[]][] = [
  ['pente droite', [[-4, 0], [0, 0], [4, 0]], [0, 0.4, 0.4]],
  ['plat puis pente', [[-4, 0], [0, 0], [4, 0]], [0, 0, 0.6]],
  ['pente puis coin', [[-4, 0], [0, 0], [0, 3]], [0, 0.4, 0.4]],
  ['coin puis pente', [[-4, 0], [0, 0], [0, 3.5]], [0, 0, 0.5]],
  ['coin puis pente raide', [[-4, 0], [0, 0], [0, 3]], [0, 0, 0.9]],
  ['coin puis pente douce', [[-4, 0], [0, 0], [0, 5]], [0, 0, 0.3]],
  ['coin, pente, coin', [[-4, 0], [0, 0], [0, 4], [4, 4]], [0, 0, 0.6, 0.6]],
  ['coin en hauteur', [[-4, 0], [0, 0], [0, 4]], [0.5, 0.5, 1.1]],
  ['deux pentes de part et d’autre d’un coin', [[-4, 0], [0, 0], [0, 4]], [0, 0.5, 1]],
];

/** R-01 replié, conduit au volant comme un joueur (adhérence comprise), d'un bout à l'autre du conduit. */
async function drive(points: P[], levels: number[], height?: number) {
  const { World } = await import('../src/runtime/world');
  const plan = floorPlanSchema.parse({ ...singleRoomPlan(16, 16), ducts: [{ id: 'c', points, levels, incline: true, rampless: [true, true], ...(height ? { height } : {}) }] });
  expect(checkFloorPlan(plan)).toEqual([]);
  const base = floorPlanRoom(plan, 'conduit', 'Conduit');
  const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
  const [a, b] = [points[0]!, points[1]!];
  const way = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
  world.player[0] = a[0] + way[0]! * 0.25;
  world.player[2] = a[1] + way[1]! * 0.25;
  world.player[1] = levels[0]!;
  world.heading = Math.atan2(-way[0]!, -way[1]!);
  const goal = points.at(-1)!;
  for (let tick = 0; tick < 1500; tick++) {
    if (Math.hypot(goal[0] - world.player[0], goal[1] - world.player[2]) < 0.6) return true;
    // The next point not yet passed, along the duct.
    let target = goal;
    for (let k = 1; k < points.length; k++) {
      const [p, prev] = [points[k]!, points[k - 1]!];
      const alongX = Math.abs(prev[1] - p[1]) < 1e-6;
      const ahead = alongX ? (p[0] - world.player[0]) * Math.sign(p[0] - prev[0]) : (p[1] - world.player[2]) * Math.sign(p[1] - prev[1]);
      if (ahead > 0.05) {
        target = p;
        break;
      }
    }
    const want = Math.atan2(-(target[0] - world.player[0]), -(target[1] - world.player[2]));
    const turn = Math.atan2(Math.sin(want - world.heading), Math.cos(want - world.heading));
    world.heading += Math.max(-0.2, Math.min(0.2, turn));
    world.drive(Math.abs(turn) > 0.6 ? 0 : 1, 0, 1 / 30);
  }
  return false;
}

describe('conduit en pente qui tourne : R-01 passe le coin (greg 2026-12-22)', () => {
  for (const height of [undefined, 0.34]) {
    for (const [name, points, levels] of cases) {
      it(`${name}, à l’aller et au retour${height ? ', conduit de 34 cm' : ''}`, async () => {
        expect(await drive(points, levels, height)).toBe(true);
        expect(await drive([...points].reverse(), [...levels].reverse(), height)).toBe(true);
      });
    }
  }

  it('après un coin, la pente commence une longueur de R-01 plus loin ; en ligne droite, rien ne change', () => {
    const duct = (points: P[]) => floorPlanSchema.parse({ ...singleRoomPlan(16, 16), ducts: [{ id: 'c', points, levels: [0, 0, 0.5], incline: true }] }).ducts[0]!;
    expect(sideClimb(duct([[-4, 0], [0, 0], [0, 3.5]]), 1)).toMatchObject({ start: 0.75, end: 3.15 });
    expect(sideClimb(duct([[-4, 0], [0, 0], [3.5, 0]]), 1)).toMatchObject({ start: 0.35, end: 3.15 });
  });
});
