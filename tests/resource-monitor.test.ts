// Resource Monitor (docs/51, ADR 0095): budgets, profils de conception, calcul des utilisations,
// analyse par salle et par scénario, déduplication des ressources partagées.
import { describe, expect, it } from 'vitest';
import { floorPlanRoom, officeFloorPlan, singleRoomPlan } from '../src/content/floor-plan';
import { ROOM_SCHEMA_VERSION, type Entity, type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { DEFAULT_DESIGN_PROFILE, designBudget, designProfileOf, designProfiles, METRICS } from '../src/content/resources/budgets';
import { summarize, usageState, utilisation, type Metric } from '../src/content/resources/metrics';
import { analyzeLevel, applyOptimization, assetImpact, roomNeighbours } from '../src/content/resources/analysis';
import type { EntityCensus, SceneCensus } from '../src/content/resources/census';
import { compileLevel } from '../src/content/level-manifest';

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
const metric = (report: ReturnType<typeof analyzeLevel>['level'], id: Metric['id']) => report.metrics.find(item => item.id === id)!;

/** A census: one box geometry (12 triangles, 1 kio) per crate, shared by every crate. */
function census(room: Room, ids: readonly string[], perEntity = true): SceneCensus {
  const entry: EntityCensus = { triangles: 12, meshes: 1, geometries: ['geo-box'], materials: ['mat-wood'], textures: ['tex-wood'] };
  return {
    entities: new Map(room.entities.filter(entity => ids.includes(entity.id)).map(entity => [entity.id, entry])),
    global: [{ id: 'robot', label: 'Robot', triangles: 900, meshes: 6, geometries: ['geo-robot'], materials: ['mat-robot'], textures: [] }],
    geometries: new Map([['geo-box', { bytes: 1024, triangles: 12 }], ['geo-robot', { bytes: 40_000, triangles: 900 }]]),
    textures: new Map([['tex-wood', { bytes: 512 * 512 * 4, label: 'Bois' }]]),
    perEntity,
  };
}

describe('profils de conception', () => {
  it('Low Spec par défaut, cinq profils, Libre sans budget', () => {
    expect(designProfiles).toEqual(['ultra-low', 'low-spec', 'balanced', 'standard', 'free']);
    expect(DEFAULT_DESIGN_PROFILE).toBe('low-spec');
    expect(designProfileOf(undefined)).toBe('low-spec');
    expect(designProfileOf({ resources: { target: 'balanced' } })).toBe('balanced');
    expect(designBudget('gpu.triangles', 'low-spec')).toBe(70_000);
    expect(designBudget('gpu.triangles', 'free')).toBeUndefined();
    // Un seul registre : chaque métrique a une catégorie, une portée et une méthode.
    for (const item of METRICS) expect(item.method.length).toBeGreaterThan(10);
  });

  it('v46 → v47 ne change que la version ; le profil est conservé par le schéma', () => {
    const room = office();
    const old = { ...room, schemaVersion: 46 };
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(47);
    expect(migrateRoom(old)).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION });
    const kept = roomSchema.parse(JSON.parse(JSON.stringify({ ...room, settings: { resources: { target: 'ultra-low' } } })));
    expect(kept.settings?.resources?.target).toBe('ultra-low');
    expect(roomSchema.safeParse({ ...room, settings: { resources: { target: 'ultra' } } }).success).toBe(false);
  });

  it('changer de profil ne touche ni le contenu ni le manifeste du moteur', () => {
    const room = office([light('a', -6, -3, 'point', true)]);
    const relaxed = roomSchema.parse({ ...room, settings: { resources: { target: 'standard' } } });
    expect(relaxed.entities).toEqual(room.entities);
    expect(relaxed.links).toEqual(room.links);
    const [before, after] = [compileLevel(room), compileLevel(relaxed)];
    expect(after.lighting).toEqual(before.lighting);
    expect(after.counts).toEqual(before.counts);
  });
});

describe('calcul des utilisations', () => {
  it('dépassement au-delà de 100 %, budget nul sans division par zéro, inconnu jamais 0', () => {
    expect(utilisation(150, 100)).toBe(150);
    expect(utilisation(0, 0)).toBe(0);
    expect(utilisation(1, 0)).toBe(200);
    expect(utilisation(2, 0)).toBe(300);
    expect(utilisation(null, 10)).toBeNull();
    expect(utilisation(5, undefined)).toBeNull();
    expect(usageState(69.9)).toBe('optimal');
    expect(usageState(70)).toBe('watch');
    expect(usageState(85)).toBe('near');
    expect(usageState(100)).toBe('near');
    expect(usageState(100.1)).toBe('over');
    expect(usageState(null)).toBe('unknown');
  });

  it('le global est le maximum des catégories, jamais une moyenne ; une métrique informative ne pèse pas', () => {
    const summary = summarize([
      { id: 'gpu.triangles', value: 65, budget: 100, provenance: 'calculated', contributors: [] },
      { id: 'cpu.bodies', value: 120, budget: 100, provenance: 'calculated', contributors: [] },
      { id: 'memory.textures', value: 40, budget: 100, provenance: 'estimated', contributors: [] },
      { id: 'export.size', value: 35, budget: 100, provenance: 'estimated', contributors: [] },
      { id: 'cpu.links', value: 10_000, provenance: 'calculated', contributors: [] },
    ]);
    expect(summary.percent).toBe(120);
    expect(summary.limiting).toBe('cpu');
    expect(summary.categories.gpu.percent).toBe(65);
    expect(summary.partial).toBe(false);
    const partial = summarize([{ id: 'gpu.triangles', value: null, budget: 100, provenance: 'unknown', contributors: [] }]);
    expect(partial.percent).toBeNull();
    expect(partial.partial).toBe(true);
  });
});

describe('analyse du niveau', () => {
  it('sans recensement de la scène : analyse partielle, triangles inconnus (null, pas 0)', () => {
    const report = analyzeLevel({ room: office() });
    expect(report.profile).toBe('low-spec');
    expect(metric(report.level, 'gpu.triangles').value).toBeNull();
    expect(metric(report.level, 'gpu.triangles').provenance).toBe('unknown');
    expect(report.level.summary.partial).toBe(true);
    expect(report.alerts.some(alert => alert.text.startsWith('Analyse partielle'))).toBe(true);
  });

  it('vingt instances d’une géométrie : vingt fois les triangles visibles, une seule fois en mémoire', () => {
    const crates = Array.from({ length: 20 }, (_, index) => crate(`c${index}`, -7.5 + index * 0.1, -4.5));
    const room = office(crates);
    const report = analyzeLevel({ room, census: census(room, crates.map(item => item.id)), drawnInPlay: new Map([['bureau-1', 1]]) });
    const bureau = report.rooms.find(item => item.id === 'bureau-1')!;
    // Chaque caisse compte ; la valeur est ce qu'une image en montre en moyenne sur un tour (docs/180).
    const drawn = metric(bureau, 'gpu.triangles');
    expect(drawn.contributors.reduce((sum, item) => sum + item.value, 0)).toBe(20 * 12 + 900);
    expect(drawn.value).toBeGreaterThan(900);
    expect(drawn.value).toBeLessThan(20 * 12 + 900);
    expect(metric(report.level, 'gpu.triangles-resident').value).toBe(12 + 900);
    expect(metric(report.level, 'memory.geometry').value).toBeCloseTo((1024 + 40_000) / 1024 / 1024, 9);
    expect(metric(bureau, 'gpu.materials').value).toBe(2);
    expect(metric(bureau, 'gpu.textures').value).toBe(1);
    // La géométrie partagée est identifiée comme telle dans le classement.
    expect(report.elements.find(row => row.id === 'c0')!.shared).toBe(true);
    expect(metric(report.level, 'gpu.triangles-resident').contributors.some(item => item.shared && item.label.includes('partagée par 20'))).toBe(true);
  });

  it('une salle voit ses voisines par les ouvertures, pas les salles éloignées', () => {
    const room = office([crate('loin', 6, 3), crate('ici', -6, -3)]);
    const neighbours = roomNeighbours(room.floorPlan!);
    expect(neighbours['bureau-1']).toEqual(['couloir']);
    expect(neighbours.couloir).toContain('bureau-4');
    const report = analyzeLevel({ room, census: census(room, ['loin', 'ici']) });
    const bureau = report.rooms.find(item => item.id === 'bureau-1')!;
    const reserve = report.rooms.find(item => item.id === 'reserve')!;
    expect(bureau.rooms).toEqual(['bureau-1', 'couloir']);
    expect(metric(bureau, 'gpu.triangles').contributors.map(item => item.id)).toContain('ici');
    expect(metric(bureau, 'gpu.triangles').contributors.map(item => item.id)).not.toContain('loin');
    expect(metric(reserve, 'gpu.triangles').contributors.map(item => item.id)).toContain('loin');
    // Le robot est une ressource globale, présente dans toutes les salles.
    expect(metric(reserve, 'gpu.triangles').contributors.map(item => item.id)).toContain('robot');
  });

  it('niveau sans plan : une seule salle, pas de carte générée', () => {
    const room = roomSchema.parse({ schemaVersion: ROOM_SCHEMA_VERSION, id: 'nu', title: 'Nu', spawn: [0, 0, 0], entities: [crate('a', 0, 0)], links: [] });
    const report = analyzeLevel({ room });
    expect(report.hasPlan).toBe(false);
    expect(report.rooms.map(item => item.id)).toEqual(['room']);
    expect(report.worst).toBeUndefined();
  });

  it('lampes : sans ombre en Low Spec, éclairage fixe ; une ombre ponctuelle est décorative, un spot à ombre est un indice', () => {
    const room = office([light('fixe', -6, -3, 'point', false), light('deco', -6, -3.5, 'point', true), light('indice', -6, -4, 'spot', true)]);
    const report = analyzeLevel({ room });
    const bureau = report.rooms.find(item => item.id === 'bureau-1')!;
    // Une lampe de pièce sans ombre est calculée aux sommets dans tous les profils (LUMIERE-3, docs/170).
    expect(metric(bureau, 'gpu.fixed-lights').contributors.map(item => item.id)).toContain('fixe');
    expect(metric(bureau, 'gpu.lights').contributors.map(item => item.id).sort()).toEqual(['deco', 'indice', 'robot']);
    // Ultra Low joue en Éco : les lampes sans ombre passent par l'éclairage fixe.
    const ecoBureau = analyzeLevel({ room, profile: 'ultra-low' }).rooms.find(item => item.id === 'bureau-1')!;
    expect(metric(ecoBureau, 'gpu.fixed-lights').contributors.map(item => item.id)).toContain('fixe');
    expect(metric(ecoBureau, 'gpu.lights').contributors.map(item => item.id).sort()).toEqual(['deco', 'indice', 'robot']);
    expect(metric(bureau, 'gpu.decorative-shadows').value).toBe(1);
    expect(metric(bureau, 'gpu.gameplay-shadows').value).toBe(1);
    // Ultra Low n’autorise aucune ombre décorative : 1 ombre → 200 %, sans division par zéro.
    const ultra = analyzeLevel({ room, profile: 'ultra-low' });
    const shadows = metric(ultra.rooms.find(item => item.id === 'bureau-1')!, 'gpu.decorative-shadows');
    expect(shadows.budget).toBe(0);
    expect(utilisation(shadows.value, shadows.budget)).toBe(200);
    expect(ultra.level.summary.percent).toBeGreaterThanOrEqual(200);
    expect(ultra.alerts.some(alert => alert.metric === 'gpu.decorative-shadows' && alert.text.includes('aucune'))).toBe(true);
  });

  it('profil Libre : statistiques gardées, aucun pourcentage de budget, alertes du contrat conservées', () => {
    const bodies = Array.from({ length: 20 }, (_, index) => crate(`b${index}`, -7.5 + index * 0.05, -4.5, { grippable: true, solid: false, size: [0.2, 0.2, 0.2] }));
    const room = office(bodies, { resources: { target: 'free' } });
    const report = analyzeLevel({ room });
    expect(report.profile).toBe('free');
    expect(report.level.summary.percent).toBeNull();
    expect(metric(report.level, 'cpu.bodies').value).toBe(20);
    expect(metric(report.level, 'cpu.bodies').budget).toBeUndefined();
    // Qualité (comparée à Libre) annonce 30 corps : pas d’alerte ; en Low Spec (Normal : 15), une alerte du contrat.
    const low = analyzeLevel({ room, profile: 'low-spec' });
    expect(low.alerts.some(alert => alert.metric === 'cpu.bodies' && alert.text.includes('contrat'))).toBe(true);
    expect(report.alerts.some(alert => alert.metric === 'cpu.bodies' && alert.text.includes('budget'))).toBe(false);
  });

  it('export : estimation sans dépendances, puis taille compressée et dépendances mesurées', () => {
    const room = office();
    const estimated = metric(analyzeLevel({ room }).level, 'export.size');
    expect(estimated.provenance).toBe('estimated');
    expect(estimated.value).toBeGreaterThan(0);
    expect(metric(analyzeLevel({ room }).level, 'export.dependencies').value).toBeNull();
    const measured = analyzeLevel({ room, exportInfo: { jsonBytes: 40_000, gzipBytes: 6_000, provenance: 'measured', dependencies: [
      { id: 'tex-a', label: 'Affiche', kind: 'texture', bytes: 2_000_000 },
      { id: 'mdl-b', label: 'Bras', kind: 'model', bytes: null },
    ] } });
    const size = metric(measured.level, 'export.size');
    expect(size.value).toBeCloseTo(2.006, 6);
    expect(size.note).toContain('1 dépendance(s) de taille inconnue');
    expect(metric(measured.level, 'export.dependencies').value).toBe(2);
  });

  it('vue d’édition : le décor statique compte un appel par matériau, comme une fois fusionné en jeu', () => {
    const room = office([crate('a', -6, -3), crate('b', -5, -3), crate('c', -6, -2), crate('d', -5, -2, { grippable: true, size: [0.2, 0.2, 0.2], solid: false } as Partial<Entity>)]);
    const report = analyzeLevel({ room, census: census(room, ['a', 'b', 'c', 'd']) });
    const calls = metric(report.rooms.find(item => item.id === 'bureau-1')!, 'gpu.draw-calls');
    const batches = calls.contributors.find(item => item.id === 'engine:static-batches')!;
    expect(batches.value).toBe(1);
    expect(batches.estimated).toBe(true);
    expect(calls.contributors.some(item => item.id === 'a')).toBe(false);
    expect(calls.contributors.find(item => item.id === 'd')?.value).toBe(1);
    expect(calls.value).toBe(1 + 1 + 6);
  });

  it('vue de jeu : les objets fusionnés sont signalés, jamais comptés à 0 en silence', () => {
    const room = office([crate('a', -6, -3)]);
    const report = analyzeLevel({ room, census: census(room, [], false) });
    expect(metric(report.rooms.find(item => item.id === 'bureau-1')!, 'gpu.triangles').note).toContain('fusionné');
  });
});

describe('optimisations et impact d’un ajout', () => {
  it('retirer une ombre décorative : document neuf, spot d’indice refusé', () => {
    const room = office([light('deco', -6, -3.5, 'point', true), light('indice', -6, -4, 'spot', true)]);
    const changed = applyOptimization(room, { type: 'light-shadow-off', entity: 'deco' })!;
    expect(changed).not.toBe(room);
    expect(room.entities.find(item => item.id === 'deco')!.mechanism).toMatchObject({ shadows: true });
    expect(changed.entities.find(item => item.id === 'deco')!.mechanism).toMatchObject({ shadows: false });
    expect(applyOptimization(room, { type: 'light-shadow-off', entity: 'indice' })).toBeUndefined();
    const report = analyzeLevel({ room, profile: 'ultra-low' });
    const advice = report.recommendations.filter(item => item.metric === 'gpu.decorative-shadows');
    expect(advice.find(item => item.element === 'deco')).toMatchObject({ kind: 'review', action: { type: 'light-shadow-off' }, gain: -1 });
    expect(report.recommendations.every(item => item.element !== 'indice' || item.kind === 'forbidden')).toBe(true);
  });

  it('ajouter une instance d’un modèle présent : triangles visibles en plus, géométrie résidente inchangée', () => {
    const room = floorPlanRoom(singleRoomPlan(6, 5), 'piece', 'Pièce');
    const base = roomSchema.parse({ ...room, entities: [...room.entities, crate('a', 0, 0, { model: 'cargo-crate' } as Partial<Entity>)] });
    const impact = assetImpact({ room: base, census: census(base, ['a']) }, crate('b', 1, 1, { model: 'cargo-crate' } as Partial<Entity>));
    expect(impact.geometryKnown).toBe(true);
    expect(impact.delta['gpu.triangles']).toBe(12);
    expect(impact.delta['gpu.triangles-resident']).toBe(0);
    expect(impact.delta['memory.geometry']).toBe(0);
    expect(impact.delta['cpu.bodies']).toBe(0);
  });
});

describe('tracés dans le recensement (docs/55, lot T2)', () => {
  it('les lignes au sol et les tubes comptent sous « Tracés », un appel de dessin chacun', () => {
    const room = office();
    const base = census(room, []);
    const report = analyzeLevel({
      room,
      census: { ...base, global: [...base.global, { id: 'routes:tubes', label: 'Câbles et tuyaux', triangles: 814, meshes: 1, geometries: ['geo-tubes'], materials: ['mat-tubes'], textures: [] }] },
    });
    const triangles = metric(report.level, 'gpu.triangles').contributors.find(item => item.id === 'routes:tubes')!;
    expect(triangles).toMatchObject({ family: 'route', value: 814, label: 'Câbles et tuyaux' });
    expect(metric(report.level, 'gpu.draw-calls').contributors.find(item => item.id === 'routes:tubes')?.value).toBe(1);
  });
});
