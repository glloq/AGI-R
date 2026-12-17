import { Texture } from 'three';
import { expect, test, vi } from 'vitest';
import { SurfaceLibrary } from '../src/rendering/surfaces/library';
import { materialKey } from '../src/rendering/surfaces/geometry';
import { previewSurfaceDepth, previewSurfaceGrain, surfacePreviewOptions, surfacePreviewSuffix } from '../src/rendering/surfaces/surface-preview';

test('essais séparés et rendu stable sans paramètre', () => {
  expect(surfacePreviewOptions()).toEqual({ grain: false, smoothLight: false, patternRelief: false });
  expect(surfacePreviewOptions('?grain-test=1')).toEqual({ grain: true, smoothLight: false, patternRelief: false });
  expect(surfacePreviewOptions('?light-test=1&relief-pilot=1')).toEqual({ grain: false, smoothLight: true, patternRelief: true });
  expect(previewSurfaceGrain(undefined, false)).toBeUndefined();
  expect(previewSurfaceGrain(undefined, true)).toBe('medium');
  expect(previewSurfaceGrain('fine', true)).toBe('fine');
  expect(previewSurfaceGrain('off', true)).toBe('off');
  expect(previewSurfaceDepth(undefined, true, false)).toBeUndefined();
  expect(previewSurfaceDepth(undefined, true, true)).toBe(.45);
  expect(previewSurfaceDepth(0, true, true)).toBe(0);
});

test('un lien de jeu conserve seulement les options visuelles actives', () => {
  expect(surfacePreviewSuffix('?grain-test=1&scene=noir&light-test=0&relief-pilot=1')).toBe('&grain-test=1&relief-pilot=1');
  expect(surfacePreviewSuffix('?scene=complexe')).toBe('');
});

test('émission et réflexion ne désactivent pas le grain des revêtements intégrés', () => {
  const library = new SurfaceLibrary();
  const texture = new Texture();
  vi.spyOn(library, 'texture').mockReturnValue(texture);
  try {
    const finish = { emission: 0.4, metalness: 0.8, grain: 'strong' as const };
    const floor = library.material(materialKey({ material: 'resin', ...finish }));
    expect(floor.userData.agiGrainPatch).toBe(true);
    expect(floor.emissiveMap).toBe(texture);
    expect(floor.emissiveIntensity).toBe(0.4);
    expect(floor.metalness).toBe(0);
    expect(floor.userData.agiReflectivity).toBe(0.8);
    expect(library.material(materialKey({ material: 'img-indice', ...finish })).userData.agiGrainPatch).toBeUndefined();
    expect(library.material(materialKey({ material: 'resin', emission: 0.4 })).userData.agiGrainPatch).toBeUndefined();
  } finally { library.dispose(); texture.dispose(); }
});
