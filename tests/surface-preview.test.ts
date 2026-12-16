import { expect, test } from 'vitest';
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
