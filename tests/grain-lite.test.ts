import { Texture } from 'three';
import { expect, test, vi } from 'vitest';
import { SurfaceLibrary } from '../src/rendering/surfaces/library';
import { materialKey } from '../src/rendering/surfaces/geometry';

// Grain léger par défaut (greg, 2026-12-18) : murs et sols moins lisses, sans image ni matière de plus.
test('un revêtement intégré sans grain choisi reçoit le grain léger, coupé en Éco', () => {
  const library = new SurfaceLibrary();
  const texture = new Texture();
  vi.spyOn(library, 'texture').mockReturnValue(texture);
  try {
    const plain = library.material(materialKey({ material: 'plaster' }));
    expect(plain.userData.agiGrainLitePatch).toBe(true);
    expect(plain.userData.agiGrainPatch).toBeUndefined();
    expect(Object.hasOwn(plain.defines!, 'AGI_GRAIN_LITE')).toBe(true);
    // Same key as before: no material more, so the draw budget does not move.
    expect(materialKey({ material: 'plaster' })).toBe('plaster');
    library.setRelief(false);
    expect(Object.hasOwn(plain.defines!, 'AGI_GRAIN_LITE')).toBe(false);
    library.setRelief(true);
    expect(Object.hasOwn(plain.defines!, 'AGI_GRAIN_LITE')).toBe(true);
    // « Aucun » is a choice, kept apart from « Par défaut ».
    const none = library.material(materialKey({ material: 'plaster', grain: 'off' }));
    expect(materialKey({ material: 'plaster', grain: 'off' })).not.toBe('plaster');
    expect(none.userData.agiGrainLitePatch).toBeUndefined();
    // An authored grain keeps the full one; glow, relief and images get nothing by default.
    expect(library.material(materialKey({ material: 'plaster', grain: 'fine' })).userData.agiGrainLitePatch).toBeUndefined();
    expect(library.material(materialKey({ material: 'resin', emission: 0.4 })).userData.agiGrainLitePatch).toBeUndefined();
    expect(library.material(materialKey({ material: 'resin', relief: 0.6 })).userData.agiGrainLitePatch).toBeUndefined();
    expect(library.material(materialKey({ material: 'img-indice' })).userData.agiGrainLitePatch).toBeUndefined();
  } finally { library.dispose(); texture.dispose(); }
});
