import { expect, test } from 'vitest';
import { grainForSurface, grainPatterns } from '../src/content/material-grain';
import { surfacePresets } from '../src/content/surface-presets';
import { surfaceMaterials } from '../src/content/surface-materials';
import { grainFromExtras, grainPixels, GrainTextures } from '../src/rendering/material-grain';
import { faceSurface, materialKey, parseMaterialKey } from '../src/rendering/surfaces/geometry';

test('le grain est déterministe, 64², mutualisé, et les extras invalides sont refusées', () => {
  const textures = new GrainTextures();
  try {
    const hashes = new Set<string>();
    for (const pattern of grainPatterns) {
      const bytes = grainPixels(pattern);
      expect(bytes).toEqual(grainPixels(pattern));
      expect(bytes.length).toBe(64 * 64 * 4);
      hashes.add(Buffer.from(bytes).toString('base64'));
      expect(textures.texture(pattern)).toBe(textures.texture(pattern));
      expect(textures.texture(pattern).generateMipmaps).toBe(true);
    }
    expect(hashes.size).toBe(grainPatterns.length);
    expect(grainFromExtras({ pattern: 'concrete', level: 'medium', tile: 0, relief: 0.6 })).toBeUndefined();
    expect(grainFromExtras({ pattern: 'concrete', level: 'off', tile: 0.6, relief: 0.6 })).toBeUndefined();
  } finally { textures.dispose(); }
});

test('la face hérite du grain sauf remplacement local, et son motif garde sa taille', () => {
  const entity = { surface: { material: 'concrete', grain: 'medium', scale: 2, faces: { east: { material: 'concrete', grain: 'off' } } } } as const;
  const normal = faceSurface(entity, 'north')!;
  const east = faceSurface(entity, 'east')!;
  expect(normal.grain).toBe('medium');
  expect(east.grain).toBe('off');
  expect(east.scale).toBe(2);
  expect(parseMaterialKey(materialKey(normal)).grain).toBe('medium');
  // « Aucun » stays apart from « Par défaut » since the light default grain (grain-lite.ts).
  expect(parseMaterialKey(materialKey(east)).grain).toBe('off');
  expect(materialKey(east)).not.toBe(materialKey({ material: 'concrete' }));
});

test('tous les revêtements intégrés proposent un grain partagé, pas les images', () => {
  for (const id of Object.keys(surfaceMaterials)) expect(grainPatterns).toContain(grainForSurface(id));
  for (const use of ['floor', 'walls', 'ceiling'] as const) {
    for (const id of surfacePresets(use)) expect(grainForSurface(id)).toBeDefined();
  }
  expect(grainForSurface('tread-plate')).toBe('painted');
  expect(grainForSurface('brick')).toBe('concrete');
  expect(grainForSurface('img-indice')).toBeUndefined();
  expect(grainForSurface('constructor')).toBeUndefined();
});
