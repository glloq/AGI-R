import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import type { Entity } from '../src/content/room';
import { MARKING_PRESETS, presetOf, WEAR_PRESETS } from '../src/content/route-presets';
import { floorLineSchema, floorLinesOf, isWear, type FloorLine } from '../src/content/route-schema';
import { floorLinesMesh } from '../src/rendering/floor-line-mesh';
import { joinWear, roundedPath, TRACK_SPAN, WEAR_MARGIN, WEAR_PICTURE, wearPicture, wearStrip } from '../src/rendering/floor-wear';
import { wornPaths } from '../src/rendering/floor-wear-joints';
import * as terrain from '../src/runtime/terrain';

const wear = (input: Partial<FloorLine>): FloorLine => floorLineSchema.parse({ id: 'usure', profile: 'floor-line', style: 'steps', width: 0.6, points: [[0, 0], [4, 0]], ...input });
const entity = (input: Record<string, unknown>) => ({ label: 'Objet', color: '#888888', ...input }) as unknown as Entity;

describe('usure au sol (docs/149)', () => {
  it('une usure fait jusqu’à 1,2 m de large, une ligne peinte 20 cm', () => {
    expect(wear({}).width).toBe(0.6);
    expect(floorLineSchema.safeParse({ ...wear({}), width: 1.3 }).success).toBe(false);
    expect(floorLineSchema.safeParse({ ...wear({}), style: 'solid' }).success).toBe(false);
    for (const preset of WEAR_PRESETS) {
      expect(isWear(wear({ style: preset.settings.style, width: preset.settings.width }))).toBe(true);
      expect(presetOf('marking', preset.id)).toBe(preset);
    }
    expect(MARKING_PRESETS.some(preset => isWear(preset.settings))).toBe(false);
  });

  it('les chenilles ont l’écartement du modèle de R-01', () => {
    const file = readFileSync('public/robot/r01-beta.glb');
    const { nodes } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as { nodes: { name?: string; translation?: number[]; scale?: number[] }[] };
    const node = (name: string) => nodes.find(item => item.name === name)!;
    const outer = node('PIVOT_track_R').translation![0]! + node('PIVOT_track_R_mesh').translation![0]! + node('PIVOT_track_R_mesh').scale![0]!;
    expect(Math.abs(TRACK_SPAN - 2 * outer)).toBeLessThan(0.02);
  });

  it('les coins s’arrondissent, les bouts restent en place', () => {
    const path = roundedPath([[0, 0], [2, 0], [2, 2]], 0.6);
    expect(path[0]).toEqual([0, 0]);
    expect(path.at(-1)).toEqual([2, 2]);
    expect(path.some(([x, z]) => x === 2 && z === 0)).toBe(false);
    // Two corners close to one another: their curves do not cross.
    const close = roundedPath([[0, 0], [1, 0], [1, 0.3], [2, 0.3]], 0.6);
    for (let i = 1; i < close.length; i++) expect(close[i]![1]).toBeGreaterThanOrEqual(close[i - 1]![1] - 1e-9);
  });

  it('les deux bouts s’effacent, la force règle l’intensité', () => {
    const strip = wearStrip(wear({}), 4);
    expect(strip.at(0, 0).alpha).toBe(0);
    expect(strip.at(4, 0).alpha).toBe(0);
    expect(strip.at(2, 0).alpha).toBeGreaterThan(0.45);
    expect(wearStrip(wear({ strength: 0.35 }), 4).at(2, 0).alpha).toBeCloseTo(strip.at(2, 0).alpha / 2);
    // Each kind reads its own half of the picture.
    expect(strip.at(2, 0).v).toBeLessThan(0.5);
    expect(wearStrip(wear({ style: 'tracks' }), 4).at(2, 0).v).toBeGreaterThan(0.5);
  });

  it('l’image : un passage plein au milieu, deux bandes de chenilles, des bords à zéro', () => {
    const { width, height } = WEAR_PICTURE;
    const picture = wearPicture();
    const mean = (y: number) => picture.subarray(y * width, (y + 1) * width).reduce((sum, dark) => sum + dark, 0) / width;
    const row = height / 2;
    for (const y of [0, row - 1, row, height - 1]) expect(mean(y)).toBeLessThan(0.02);
    expect(mean(row / 2)).toBeGreaterThan(0.2);
    const track = row + Math.round(row * (0.5 + 0.76 / 2 / WEAR_MARGIN));
    expect(mean(track)).toBeGreaterThan(3 * mean(row + row / 2));
    expect(mean(2 * row + row - track - 1)).toBeCloseTo(mean(track), 0);
    expect(picture.reduce((most, dark) => Math.max(most, dark), 0)).toBeLessThanOrEqual(1);
  });

  it('un seul maillage à part, posé sur les rampes, rien sur les lignes peintes', () => {
    const slope = entity({ id: 'rampe', shape: 'ramp', slope: '+x', position: [2, 0.25, 0], size: [2, 0.5, 2], solid: true });
    const line = floorLineSchema.parse({ id: 'ligne', profile: 'floor-line', points: [[0, 1.5], [4, 1.5]] });
    const alone = floorLinesMesh([line], [slope], terrain);
    const both = floorLinesMesh([line, wear({ points: [[0, 0], [3, 0]] })], [slope], terrain);
    expect(alone.wear.triangles).toBe(0);
    expect(both.triangles).toBe(alone.triangles);
    expect(both.wear.triangles).toBeGreaterThan(0);
    expect(both.wear.triangles).toBeLessThan(90);
    const heights = Array.from(both.wear.positions).filter((_, i) => i % 3 === 1);
    expect(Math.max(...heights)).toBeGreaterThan(0.45);
    expect(both.wear.layers[0]!.length / 3).toBe(both.wear.positions.length / 3);
  });

  /** Ground covered (m²), as many times as it is. */
  const covered = (lines: FloorLine[]) => {
    const { positions, indices } = floorLinesMesh(lines, [], terrain).wear;
    let sum = 0;
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => [positions[indices[i + k]! * 3]!, positions[indices[i + k]! * 3 + 2]!] as const) as [readonly [number, number], readonly [number, number], readonly [number, number]];
      // Positive: every triangle faces up.
      sum += ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])) / 2;
    }
    return sum;
  };

  it('un croisement n’est couvert qu’une fois, et garde les deux usures', () => {
    const one = wear({ id: 'a', style: 'tracks', width: 0.4, points: [[0, 0], [4, 0]] });
    const two = wear({ id: 'b', style: 'tracks', width: 0.4, points: [[2, -2], [2, 2]] });
    const wide = 0.4 * WEAR_MARGIN;
    expect(covered([one]) + covered([two]) - covered([one, two])).toBeCloseTo(wide * wide, 3);
    const { layers } = floorLinesMesh([one, two], [], terrain).wear;
    expect(layers[1]!.some((value, i) => i % 3 === 2 && value > 0.4)).toBe(true);
    expect(Math.max(...layers[2]!)).toBe(0);
    // No corner of a cell lies inside the edge of another: a pixel there could be drawn by neither.
    const { positions, indices } = floorLinesMesh([one, two], [], terrain).wear;
    const edges = new Map<string, number>();
    for (let i = 0; i < indices.length; i += 3) for (let k = 0; k < 3; k++) {
      const [a, b] = [indices[i + k]!, indices[i + (k + 1) % 3]!].map(at => `${positions[at * 3]},${positions[at * 3 + 2]}`).sort();
      edges.set(`${a} ${b}`, (edges.get(`${a} ${b}`) ?? 0) + 1);
    }
    const border = [...edges].filter(([, times]) => times === 1).reduce((sum, [edge]) => {
      const [ax, az, bx, bz] = edge.split(/[ ,]/).map(Number) as [number, number, number, number];
      return sum + Math.hypot(ax - bx, az - bz);
    }, 0);
    // The outline of a cross, and nothing more.
    expect(border).toBeCloseTo(4 * 4, 1);
    // Twice the same: only what their joined ends add (20 cm each).
    expect(covered([one, { ...one, id: 'c' }])).toBeCloseTo(covered([one]) + 2 * 0.2 * wide, 3);
  });

  it('un bout posé sur une autre usure ne s’efface pas avant elle', () => {
    const main = wear({ id: 'a', points: [[0, 0], [4, 0]] });
    const branch = wear({ id: 'b', width: 0.25, points: [[2, 0], [2, 3]] });
    const [, joined] = wornPaths([main, branch]);
    const past = -joined!.path[0]![1];
    expect(past).toBeGreaterThan(0);
    expect(joined!.path.at(-1)).toEqual([2, 3]);
    const strip = wearStrip(branch, 3 + past, joined!.fades);
    // At the edge of the main way it is as dark as further on.
    expect(strip.at(past + 0.3, 0).alpha).toBeGreaterThan(0.45);
    expect(strip.at(0, 0).alpha).toBe(0);
  });

  describe('aiguillages des chenilles', () => {
    const main = wear({ id: 'a', style: 'tracks', width: 0.34, points: [[0, 0], [6, 0]] });
    const track = (points: [number, number][], extra = {}) => wear({ id: 'b', style: 'tracks', width: 0.34, points, ...extra });
    const branches = (branch: FloorLine, on = main) => wornPaths([on, branch]).filter(item => item.route === branch);
    /** Sharpest turn of a path (degrees from one side to the next). */
    const sharpest = (path: readonly (readonly [number, number])[]) => Math.max(...path.slice(2).map((c, i) => {
      const [a, b] = [path[i]!, path[i + 1]!];
      const turn = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
      return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * 180 / Math.PI;
    }));

    it('à 45°, un seul arc, du côté où elle penche, jusque dans l’axe de l’autre', () => {
      const worn = branches(track([[1, -2], [3, 0]]));
      expect(worn).toHaveLength(1);
      const { path } = worn[0]!;
      expect(path.at(-1)![0]).toBeGreaterThan(3.5);
      expect(path.at(-1)![1]).toBeCloseTo(0, 6);
      expect(path.at(-2)![1]).toBeCloseTo(0, 6);
      expect(sharpest(path)).toBeLessThan(10);
    });

    it('à 90°, un arc de chaque côté ; barres dans la suite l’une de l’autre', () => {
      for (const points of [[[3, -2], [3, 0]], [[3, 0], [3, -2]]] as [number, number][][]) {
        const branch = track(points);
        const worn = branches(branch);
        expect(worn).toHaveLength(2);
        const ends = worn.map(({ path }) => path.find(point => Math.abs(point[1]) < 1e-6)![0]).sort();
        expect(ends[0]).toBeLessThan(2.7);
        expect(ends[1]).toBeGreaterThan(3.3);
        for (const { path } of worn) expect(sharpest(path)).toBeLessThan(15);
        // The same point of the branch, before the curves, shows the same bar in both.
        const bar = ({ path, fades, from }: (typeof worn)[number]) => {
          let s = 0;
          for (let i = 1; i < path.length; i++) {
            const [a, b] = [path[i - 1]!, path[i]!];
            if (a[0] === 3 && b[0] === 3 && Math.min(a[1], b[1]) < -0.8 && Math.max(a[1], b[1]) > -0.8) return wearStrip(branch, 9, fades, from).at(s + Math.abs(-0.8 - a[1]), 0).u;
            s += Math.hypot(b[0] - a[0], b[1] - a[1]);
          }
          throw new Error('not on the branch');
        };
        expect(bar(worn[1]!)).toBeCloseTo(bar(worn[0]!), 6);
      }
    });

    it('au bout de l’autre, elle ne tourne que là où il y a une trace ; le coin est laissé à l’arc', () => {
      const worn = wornPaths([main, track([[6, -2], [6, 0]])]);
      expect(worn).toHaveLength(2);
      expect(worn[0]!.path.at(-1)![0]).toBeLessThan(5.8);
      expect(worn[1]!.path.at(-1)![0]).toBeLessThan(5.5);
    });

    it('angles à zéro : droit dans l’autre ; sur un passage : elle s’y fond', () => {
      const straight = branches(track([[3, -2], [3, 0]], { bend: 0 }));
      expect(straight).toHaveLength(1);
      expect(straight[0]!.path.every(point => point[0] === 3)).toBe(true);
      expect(branches(track([[3, -2], [3, 0]]), { ...main, style: 'steps' })).toHaveLength(1);
    });
  });

  it('un point tracé près d’une usure se pose sur son bout, sinon sur son milieu', () => {
    const main = wear({ id: 'a', points: [[0, 0], [4, 0]] });
    expect(joinWear([0.1, 0.1], [main])).toMatchObject({ id: 'a', point: [0, 0] });
    expect(joinWear([2, 0.25], [main])).toMatchObject({ id: 'a', point: [2, 0] });
    expect(joinWear([2, 0.5], [main])).toBeUndefined();
  });

  it('couleur et angles : seule une couleur demande de la lumière, un angle vif reste vif', () => {
    expect(floorLinesMesh([wear({})], [], terrain).wear.tinted).toBe(false);
    expect(floorLinesMesh([wear({ tint: '#c9bfa8' })], [], terrain).wear.tinted).toBe(true);
    expect(floorLineSchema.safeParse({ ...wear({}), tint: 'rouge' }).success).toBe(false);
    expect(roundedPath([[0, 0], [2, 0], [2, 2]], 0)).toEqual([[0, 0], [2, 0], [2, 2]]);
  });

  it('une usure sur une trappe part avec elle', () => {
    const lid = entity({ id: 'trappe', position: [2, 0.02, 0], size: [1, 0.04, 1], solid: true, mechanism: { type: 'door' } });
    const mesh = floorLinesMesh([wear({})], [lid], terrain);
    expect(mesh.wearMovers.map(item => item.id)).toEqual(['trappe']);
    expect(mesh.movers).toEqual([]);
  });

  it('les usures validées de Complexe (docs/178)', () => {
    const room = complexeValidesRoom();
    const worn = floorLinesOf(room.routes).filter(isWear);
    expect(worn.map(line => `${line.style}:${line.width}`).sort()).toEqual(['steps:0.25', 'steps:0.4', 'steps:0.6', 'tracks:0.34', 'tracks:0.34', 'tracks:0.34']);
  });
});
