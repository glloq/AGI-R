import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import type { Entity } from '../src/content/room';
import { MARKING_PRESETS, presetOf, WEAR_PRESETS } from '../src/content/route-presets';
import { floorLineSchema, floorLinesOf, isWear, type FloorLine } from '../src/content/route-schema';
import { floorLinesMesh } from '../src/rendering/floor-line-mesh';
import { roundedPath, TRACK_SPAN, WEAR_MARGIN, WEAR_PICTURE, wearPicture, wearStrip } from '../src/rendering/floor-wear';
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
    expect(both.wear.triangles).toBeLessThan(60);
    const heights = Array.from(both.wear.positions).filter((_, i) => i % 3 === 1);
    expect(Math.max(...heights)).toBeGreaterThan(0.45);
    expect(both.wear.colors.length / 4).toBe(both.wear.positions.length / 3);
  });

  it('une usure sur une trappe part avec elle', () => {
    const lid = entity({ id: 'trappe', position: [2, 0.02, 0], size: [1, 0.04, 1], solid: true, mechanism: { type: 'door' } });
    const mesh = floorLinesMesh([wear({})], [lid], terrain);
    expect(mesh.wearMovers.map(item => item.id)).toEqual(['trappe']);
    expect(mesh.movers).toEqual([]);
  });

  it('Complexe montre les trois usures', () => {
    const room = complexeRoom();
    const worn = floorLinesOf(room.routes).filter(isWear);
    expect(worn.map(line => `${line.style}:${line.width}`).sort()).toEqual(['steps:0.25', 'steps:0.6', 'tracks:0.34']);
  });
});
