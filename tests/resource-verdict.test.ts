// Resource Monitor en phrases (docs/51 § 5, § 9, § 13) : verdict, coût d'un objet, impact d'un
// ajout du catalogue. Ce que l'auteur lit d'abord doit dire l'état, où, pourquoi, sans jargon.
import { describe, expect, it } from 'vitest';
import { floorPlanRoom, officeFloorPlan, singleRoomPlan } from '../src/content/floor-plan';
import { type Entity, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { analyzeLevel, assetImpact } from '../src/content/resources/analysis';
import { againstBudget, elementCost, impactText, verdictOf } from '../src/content/resources/verdict';
import { designProfileCodes, designProfileLabels, METRICS } from '../src/content/resources/budgets';
import { formatValue } from '../src/content/resources/metrics';
import type { EntityCensus, SceneCensus } from '../src/content/resources/census';

const light = (id: string, x: number, z: number, kind: 'point' | 'spot', shadows: boolean): Entity => ({
  id, label: `Lampe ${id}`, position: [x, 2.3, z], size: [0.3, 0.1, 0.3], color: '#ffffff', solid: false,
  mechanism: { type: 'light', kind, style: 'bulb', intensity: 3, range: 5, angle: 0.6, yaw: 0, pitch: -Math.PI / 2, on: true, shadows },
} as Entity);
const crate = (id: string, x: number, z: number, extra: Partial<Entity> = {}): Entity => ({
  id, label: `Caisse ${id}`, position: [x, 0.25, z], size: [0.5, 0.5, 0.5], color: '#8a6a44', solid: true, ...extra,
} as Entity);
const office = (extra: Entity[] = [], settings?: Room['settings']) => {
  const room = floorPlanRoom(officeFloorPlan(), 'etage', 'Étage');
  return roomSchema.parse({ ...room, entities: [...room.entities, ...extra], ...(settings ? { settings } : {}) });
};
function census(room: Room, ids: readonly string[], entry: EntityCensus = { triangles: 12, meshes: 1, geometries: ['geo-box'], materials: ['mat-wood'], textures: [] }): SceneCensus {
  return {
    entities: new Map(room.entities.filter(entity => ids.includes(entity.id)).map(entity => [entity.id, entry])),
    global: [{ id: 'robot', label: 'Robot', triangles: 900, meshes: 6, geometries: ['geo-robot'], materials: ['mat-robot'], textures: [] }],
    geometries: new Map([['geo-box', { bytes: 1024, triangles: 12 }], ['geo-robot', { bytes: 40_000, triangles: 900 }]]),
    textures: new Map(),
    perEntity: true,
  };
}

describe('vocabulaire', () => {
  it('chaque métrique a un nom simple et une fin de phrase ; les profils ont un nom lisible et leur code', () => {
    for (const metric of METRICS) {
      expect(metric.plain.length).toBeGreaterThan(3);
      expect(metric.excess.length).toBeGreaterThan(3);
      expect(metric.plain).not.toMatch(/draw call|raycast/i);
    }
    expect(designProfileLabels['low-spec']).toBe('PC modeste');
    expect(designProfileCodes['low-spec']).toBe('Low Spec');
    expect(formatValue(1, 'calls')).toBe('1 objet');
    expect(formatValue(77, 'calls')).toBe('77 objets');
  });

  it('une limite se lit une fois : « 77 objets pour 100 conseillés », les tailles gardent leur unité', () => {
    expect(againstBudget({ id: 'gpu.draw-calls', value: 77, budget: 100, provenance: 'estimated', contributors: [] })).toBe('≈ 77 objets pour 100 conseillés');
    expect(againstBudget({ id: 'memory.textures', value: 12, budget: 48, provenance: 'calculated', contributors: [] })).toBe('12 Mio pour 48 Mio conseillés');
  });
});

describe('verdict', () => {
  it('Ultra Low : l’état d’abord, puis la salle et la ressource, sans le mot technique', () => {
    const room = office([light('deco', -6, -3.5, 'point', true)]);
    const verdict = verdictOf(analyzeLevel({ room, profile: 'ultra-low' }));
    expect(verdict.state).toBe('over');
    expect(verdict.text).toMatch(/^Budget dépassé : /);
    expect(verdict.detail).not.toMatch(/^Budget dépassé/);
    expect(verdict.detail.charAt(0)).toBe(verdict.detail.charAt(0).toUpperCase());
    expect(verdict.text).toContain('« Bureau 1 »');
    expect(verdict.text).toContain('trop d’ombres décoratives (1 alors qu’aucune n’est permise)');
    expect(verdict.metric).toBeDefined();
    expect(verdict.room).toBe('bureau-1');
  });

  it('tout va bien : le pourcentage et la salle la plus chargée ; Libre : aucune limite ; sans recensement : incomplet', () => {
    const room = office();
    const calm = verdictOf(analyzeLevel({ room, census: census(room, []) }));
    expect(calm.state).toBe('optimal');
    expect(calm.text).toMatch(/^Tout va bien : le niveau utilise \d+ % du budget « PC modeste »/);
    expect(verdictOf(analyzeLevel({ room, profile: 'free' })).text).toMatch(/^Profil Libre : aucune limite/);
    // Sans recensement de la scène : les triangles sont inconnus, le verdict le dit.
    expect(verdictOf(analyzeLevel({ room })).text).toContain('Analyse partielle');
  });
});

describe('coût d’un objet (inspecteur)', () => {
  it('la plus grande part d’un budget de sa salle, « négligeable » sous 1 %, rien pour un id inconnu', () => {
    const room = office([light('deco', -6, -3.5, 'point', true), crate('a', -6, -3)]);
    const report = analyzeLevel({ room, census: census(room, ['a']) });
    const lamp = elementCost(report, 'deco')!;
    // Une ombre décorative sur 2 permises en Low Spec : 50 % du budget du bureau.
    expect(lamp.percent).toBe(50);
    expect(lamp.text).toBe('Coût : 50 % du budget de « Bureau 1 » (ombres décoratives).');
    expect(lamp.short).toBe('Coût : 50 % · ombres décoratives');
    const box = elementCost(report, 'a')!;
    expect(box.text).toMatch(/^Coût : (négligeable|≈ )?/);
    expect(elementCost(report, 'absent')).toBeUndefined();
    expect(elementCost(analyzeLevel({ room, profile: 'free' }), 'deco')!.text).toContain('profil Libre');
  });
});

describe('impact d’un ajout (catalogue)', () => {
  it('une ligne : les changements (une seule fois par unité), puis la salle qui reste ou bouge', () => {
    const plan = floorPlanRoom(singleRoomPlan(6, 5), 'piece', 'Pièce');
    const base = roomSchema.parse({ ...plan, entities: [...plan.entities, crate('a', 0, 0)] });
    const added: SceneCensus = { ...census(base, []), entities: new Map([['b', { triangles: 500, meshes: 2, geometries: ['geo-new'], materials: ['mat-new'], textures: [] }]]),
      geometries: new Map([['geo-new', { bytes: 20_000, triangles: 500 }]]) };
    const impact = assetImpact({ room: base, census: census(base, ['a']) }, [crate('b', 1, 1)], added);
    expect(impact.geometryKnown).toBe(true);
    expect(impact.delta['gpu.triangles']).toBe(500);
    const text = impactText('Caisse', impact);
    expect(text).toMatch(/^Caisse : \+500 tri\./);
    // Triangles visibles et résidents disent la même chose : une seule fois.
    expect(text.match(/tri\./g)).toHaveLength(1);
    expect(text).toMatch(/« Pièce » (reste à|\d+ % →)/);
    // Une géométrie inconnue n’est jamais comptée à 0 en silence.
    const unknown = assetImpact({ room: base, census: census(base, ['a']) }, crate('c', 2, 1));
    expect(unknown.geometryKnown).toBe(false);
    expect(impactText('Bloc', unknown)).toContain('triangles connus après l’ajout');
  });
});
