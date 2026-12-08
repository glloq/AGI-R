import { readFileSync } from 'node:fs';
import { DirectionalLight, PCFShadowMap, PointLight, RedFormat, SpotLight, UnsignedByteType, UnsignedIntType, VSMShadowMap, type WebGLRenderer } from 'three';
import { expect, it, vi } from 'vitest';
import { worstShadowBytes } from '../src/content/resources/analysis';
import { shadowMapBytes } from '../src/core/graphics-profiles';
import { leanShadowMap } from '../src/rendering/shadow-target';

const renderer = (type: number = PCFShadowMap, max = 4096) => ({
  shadowMap: { type }, capabilities: { maxTextureSize: max }, state: { buffers: { depth: { getReversed: () => false } } },
}) as unknown as WebGLRenderer;

it('donne à une lampe une carte d’ombre sans image de couleur lourde', () => {
  const spot = new SpotLight();
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  expect(leanShadowMap(renderer(), spot)).toBe(true);
  const map = spot.shadow.map!;
  expect([map.width, map.height]).toEqual([1024, 1024]);
  // One byte per texel instead of four, and the depth texture Three.js would have made.
  expect([map.texture.format, map.texture.type]).toEqual([RedFormat, UnsignedByteType]);
  expect(map.depthTexture!.type).toBe(UnsignedIntType);
  expect(map.depthTexture!.compareFunction).not.toBeNull();
  // The target owns its depth texture: disposing the map frees both (WebGLTextures).
  expect(map.depthTexture!.renderTarget).toBe(map);
  // Already there: nothing more.
  expect(leanShadowMap(renderer(), spot)).toBe(false);
  expect(spot.shadow.map).toBe(map);
});

it('une lampe ponctuelle reçoit un cube, et sa caméra d’ombre sa projection', () => {
  const point = new PointLight();
  point.castShadow = true;
  point.shadow.mapSize.set(512, 512);
  point.shadow.camera.near = 0.2;
  point.shadow.camera.far = 9;
  const update = vi.spyOn(point.shadow.camera, 'updateProjectionMatrix');
  expect(leanShadowMap(renderer(), point)).toBe(true);
  expect((point.shadow.map as unknown as { isWebGLCubeRenderTarget?: boolean }).isWebGLCubeRenderTarget).toBe(true);
  expect(point.shadow.map!.width).toBe(512);
  expect(point.shadow.map!.texture.format).toBe(RedFormat);
  // Three.js would have done it when creating the map: without it the shadows are wrong.
  expect(update).toHaveBeenCalledTimes(1);
});

it('laisse faire Three.js quand la lampe ne projette pas, est cachée, ou hors du cas prévu', () => {
  const sun = new DirectionalLight();
  expect(leanShadowMap(renderer(), sun)).toBe(false);
  sun.castShadow = true;
  sun.visible = false;
  expect(leanShadowMap(renderer(), sun)).toBe(false);
  sun.visible = true;
  expect(leanShadowMap(renderer(VSMShadowMap), sun)).toBe(false);
  sun.shadow.mapSize.set(1024, 1024);
  expect(leanShadowMap(renderer(PCFShadowMap, 512), sun)).toBe(false);
  expect(sun.shadow.map).toBeNull();
  expect(leanShadowMap(renderer(), sun)).toBe(true);
});

it('garde-fou : Three.js crée toujours la carte seulement quand elle manque', () => {
  // shadow-target.ts repose sur trois faits du texte de WebGLShadowMap (r187) ; s’ils changent, relire le module.
  const source = readFileSync('node_modules/three/src/renderers/webgl/WebGLShadowMap.js', 'utf8');
  expect(source).toContain('if ( shadow.map === null || typeChanged === true ) {');
  expect(source).toContain('shadow.map = new WebGLRenderTarget( _shadowMapSize.x, _shadowMapSize.y );');
  expect(source).toContain('shadow.map.depthTexture = new CubeDepthTexture( _shadowMapSize.x, UnsignedIntType );');
});

it('mémoire des ombres au pire cas : attache de couleur, six faces, lampe du robot à 512', () => {
  expect(shadowMapBytes(1024)).toBe(1024 * 1024 * 5);
  expect(shadowMapBytes(512, true)).toBe(6 * 512 * 512 * 5);
  // Two point lights (six views each) and nothing else, at 1024: two cubes of 512² faces.
  expect(worstShadowBytes({ shadowMaps: 2, shadowViews: 12, lampShadow: false, worstShadowMaps: 2 }, 1024)).toBe(2 * 6 * 512 * 512 * 5);
  // A spot, the sun and the head lamp, plus three reserved projections.
  expect(worstShadowBytes({ shadowMaps: 3, shadowViews: 3, lampShadow: true, worstShadowMaps: 6 }, 1024)).toBe(5 * 1024 * 1024 * 5 + 512 * 512 * 5);
});
