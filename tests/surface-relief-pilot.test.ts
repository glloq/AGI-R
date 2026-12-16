import { MeshStandardMaterial, ShaderChunk, ShaderLib } from 'three';
import { describe, expect, test } from 'vitest';
import { GrainTextures } from '../src/rendering/material-grain';
import { defaultGrain } from '../src/content/material-grain';
import { patchMapRelief, pilotReliefApplies } from '../src/rendering/surfaces/relief-pilot';

describe('pilote de relief sans deuxième lecture du motif', () => {
  test('uniquement tôle et carrelage non émissifs et déjà réglés', () => {
    expect(pilotReliefApplies(true, 'tiles', 0.6)).toBe(true);
    expect(pilotReliefApplies(true, 'tread-plate', 1)).toBe(true);
    expect(pilotReliefApplies(false, 'tiles', 1)).toBe(false);
    expect(pilotReliefApplies(true, 'tiles', 0)).toBe(false);
    expect(pilotReliefApplies(true, 'tiles', 1, 0.1)).toBe(false);
    expect(pilotReliefApplies(true, 'img-indice', 1)).toBe(false);
  });

  test('le patch officiel du motif est conservé et le grain reste séparé', () => {
    const m = new MeshStandardMaterial();
    const grain = new GrainTextures();
    try {
      grain.apply(m, defaultGrain('painted'));
      patchMapRelief(m, 0.05);
      const shader = { ...ShaderLib.standard, uniforms: {} };
      m.onBeforeCompile(shader as unknown as Parameters<typeof m.onBeforeCompile>[0], {} as Parameters<typeof m.onBeforeCompile>[1]);
      const fragment = shader.fragmentShader.replace('#include <map_fragment>', ShaderChunk.map_fragment);
      expect(fragment.match(/texture2D\(\s*map\s*,/g)).toHaveLength(1);
      expect(fragment.indexOf('float agiMapHeight')).toBeLessThan(fragment.indexOf('diffuseColor.rgb *= 1.0'));
      expect(fragment).toContain('agiMapTilt');
      expect(fragment).toContain('agiGrainMap');
      expect(shader.uniforms).toHaveProperty('agiMapReliefStrength.value', 0.05);
      expect(m.bumpMap).toBeNull();
    } finally { m.dispose(); grain.dispose(); }
  });
});
