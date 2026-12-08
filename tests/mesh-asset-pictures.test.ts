import { describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { assetCost } from '../src/apps/mesh-editor/cost';
import { meshAssetSchema, migrateMeshAsset, MESH_ASSET_VERSION } from '../src/content/mesh-asset';
import { panelFor, panelMesh, pictureBytes, pictureExtents, pictureNeeds, pictureSize, textLayout } from '../src/content/mesh-asset-pictures';

/** Panneaux image ou texte des assemblages (lot MR-6, docs/59 § 10). */
function editor() {
  let n = 0;
  return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-08T00:00:00.000Z' });
}
const TEX = 'tex-0123456789abcdef';

describe('panneaux image ou texte', () => {
  test('un panneau est un quad UV 0..1 ; une image garde ses proportions sur un mètre', () => {
    const mesh = panelMesh(2, 1);
    expect(mesh.faces).toHaveLength(1);
    expect(mesh.faces[0]!.uvs).toEqual([0, 0, 1, 0, 1, 1, 0, 1]);
    expect(panelFor(1600, 400)).toEqual({ width: 1, height: 0.25 });
    expect(panelFor(300, 600)).toEqual({ width: 0.5, height: 1 });
  });

  test('taille en jeu : mesure du panneau × netteté, bornée, jamais plus grande que l’image', () => {
    expect(pictureSize({ u: 1, v: 0.5 }, 'normal')).toEqual({ width: 256, height: 128 });
    expect(pictureSize({ u: 1, v: 0.5 }, 'light')).toEqual({ width: 128, height: 64 });
    expect(pictureSize({ u: 4, v: 2 }, 'fine')).toEqual({ width: 1024, height: 512 });
    expect(pictureSize({ u: 1, v: 0.5 }, 'fine', [300, 150])).toEqual({ width: 300, height: 150 });
    expect(pictureSize({ u: 0.01, v: 0.01 }, 'light')).toEqual({ width: 16, height: 16 });
    expect(pictureSize(undefined)).toEqual({ width: 64, height: 64 });
    expect(pictureBytes({ width: 256, height: 128 })).toBe(Math.round(256 * 128 * 4 * 4 / 3));
  });

  test('le panneau ajouté a sa zone ; sa taille suit l’échelle du nœud ; le document v7 se relit', () => {
    const model = editor();
    model.addPanel({ kind: 'text', text: 'SORTIE', ink: 0x112233 }, { width: 0.8, height: 0.4 }, 'Panneau texte');
    const material = model.asset.materials.at(-1)!;
    expect(material.picture).toEqual({ kind: 'text', text: 'SORTIE', ink: 0x112233, density: 'normal' });
    const extent = pictureExtents(model.asset).get(material)!;
    expect(extent.u).toBeCloseTo(0.8);
    expect(extent.v).toBeCloseTo(0.4);
    expect(pictureNeeds(model.asset).get(material)).toEqual({ width: 205, height: 102 });
    model.setPicture(model.asset.materials.length - 1, { kind: 'image', texture: TEX, density: 'fine' });
    expect(model.asset.materials.at(-1)!.picture).toEqual({ kind: 'image', texture: TEX, density: 'fine' });
    expect(meshAssetSchema.parse(JSON.parse(JSON.stringify(model.asset))).materials.at(-1)!.picture?.kind).toBe('image');
    model.setPicture(model.asset.materials.length - 1, { kind: 'image', texture: 'img-poster-agir-logique' });
    expect(model.asset.materials.at(-1)!.picture?.kind).toBe('image');
    model.setPicture(model.asset.materials.length - 1, undefined);
    expect(model.asset.materials.at(-1)!.picture).toBeUndefined();
    expect(MESH_ASSET_VERSION).toBe(7);
    const v6 = migrateMeshAsset(JSON.parse(JSON.stringify({ ...model.asset, version: 6 })));
    expect(v6.version).toBe(7);
  });

  test('une image invalide est refusée', () => {
    const model = editor();
    model.addPanel({ kind: 'text', text: 'A', ink: 0 }, { width: 1, height: 1 }, 'P');
    const bad = { ...model.asset, materials: model.asset.materials.map(item => item.picture ? { ...item, picture: { kind: 'image', texture: 'http://x' } } : item) };
    expect(() => meshAssetSchema.parse(bad)).toThrow();
  });

  test('texte : la plus grande taille qui tient, coupée aux mots', () => {
    const measure = (line: string, size: number) => line.length * size * 0.6;
    const one = textLayout('SORTIE', 200, 100, measure);
    expect(one.lines).toEqual(['SORTIE']);
    expect(one.size * 0.6 * 6).toBeLessThanOrEqual(200 * 0.86);
    const two = textLayout('Salle des machines', 200, 200, measure);
    expect(two.lines.length).toBeGreaterThan(1);
    expect(two.lines.join(' ')).toBe('Salle des machines');
    expect(textLayout('Ligne 1\nLigne 2', 400, 400, measure).lines).toEqual(['Ligne 1', 'Ligne 2']);
  });

  test('coût : les images ont leur jauge, au budget du type visé', () => {
    const config = { role: 'decor', solid: true, axis: 'x', parts: [], clips: [] } as never;
    const asset = { family: 'decor' as const, materials: [], config };
    expect(assetCost(asset, { triangles: 2, drawCalls: 1 }).gauges.map(gauge => gauge.id)).not.toContain('pictures');
    const heavy = assetCost(asset, { triangles: 2, drawCalls: 1 }, pictureBytes({ width: 1024, height: 1024 }));
    expect(heavy.gauges.find(gauge => gauge.id === 'pictures')!.state).toBe('over');
    expect(heavy.advice.join(' ')).toMatch(/Économe/);
    expect(assetCost({ ...asset, family: 'terminal' }, { triangles: 2, drawCalls: 1 }, pictureBytes({ width: 256, height: 256 })).gauges.find(gauge => gauge.id === 'pictures')!.state).toBe('optimal');
  });
});
