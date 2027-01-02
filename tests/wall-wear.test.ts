import { ShaderLib, type MeshStandardMaterial, type WebGLRenderer } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SurfaceLibrary } from '../src/rendering/surfaces/library';

const compiled = (material: MeshStandardMaterial) => {
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader as never, {} as WebGLRenderer);
  return shader;
};
const worn = (material: MeshStandardMaterial) => 'AGI_WALL_WEAR' in (material.defines ?? {});

describe('murs moins uniformes (docs/257)', () => {
  beforeEach(() => vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => null }) }));
  afterEach(() => vi.unstubAllGlobals());

  it('se lit sur les distances au sol et au plafond, sans image de plus', () => {
    const { vertexShader, fragmentShader } = compiled(new SurfaceLibrary(undefined, 1).material('concrete|0.8'));
    expect(vertexShader.match(/varying float vAgiAlong;/g)).toHaveLength(1);
    const block = fragmentShader.slice(fragmentShader.lastIndexOf('#ifdef AGI_WALL_WEAR'), fragmentShader.indexOf('agiDrip )'));
    expect(block).toContain('vAgiFoot');
    expect(block).not.toContain('texture2D');
    expect(fragmentShader.indexOf('varying vec4 vAgiFoot;')).toBeLessThan(fragmentShader.lastIndexOf('#ifdef AGI_WALL_WEAR'));
  });

  it('coupé en Éco, absent des surfaces qui éclairent', () => {
    const library = new SurfaceLibrary(undefined, 1);
    const wall = library.material('concrete|0.8'), glow = library.material('concrete|0.8|1');
    expect([worn(wall), worn(glow)]).toEqual([true, false]);
    library.setRelief(false);
    expect([worn(wall), worn(library.material('wood|0.8'))]).toEqual([false, false]);
    library.setRelief(true);
    expect(worn(wall)).toBe(true);
  });
});
