import * as T from 'three';
import { expect, it } from 'vitest';
import { estimateTextureMemory, TEXTURE_BUDGET_BYTES, textureBytes } from '../src/rendering/texture-memory';

const texture = (width: number, height: number, mips = true) => {
  const result = new T.DataTexture(new Uint8Array(width * height * 4), width, height);
  result.generateMipmaps = mips;
  result.minFilter = mips ? T.LinearMipmapLinearFilter : T.LinearFilter;
  return result;
};

it('compte 4 octets par texel, un tiers de plus avec les mipmaps', () => {
  expect(textureBytes(texture(256, 256, false))).toBe(256 * 256 * 4);
  expect(textureBytes(texture(256, 256))).toBe(Math.round(256 * 256 * 4 * 4 / 3));
  expect(textureBytes(new T.Texture())).toBe(0);
});

it('compte une fois une texture partagée, et les cartes d’ombre des lumières', () => {
  const shared = texture(512, 512);
  const scene = new T.Scene();
  scene.add(new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ map: shared })));
  scene.add(new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ map: shared, emissiveMap: texture(64, 64, false) })));
  const sun = new T.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun, new T.PointLight());
  const memory = estimateTextureMemory(scene);
  expect(memory.count).toBe(2);
  expect(memory.textures).toBe(Math.round(512 * 512 * 4 * 4 / 3) + 64 * 64 * 4);
  expect(memory.shadows).toBe(1024 * 1024 * 4);
  expect(memory.total).toBeLessThan(TEXTURE_BUDGET_BYTES);
});
