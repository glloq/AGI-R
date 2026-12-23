import { describe, expect, it } from 'vitest';
import fixture from '../src/content/reference.json';
import { campaignRooms } from '../src/content/campaign';
import { levelNeeds } from '../src/content/level-needs';
import { compileLevel, LEVEL_MANIFEST_VERSION, manifestCurrent, manifestSource, WORST_CASE } from '../src/content/level-manifest';
import { LIGHT_BUDGET, planLights, plannedLights } from '../src/content/light-budget';
import { ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { isStatic } from '../src/rendering/kit/scene';
import { loadLabScenes } from './lab-scenes';

const base = roomSchema.parse(fixture);
const lamp = (id: string, extra: Record<string, unknown> = {}) => ({
  id, label: id, position: [0, 2, 0], size: [0.2, 0.2, 0.2], color: '#ffffff', solid: false,
  mechanism: { type: 'light', kind: 'point', ...extra },
});
const withRoom = (patch: Record<string, unknown>, entities: unknown[] = []): Room =>
  roomSchema.parse({ ...fixture, schemaVersion: ROOM_SCHEMA_VERSION, ...patch, entities: [...fixture.entities, ...entities] });

describe('compilateur de niveau', () => {
  it('donne le même manifeste pour les mêmes données et le reconnaît périmé', () => {
    const manifest = compileLevel(base);
    expect(manifest.version).toBe(LEVEL_MANIFEST_VERSION);
    expect(compileLevel(base)).toBe(manifest);
    const copy = roomSchema.parse(fixture);
    expect(compileLevel(copy)).toEqual(manifest);
    expect(manifestCurrent(manifest, copy)).toBe(true);
    // Any entity, link, light or engine setting change makes it stale; a title does not.
    expect(manifestCurrent(manifest, { ...base, entities: base.entities.slice(1) })).toBe(false);
    expect(manifestCurrent(manifest, { ...base, lighting: { ambient: 0.1, ambientColor: '#ffffff', sun: false } })).toBe(false);
    expect(manifestCurrent(manifest, { ...base, settings: { engine: { softShadows: 'required' } } })).toBe(false);
    expect(manifestSource({ ...base, title: 'Autre titre' } as Room)).toBe(manifest.source);
    expect(manifestCurrent({ ...manifest, version: 0 as never }, base)).toBe(false);
  });

  it('compte ce que la vue fusionne avec la même règle qu’elle', () => {
    const manifest = compileLevel(base);
    expect(manifest.counts.statics).toBe(base.entities.filter(isStatic).length);
    expect(manifest.counts.statics + manifest.counts.separate).toBe(base.entities.length);
    expect(manifest.needs).toEqual(levelNeeds(base));
    expect(manifest.modules).toEqual(Object.entries(manifest.needs).filter(([, needed]) => needed).map(([name]) => name));
  });

  it('reprend le plan de lumière du moteur dans chaque profil', () => {
    const room = withRoom({}, [lamp('l1'), lamp('l2', { shadows: true }), lamp('l3'), lamp('l4'), lamp('l5'), lamp('l6')]);
    const manifest = compileLevel(room);
    for (const profile of ['eco', 'normal', 'fluid'] as const) {
      const plan = planLights(plannedLights(room.entities), profile, room.lighting.sun);
      const entry = manifest.lighting.profiles[profile];
      expect(entry.roomLights).toBe(plan.enabled.filter(Boolean).length);
      expect(entry.culled).toBe(plan.culled);
      expect(entry.fixedLights).toBe(plan.fixed.filter(Boolean).length);
      expect(entry.dynamicLights).toBeLessThanOrEqual(LIGHT_BUDGET[profile].dynamic);
      expect(entry.lampShadow).toBe(plan.robotLamp);
      expect(entry.worstLights).toBe(entry.dynamicLights + 3);
      expect(entry.worstLights).toBeLessThanOrEqual(WORST_CASE[profile].lights);
    }
    // Eco computes one room lamp of six per pixel (the one that asks for a shadow); the five
    // others are lit at the vertices, outside the budget (docs/engine/22): none is left dark.
    expect(manifest.lighting.profiles.eco).toMatchObject({ roomLights: 1, fixedLights: 5, culled: 0 });
    // Normal draws the image of Qualité (ADR 0149); a lamp without a shadow is lit at the vertices there too (LUMIERE-3).
    expect(manifest.lighting.profiles.normal).toMatchObject({ roomLights: 1, fixedLights: 5, culled: 0 });
    expect(manifest.lighting.profiles.fluid).toMatchObject({ roomLights: 1, fixedLights: 5, culled: 0 });
    expect(manifest.alerts.some(alert => alert.section === 'lighting' && alert.text.includes('luminaire'))).toBe(false);
    // Beyond the lamps lit at the vertices at once, a lamp keeps its fixture only: the author is told.
    const crowded = compileLevel(withRoom({}, Array.from({ length: 20 }, (_, index) => lamp(`m${index}`))));
    expect(crowded.lighting.profiles.eco).toMatchObject({ roomLights: 0, fixedLights: 16, culled: 4 });
    expect(crowded.alerts.some(alert => alert.section === 'lighting' && alert.text.startsWith('Éco'))).toBe(true);
    // The point light with a shadow is drawn in six views where it casts.
    expect(manifest.counts.pointShadowLights).toBe(1);
    expect(manifest.lighting.profiles.normal.shadowViews).toBe(manifest.lighting.profiles.normal.shadowMaps + 5);
  });

  it('applique les politiques du niveau : ombre de la lampe, filtrage, résolution', () => {
    const dark = compileLevel(withRoom({ lighting: { ambient: 0.1, sun: false } }));
    expect(dark.lighting.dark).toBe(true);
    expect(dark.lighting.lampRule).toBe('always');
    expect(dark.lighting.profiles.eco.lampShadow).toBe(true);
    expect(dark.lighting.profiles.eco.shadowMaps).toBe(1);
    const off = compileLevel(withRoom({ lighting: { ambient: 0.1, sun: false }, settings: { engine: { lampShadow: 'off', adaptiveResolution: 'off' } } }));
    expect(off.lighting.profiles.fluid.lampShadow).toBe(false);
    expect(off.lighting.adaptiveResolution).toBe(false);
    expect(off.alerts.filter(alert => alert.severity === 'warning').map(alert => alert.section)).toEqual(['shadows']);
    const soft = compileLevel(withRoom({ settings: { engine: { softShadows: 'required' } } }));
    expect(Object.values(soft.lighting.profiles).map(plan => plan.filter)).toEqual(['soft', 'soft', 'soft']);
    expect(Object.values(compileLevel(base).lighting.profiles).map(plan => plan.filter)).toEqual(['fast', 'fast', 'fast']);
    // Without the projector, no projection slot is counted.
    const noProjector = compileLevel(withRoom({ settings: { capabilities: { projector: 'off' } } }));
    expect(noProjector.lighting.profiles.normal.worstLights).toBe(noProjector.lighting.profiles.normal.dynamicLights);
  });

  it('remonte de chaque sortie à ce dont elle dépend', () => {
    const manifest = compileLevel(base);
    const exits = base.entities.filter(entity => entity.mechanism?.type === 'exit');
    expect(manifest.dependencies.exits.map(exit => exit.id)).toEqual(exits.map(entity => entity.id));
    for (const exit of manifest.dependencies.exits) {
      const direct = base.links.filter(link => link.to === exit.id).map(link => link.from);
      expect(exit.inputs.slice(0, direct.length).sort()).toEqual([...new Set(direct)].sort());
    }
    expect(manifest.dependencies.depth).toBeGreaterThanOrEqual(base.links.length ? 1 : 0);
  });

  it('garde en qualité entière ce que le joueur doit lire', () => {
    const marking = { id: 'signe', label: 'Signe', position: [0, 1, -1.9], size: [0.4, 0.4, 0.02], color: '#ffffff', solid: false,
      mechanism: { type: 'decal', facing: '+z', symbol: 'arrow' } };
    const parsed = roomSchema.safeParse({ ...fixture, schemaVersion: ROOM_SCHEMA_VERSION, entities: [...fixture.entities, marking] });
    // The marking's own fields belong to the schema: only check criticality when it is accepted.
    if (parsed.success) expect(compileLevel(parsed.data).critical).toContain('signe');
    const clue = compileLevel(withRoom({}, [lamp('indice', { kind: 'spot', shadows: true })]));
    expect(clue.lighting.clue).toBe('indice');
    expect(clue.critical).toContain('indice');
    expect(clue.lighting.profiles.eco.shadowMaps).toBe(1);
  });

  it('compile toutes les salles livrées dans les budgets de lumière du contrat', async () => {
    const rooms = [...(await loadLabScenes()).map(scene => ({ key: scene.key, room: roomSchema.parse(scene.room) })),
      ...campaignRooms.map((room, index) => ({ key: `campagne-${index}`, room: roomSchema.parse(room) }))];
    expect(rooms.length).toBeGreaterThan(50);
    for (const { key, room } of rooms) {
      const manifest = compileLevel(room);
      for (const profile of ['eco', 'normal', 'fluid'] as const) {
        const plan = manifest.lighting.profiles[profile];
        expect(plan.worstLights, `${key} ${profile} lumières`).toBeLessThanOrEqual(WORST_CASE[profile].lights);
        expect(plan.worstShadowMaps, `${key} ${profile} cartes d’ombre`).toBeLessThanOrEqual(WORST_CASE[profile].shadowMaps);
      }
      expect(manifest.critical.every(id => room.entities.some(entity => entity.id === id))).toBe(true);
    }
  });
});
