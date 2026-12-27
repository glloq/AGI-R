// Limites d'un niveau affichées dans le Lab (docs/180) : 1200 objets, et dans une même vue 250 objets,
// 70 000 triangles et 4 vraies lampes ; une vue est la moyenne d'un tour complet.
import { describe, expect, it } from 'vitest';
import { usineRoom } from '../src/content/maps/usine';
import { ROOM_LIMITS } from '../src/content/room';
import { analyzeLevel, playRatios } from '../src/content/resources/analysis';
import { designBudget, LEVEL_LIMITS } from '../src/content/resources/budgets';
import { DRAWN_IN_PLAY, meanView } from '../src/content/resources/one-view';
import { limitLines } from '../src/content/resources/verdict';

describe('repère d’un niveau', () => {
  it('les valeurs acceptées par greg le 2026-12-24, et le plafond du schéma', () => {
    expect(LEVEL_LIMITS.map(({ id }) => designBudget(id, 'low-spec'))).toEqual([1200, 250, 70_000, 4]);
    expect(designBudget('level.objects', 'standard')).toBe(ROOM_LIMITS.entities);
  });

  it('l’Usine, qui tient sa cadence, tient dans le repère ; chaque limite dit sa pièce', () => {
    const room = usineRoom();
    const report = analyzeLevel({ room });
    const lines = limitLines(report);
    expect(lines[0]).toMatchObject({ name: 'Objets du niveau', text: expect.stringMatching(new RegExp(`^${room.entities.length} / 1\\s200$`)) });
    expect(lines[0]!.room).toBeUndefined();
    expect(lines[1]).toMatchObject({ name: 'Objets par vue', room: 'Halle de production' });
    // Sans vue ouverte, les triangles sont inconnus, jamais 0.
    expect(lines[2]!.percent).toBeNull();
    expect(lines[3]!.text).toBe('1 / 4');
    for (const line of [lines[0]!, lines[1]!, lines[3]!]) expect(line.percent).toBeLessThanOrEqual(100);
    // Ni les mécanismes ni les animations de la ligne ne dépassent : leur calcul est mesuré faible.
    expect(report.level.summary.categories.cpu.percent).toBeLessThanOrEqual(100);
  });

  it('profil Libre : les nombres seuls', () => {
    expect(limitLines(analyzeLevel({ room: usineRoom(), profile: 'free' })).map(line => line.text).join()).not.toContain('/');
  });
});

describe('une vue', () => {
  it('ce qui est partout compte en entier, le reste pour la part du tour où on le voit', () => {
    expect(meanView([0, 0], [{ cost: 100 }])).toBe(100);
    expect(meanView([0, 0], [{ at: { x: 0, z: 0, radius: 1 }, cost: 100 }])).toBe(100);
    // Un champ de 82° sur 360°, dans toutes les directions.
    for (const [x, z] of [[20, 0], [0, 20], [-20, 0], [14, -14]] as const) {
      const share = meanView([0, 0], [{ at: { x, z, radius: 0 }, cost: 100 }]);
      expect(share).toBeGreaterThanOrEqual(16);
      expect(share).toBeLessThanOrEqual(29);
    }
  });

  it('en édition, les triangles du jeu : 2,5 fois ceux de la vue, puis le rapport vu en jeu', () => {
    expect(playRatios(new Map([['a', 100], ['b', 0], ['c', 50]]), new Map([['a', 180], ['b', 40]]))).toEqual(new Map([['a', 1.8]]));
    const room = usineRoom();
    const census = { entities: new Map(), global: [{ id: 'robot', label: 'Robot', triangles: 1000, meshes: 1, geometries: [], materials: [], textures: [] }], geometries: new Map(), textures: new Map(), perEntity: true };
    const triangles = (input: Partial<Parameters<typeof analyzeLevel>[0]>) => analyzeLevel({ room, census, ...input }).rooms[0]!.metrics.find(item => item.id === 'gpu.triangles')!.value;
    expect(triangles({})).toBe(1000 * DRAWN_IN_PLAY);
    expect(triangles({ drawnInPlay: new Map([[room.floorPlan!.rooms[0]!.id, 1.8]]) })).toBe(1800);
    expect(triangles({ census: { ...census, perEntity: false } })).toBe(1000);
  });
});
